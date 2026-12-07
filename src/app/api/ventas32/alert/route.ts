import { createAdminClient } from "@/auth/adminClient";
import { sendEmail } from "@/email/sendEmail";
import { getSiteSettings } from "@/settings/siteSettings";
import { hasBearer } from "@/ventas32/bearer";
import { noStoreJson } from "@/ventas32/json";
import { shouldSendStaleAlert } from "@/ventas32/staleness";

// Called every hour by the Vercel cron (vercel.json), which sends "Authorization: Bearer <CRON_SECRET>". It is for when
// nobody opens the admin panel. The time of the last email is saved only after it was sent, so a failed send is retried
// on the next run.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return noStoreJson({ error: "Alert is not configured" }, 503);
  if (!hasBearer(request, secret)) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  const supabase = createAdminClient();
  const [syncs, alert] = await Promise.all([
    supabase
      .from("ventas32_syncs")
      .select("received_at")
      .eq("ok", true)
      .order("received_at", { ascending: false })
      .limit(1),
    supabase.from("ventas32_alert_state").select("sent_at").maybeSingle(),
  ]);
  const failure = syncs.error ?? alert.error;
  if (failure) {
    console.error("Ventas 32 alert could not read its state", failure.code);
    return noStoreJson({ error: "Could not read the syncs" }, 500);
  }
  if (
    !shouldSendStaleAlert(
      syncs.data?.[0]?.received_at,
      alert.data?.sent_at,
      new Date(),
    )
  ) {
    return noStoreJson({ sent: false }, 200);
  }

  const { email } = await getSiteSettings();
  const lines = [
    "No llegan precios nuevos desde hace más de dos días hábiles.",
    "Si esos días no se trabajó, podés ignorar este aviso.",
    "Revisá que la PC donde está Ventas 32 esté encendida y con internet. El detalle está en el panel, en Catálogo.",
  ];
  try {
    await sendEmail({
      to: email,
      subject: "Los precios de Ventas 32 no se están sincronizando",
      html: lines.map((line) => `<p>${line}</p>`).join(""),
      text: `${lines.join("\n\n")}\n`,
    });
  } catch {
    console.error("Ventas 32 alert email could not be sent");
    return noStoreJson({ error: "Could not send the email" }, 502);
  }
  const { error } = await supabase
    .from("ventas32_alert_state")
    .upsert({ id: true, sent_at: new Date().toISOString() });
  if (error) {
    // The email went out, but the next run will send it again: fail so the cron log shows it.
    console.error("Ventas 32 alert could not save the send", error.code);
    return noStoreJson({ error: "Could not save the send" }, 500);
  }
  return noStoreJson({ sent: true }, 200);
}
