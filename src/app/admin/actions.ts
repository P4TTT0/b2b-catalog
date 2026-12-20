"use server";

import { revalidatePath } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";
import { approvalEmail } from "@/email/approvalEmail";
import { sendEmail } from "@/email/sendEmail";

// warning: the change was saved, but something around it failed and the admin should know.
export type ClientActionResult = {
  ok: boolean;
  message: string;
  warning?: boolean;
};

const NOT_ALLOWED = "No tenés permiso para hacer esto.";
const NOT_FOUND = "No encontramos ese comercio.";
const FAILED = "No pudimos guardar el cambio. Probá de nuevo en unos minutos.";
const NOTICE_FAILED = ", pero no pudimos enviarle el email de aviso.";

// Only the code and status are logged: an error message can carry the client's address.
function errorDetails(error: unknown) {
  const { code, status, responseCode } = error as {
    code?: string;
    status?: number;
    responseCode?: number;
  };
  return { code, status: status ?? responseCode };
}

// The approval is already saved, so a failure here is reported to the admin instead of undoing it.
async function sendApprovalEmail(
  supabase: Awaited<ReturnType<typeof createSessionClient>>,
  clientId: string,
) {
  try {
    const { data: email, error } = await supabase.rpc("get_client_email", {
      p_client_id: clientId,
    });
    if (error) throw error;
    await sendEmail({
      to: email as string,
      ...approvalEmail(process.env.SITE_URL!, email as string),
    });
    return true;
  } catch (error) {
    console.error("Could not send the approval email", errorDetails(error));
    return false;
  }
}

async function setClientStatus(
  clientId: string,
  status: "approved" | "blocked",
  outcome: string,
): Promise<ClientActionResult> {
  // The server action is a public endpoint: the admin check cannot live only in the page that renders the button.
  // The function checks is_admin() too, so RLS-level protection does not depend on this.
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };

  try {
    const supabase = await createSessionClient();
    // The function returns true only on the client's first approval, which is when the email goes out.
    const { data: firstApproval, error } = await supabase.rpc(
      "set_client_status",
      {
        p_client_id: clientId,
        p_status: status,
      },
    );
    if (error) throw error;

    const { data } = await supabase
      .from("clients")
      .select("store_name")
      .eq("id", clientId)
      .maybeSingle<{ store_name: string }>();
    revalidatePath("/admin", "layout");
    const name = data?.store_name ?? "El comercio";
    if (
      firstApproval === true &&
      !(await sendApprovalEmail(supabase, clientId))
    ) {
      return {
        ok: true,
        warning: true,
        message: `${name} ${outcome}${NOTICE_FAILED}`,
      };
    }
    return { ok: true, message: `${name} ${outcome}.` };
  } catch (error) {
    const details = errorDetails(error);
    console.error("Could not change the client status", details);
    return {
      ok: false,
      message: details.code === "P0002" ? NOT_FOUND : FAILED,
    };
  }
}

export async function approveClient(clientId: string) {
  return setClientStatus(clientId, "approved", "quedó aprobado");
}

export async function blockClient(clientId: string) {
  return setClientStatus(clientId, "blocked", "quedó bloqueado");
}

export async function unblockClient(clientId: string) {
  return setClientStatus(clientId, "approved", "quedó desbloqueado");
}

export async function setMinimumRequired(
  clientId: string,
  required: boolean,
): Promise<ClientActionResult> {
  const viewer = await getViewer();
  if (viewer.kind !== "admin") return { ok: false, message: NOT_ALLOWED };

  try {
    const supabase = await createSessionClient();
    const { error } = await supabase.rpc("set_client_minimum_required", {
      p_client_id: clientId,
      p_required: required,
    });
    if (error) throw error;
    revalidatePath("/admin", "layout");
    return {
      ok: true,
      message: required
        ? "Ahora tiene que llegar al monto mínimo para enviar pedidos."
        : "Ahora puede enviar pedidos de cualquier monto.",
    };
  } catch (error) {
    const details = errorDetails(error);
    console.error("Could not change the minimum order", details);
    return {
      ok: false,
      message: details.code === "P0002" ? NOT_FOUND : FAILED,
    };
  }
}
