import type { ReactNode } from "react";

import type { Viewer } from "@/auth/viewer";
import { ContactLink } from "@/ui/ContactLink";

import { NoticeStrip } from "./NoticeStrip";

// The strip inside the header, under the bar, for a signed-in user who cannot see prices yet. Approved clients, admins and guests see none.
export async function AccountNotice({ viewer }: { viewer: Promise<Viewer> }) {
  const current = await viewer;
  if (current.kind === "guest" || current.kind === "admin") return null;

  const status = current.client?.status;
  if (status === "approved") return null;

  let message: ReactNode;
  if (status === "pending") {
    message =
      "Tu cuenta está en revisión. Te avisamos por email cuando esté aprobada.";
  } else if (status === "blocked") {
    message = (
      <>
        Tu cuenta está bloqueada. Escribinos a <ContactLink />.
      </>
    );
  } else {
    message = (
      <>
        Tu usuario no está asociado a un comercio, por eso no ves precios. Si te
        registraste, abrí el link que te enviamos por email; si no, escribinos a{" "}
        <ContactLink />.
      </>
    );
  }

  return <NoticeStrip>{message}</NoticeStrip>;
}
