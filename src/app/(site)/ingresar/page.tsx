import { Suspense } from "react";

import { safeNextPath } from "@/auth/nextPath";
import { getViewer } from "@/auth/viewer";
import { ContactLink } from "@/ui/ContactLink";

import { AccessPanel } from "./AccessPanel";
import { FullPageRedirect } from "./FullPageRedirect";
import { LogInForm } from "./LogInForm";
import { SignUpForm } from "./SignUpForm";

// Not async: the URL is read inside the boundary, so the shell still prerenders. Centered from lg; on a phone it starts
// right under the header, like the other pages. Both forms show at once; only the check for a session waits.
export default function LogInPage({ searchParams }: PageProps<"/ingresar">) {
  return (
    <main className="page-width pt-4 lg:my-auto lg:pt-24">
      <h1 className="sr-only">Ingresá o registrate</h1>
      <Suspense fallback={null}>
        <SignedInRedirect searchParams={searchParams} />
      </Suspense>
      <AccessPanel>
        <LogInForm contact={contact} />
        <SignUpForm contact={contact} />
      </AccessPanel>
    </main>
  );
}

// The distributor's email for the forms' notices. It reads the site settings, so it waits in its own boundary and
// the forms still show at once.
const contact = (
  <Suspense fallback={null}>
    <ContactLink />
  </Suspense>
);

// Sends a user who is already signed in back to the page they came from, with a full page load so the header shows
// the session (FullPageRedirect). Here and not in the proxy: the proxy only reads the token, and the viewer is the
// one that tells who is signed in.
async function SignedInRedirect({
  searchParams,
}: {
  searchParams: PageProps<"/ingresar">["searchParams"];
}) {
  const { next } = await searchParams;
  if ((await getViewer()).kind === "guest") return null;
  return <FullPageRedirect to={safeNextPath(next)} />;
}
