"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";
import { orderCopyEmail, orderEmail } from "@/email/orderEmail";
import { sendEmail } from "@/email/sendEmail";
import { getSiteSettings } from "@/settings/siteSettings";

import { getCart } from "./cart";
import { getOrder, noteFileName, type Order, type SendOutcome } from "./order";

export type CartActionResult = { ok: boolean; message?: string };

const NOT_ALLOWED = "Ingresá con una cuenta aprobada para armar tu pedido.";
const UNAVAILABLE = "Este producto ya no está disponible.";
const SOLD_OUT = "Este producto está agotado.";
const BAD_QUANTITY =
  "Revisá la cantidad: respetá el mínimo y de a cuánto se vende.";
const BAD_VARIANT = "Elegí una variante de este producto.";
const FAILED =
  "No pudimos actualizar tu pedido. Probá de nuevo en unos minutos.";

// Server actions are public endpoints: each one checks the client here, and RLS and the cart rules check again.
async function approvedClient() {
  const viewer = await getViewer();
  return viewer.kind === "user" && viewer.client?.status === "approved";
}

// What check_cart_item raises with 23514; any other message is a quantity that breaks the minimum or the step.
const checkMessages: Record<string, string> = {
  "Sold out": SOLD_OUT,
  "The product needs a variant": BAD_VARIANT,
  "The variant is not one of the product's": BAD_VARIANT,
};

// The database raises in English (check_cart_item); the client reads why in Spanish. Only code and status are logged.
function failure(error: unknown): CartActionResult {
  const { code, message, status } = error as {
    code?: string;
    message?: string;
    status?: number;
  };
  if (code === "P0002") return { ok: false, message: UNAVAILABLE };
  if (code === "23514") {
    return { ok: false, message: checkMessages[message ?? ""] ?? BAD_QUANTITY };
  }
  console.error("Could not change the cart", { code, status });
  return { ok: false, message: FAILED };
}

async function change(
  write: (
    supabase: Awaited<ReturnType<typeof createSessionClient>>,
  ) => PromiseLike<{ error: unknown }>,
): Promise<CartActionResult> {
  if (!(await approvedClient())) return { ok: false, message: NOT_ALLOWED };
  try {
    const { error } = await write(await createSessionClient());
    if (error) throw error;
  } catch (error) {
    return failure(error);
  }
  // The whole layout: the header badge changes along with the cart, in the same round trip.
  revalidatePath("/", "layout");
  return { ok: true };
}

export type CartAddition = { variant: string | null; quantity: number };

// Generous for a product's variants; the cap keeps a tampered call from sending an unbounded array to the database.
const MAX_LINES = 50;

// One line per variant, so the product page adds several variants with one button. The lines go in one database
// call, so a failing one adds none and the client can retry without doubling the others.
export async function addToCart(code: string, lines: CartAddition[]) {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > MAX_LINES) {
    return { ok: false, message: FAILED } satisfies CartActionResult;
  }
  return change((supabase) =>
    supabase.rpc("add_to_cart_lines", { p_code: code, p_lines: lines }),
  );
}

export async function setLineQuantity(lineId: string, quantity: number) {
  return change((supabase) =>
    supabase.from("cart_items").update({ quantity }).eq("id", lineId),
  );
}

export async function removeLine(lineId: string) {
  return change((supabase) =>
    supabase.from("cart_items").delete().eq("id", lineId),
  );
}

// RLS limits the delete to the caller's own lines; the filter is there because the API refuses an unfiltered delete.
export async function clearCart() {
  return change((supabase) =>
    supabase.from("cart_items").delete().not("id", "is", null),
  );
}

const BELOW_MINIMUM = "Tu pedido todavía no llega al mínimo.";
const HAS_SOLD_OUT = "Quitá los productos agotados para enviar tu pedido.";
const EMPTY = "Tu pedido está vacío.";
const NOTE_TOO_LONG =
  "Las aclaraciones son muy largas. Acortalas para enviar tu pedido.";
const SEND_FAILED =
  "No pudimos enviar tu pedido. Probá de nuevo en unos minutos.";

// What send_order raises; anything else is a failure worth a log.
function sendFailure(error: unknown): CartActionResult {
  const { code, status } = error as { code?: string; status?: number };
  if (code === "23514") return { ok: false, message: HAS_SOLD_OUT };
  if (code === "P0002") return { ok: false, message: EMPTY };
  if (code === "V3202") return { ok: false, message: BELOW_MINIMUM };
  if (code === "V3203") return { ok: false, message: NOTE_TOO_LONG };
  console.error("Could not send the order", { code, status });
  return { ok: false, message: SEND_FAILED };
}

