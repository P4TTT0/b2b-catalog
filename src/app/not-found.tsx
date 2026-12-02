import { NotFoundMessage } from "@/shell/NotFoundMessage";
import { SiteShell } from "@/shell/SiteShell";

// Replaces Next.js's default 404, whose own dark-mode styles ignore the brand. It sits outside the (site) layout
// (it is what unmatched URLs and notFound() from /admin render), so it brings the store chrome itself.
export default function NotFound() {
  return (
    <SiteShell>
      <NotFoundMessage />
    </SiteShell>
  );
}
