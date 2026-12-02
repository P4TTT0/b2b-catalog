import { findSiteSettings } from "@/settings/siteSettings";

// Server only: a client component receives it as a prop. Needs a Suspense boundary above it.
// If the settings cannot be read the page keeps working, with plain text instead of the link.
export async function ContactLink() {
  const settings = await findSiteSettings();
  if (!settings) {
    return <span className="font-bold">nuestro email de contacto</span>;
  }
  return (
    <a className="font-bold underline" href={`mailto:${settings.email}`}>
      {settings.email}
    </a>
  );
}