// Only the code and status are logged: an error message can carry an address.
// The order id is logged so a failed email can be recovered by hand.
function logEmailFailure(what: string, orderId: string, error: unknown) {
  const { code, status, responseCode } = error as {
    code?: string;
    status?: number;
    responseCode?: number;
  };
  console.error(what, { orderId, code, status: status ?? responseCode });
}

// The order is already saved, so a failure here is reported instead of undoing it. The distributor's email is what
// counts: it says whether the order arrived. The client's copy is a courtesy: a failure there is logged, and the page
// just does not mention it.
async function emailOrder(
  orderId: string,
  siteUrl: string,
  distributorEmail: string,
  contact: { email: string; phone: string },
): Promise<SendOutcome> {
  let order: Order | null;
  let clientEmail: string | undefined;
  try {
    const supabase = await createSessionClient();
    const { data } = await supabase.auth.getUser();
    clientEmail = data.user?.email;
    order = await getOrder(orderId);
  } catch (error) {
    logEmailFailure("Could not load the order to email", orderId, error);
    return "sin-email";
  }
  if (!order || !clientEmail) {
    console.error("Could not email the order: order or client email missing", {
      orderId,
    });
    return "sin-email";
  }

  // The note is a courtesy for the distributor: if it cannot be drawn, the order still goes out without it. Imported
  // here, not at the top: the module reads its font and logo from disk on load, and a missing file must fail only the
  // note, not every cart action in this file.
  let note: Buffer | undefined;
  try {
    const { renderOrderNote } = await import("./OrderNote");
    note = await renderOrderNote(order, contact);
  } catch (error) {
    logEmailFailure("Could not render the order note", orderId, error);
  }

  const [sent, copied] = await Promise.allSettled([
    sendEmail({
      to: distributorEmail,
      replyTo: clientEmail,
      ...orderEmail(siteUrl, order, clientEmail, Boolean(note)),
      attachments: note && [
        {
          filename: noteFileName(order.sentAt),
          content: note,
        },
      ],
    }),
    sendEmail({
      to: clientEmail,
      replyTo: distributorEmail,
      ...orderCopyEmail(siteUrl, order, clientEmail),
    }),
  ]);
  if (copied.status === "rejected") {
    logEmailFailure(
      "Could not email the client's copy",
      orderId,
      copied.reason,
    );
  }
  if (sent.status === "rejected") {
    logEmailFailure("Could not email the order", orderId, sent.reason);
    return "sin-email";
  }
  return copied.status === "fulfilled" ? "ok" : "sin-copia";
}

// send_order enforces the minimum order, for the clients the admin requires it from; its refusal reads as BELOW_MINIMUM.
// The note is the client's optional "Aclaraciones": send_order trims it, drops a blank one and refuses one over 500
// characters, so the check here is only a guard on the type. href is the sent order's page, where the client goes next.
export async function sendOrder(
  note?: string,
): Promise<CartActionResult & { href?: string }> {
  if (!(await approvedClient())) return { ok: false, message: NOT_ALLOWED };
  // Checked before saving: a missing variable after send_order would leave an order nobody receives.
  const siteUrl = process.env.SITE_URL;
  const distributorEmail = process.env.ORDER_EMAIL_TO;
  if (!siteUrl || !distributorEmail) {
    const missing = [
      !siteUrl && "SITE_URL",
      !distributorEmail && "ORDER_EMAIL_TO",
    ].filter(Boolean);
    console.error("Could not send the order: missing", missing.join(", "));
    return { ok: false, message: SEND_FAILED };
  }
  let orderId: string;
  let contact: { email: string; phone: string };
  try {
    const [lines, settings] = await Promise.all([getCart(), getSiteSettings()]);
    contact = { email: settings.email, phone: settings.phone };
    if (lines.length === 0) return { ok: false, message: EMPTY };
    if (lines.some((line) => line.soldOut)) {
      return { ok: false, message: HAS_SOLD_OUT };
    }
    const supabase = await createSessionClient();
    // Without a note the call has no arguments, so a deploy that goes out before the migration still sends the order.
    const text = typeof note === "string" ? note.trim() : "";
    const { data, error } = text
      ? await supabase.rpc("send_order", { p_note: text })
      : await supabase.rpc("send_order");
    if (error) throw error;
    orderId = data as string;
  } catch (error) {
    return sendFailure(error);
  }

  const outcome = await emailOrder(orderId, siteUrl, distributorEmail, contact);
  revalidatePath("/", "layout");
  return { ok: true, href: `/pedidos/${orderId}?envio=${outcome}` };
}
