import { NotFoundMessage } from "@/shell/NotFoundMessage";

// notFound() from a store page (a missing product or category) renders inside the (site) layout, which already has the
// header and footer. Without this file it fell back to the root 404, which brings them again.
export default function NotFound() {
  return <NotFoundMessage />;
}
