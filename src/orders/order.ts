import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";

export type OrderLine = {
  code: string;
  name: string;
  variant?: string;
  quantity: number;
  // Without IVA, copied when the order was sent.
  unitPrice: number;
};

export type Order = {
  id: string;
  sentAt: string;
  client: {
    businessName: string;
    storeName: string;
    contactName: string;
    phone: string;
    taxId: string;
    address: string;
    city: string;
    postalCode: string;
  };
  // By code, the order the distributor picks them in.
  lines: OrderLine[];
  // What the client asked for in the cart, in their words; none when they wrote nothing.
  note?: string;
};

type OrderRow = {
  id: string;
  created_at: string;
  note: string | null;
  client: {
    business_name: string;
    store_name: string;
    contact_name: string;
    phone: string;
    tax_id: string;
    address: string;
    city: string;
    postal_code: string;
  };
  order_items: {
    product_code: string;
    product_name: string;
    variant_name: string | null;
    quantity: number;
    unit_price: number;
  }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Server only. RLS returns the client's own orders and every order to the admin; anything else, and an id that is not
// a uuid, is null.
export async function getOrder(id: string): Promise<Order | null> {
  await io();
  if (!UUID.test(id)) return null;
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, created_at, note, client:clients(business_name, store_name, contact_name, phone, tax_id, address, city, postal_code), order_items(product_code, product_name, variant_name, quantity, unit_price)",
    )
    .eq("id", id)
    .order("product_code", { referencedTable: "order_items" })
    .order("variant_name", { referencedTable: "order_items" })
    .maybeSingle<OrderRow>();
  if (error) throw error;
  if (!data) return null;

  const { client } = data;
  return {
    id: data.id,
    sentAt: data.created_at,
    note: data.note ?? undefined,
    client: {
      businessName: client.business_name,
      storeName: client.store_name,
      contactName: client.contact_name,
      phone: client.phone,
      taxId: client.tax_id,
      address: client.address,
      city: client.city,
      postalCode: client.postal_code,
    },
    lines: data.order_items.map((item) => ({
      code: item.product_code,
      name: item.product_name,
      variant: item.variant_name ?? undefined,
      quantity: item.quantity,
      unitPrice: item.unit_price,
    })),
  };
}

// How the send went, from "Enviar pedido" to the sent order's page; without it the page is just the order.
// ok: the distributor got it and the client got a copy; sin-copia: only the distributor; sin-email: neither.
export const SEND_OUTCOMES = ["ok", "sin-copia", "sin-email"] as const;
export type SendOutcome = (typeof SEND_OUTCOMES)[number];

const sentAtFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export function formatSentAt(sentAt: string) {
  return sentAtFormat.format(new Date(sentAt));
}

const sentDateFormat = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Argentina/Buenos_Aires",
});

const sentTimeFormat = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/Buenos_Aires",
});

// "16/11/2026", for the order note.
export function formatSentDate(sentAt: string) {
  return sentDateFormat.format(new Date(sentAt));
}

// "14:32".
export function formatSentTime(sentAt: string) {
  return sentTimeFormat.format(new Date(sentAt));
}

// ASCII-safe, for the note's download and its email attachment.
export function noteFileName(sentAt: string) {
  return `pedido-${formatSentDate(sentAt).replaceAll("/", "-")}.pdf`;
}

export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}
