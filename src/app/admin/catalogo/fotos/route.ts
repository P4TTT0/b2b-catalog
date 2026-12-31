import { stagePhoto } from "../stagePhoto";

// One photo per request. A route and not a Server Action: Next runs the actions of a page one at a time, and the panel
// sends several photos at once. The session cookie is SameSite=Lax, so another site cannot post here as the admin.
export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { ok: false, message: "No pudimos leer la foto." },
      { status: 400 },
    );
  }
  return Response.json(await stagePhoto(formData));
}
