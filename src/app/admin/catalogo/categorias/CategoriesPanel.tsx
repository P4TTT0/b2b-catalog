import { ResultToaster } from "@/ui/ResultToast";
import { getAdminCategories } from "./adminCategories";
import { CategoriesBoard } from "./CategoriesBoard";

// The shop's categories in the order the site shows them. It edits itself in place.
export async function CategoriesPanel() {
  const tree = await getAdminCategories();

  return (
    <>
      <ResultToaster />
      <CategoriesBoard tree={tree} />
    </>
  );
}
