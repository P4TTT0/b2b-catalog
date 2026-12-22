// Apart from order.ts, which reaches the server, so client components can format the date.
const sentAtFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export function formatSentAt(sentAt: string) {
  return sentAtFormat.format(new Date(sentAt));
}
