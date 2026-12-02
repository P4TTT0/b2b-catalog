// Answers of the Ventas 32 routes: never cached, since they report the state of a sync.
export function noStoreJson(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
