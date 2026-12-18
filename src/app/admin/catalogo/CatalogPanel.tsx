import { argentinaDaysFromToday } from "@/catalog/argentinaToday";
import { Pagination, pageSummary } from "@/catalog/Pagination";
import { formatWholeNumber } from "@/catalog/price";
import { ActionHint } from "@/ui/ActionHint";
import { ListPanel } from "@/ui/ListPanel";
import { ResultToaster } from "@/ui/ResultToast";

import { getAdminCategories } from "./categorias/adminCategories";
import { categoryChoices } from "./categorias/categoryChoices";
import {
  CATALOG_PAGE_SIZE,
  getAdminProduct,
  getCatalogPage,
  type CatalogCounts,
} from "./adminProducts";
import {
  catalogHref,
  catalogQueryFrom,
  productFrom,
  type CatalogFilter,
  type CatalogQuery,
} from "./catalogQuery";
import { FilterPill } from "./FilterPill";
import { LoadingFrame, LoadingLink } from "./CatalogLoading";
import { CatalogToolbar } from "./CatalogToolbar";
import { ProductPanel } from "./ProductPanel";
import { ProductTable } from "./ProductTable";
import { SideDrawer } from "./SideDrawer";

const NEW_DAYS = 30;

const pills: {
  filter?: CatalogFilter;
  label: string;
  count: keyof CatalogCounts;
}[] = [
  { label: "Visibles", count: "visible" },
  { filter: "sin-foto", label: "Sin foto", count: "sin-foto" },
  { filter: "revisar", label: "Para revisar", count: "revisar" },
  { filter: "agotados", label: "Agotados", count: "agotados" },
  { filter: "novedades", label: "Novedades", count: "novedades" },
  { filter: "oferta", label: "En oferta", count: "oferta" },
  { filter: "sin-categoria", label: "Sin categoría", count: "sin-categoria" },
];

// What Ventas 32 decides is not edited here: the table lists the products and completes how they look on the site.
// ?q= and ?categoria= search, ?filtro= and ?estado=no-listados choose the view, ?pagina= the page and ?producto= the
// product open in the drawer.
export async function CatalogPanel({
  searchParams,
}: {
  searchParams: PageProps<"/admin/catalogo">["searchParams"];
}) {
  const params = await searchParams;
  const query = catalogQueryFrom(params);
  const code = query.unlisted ? undefined : productFrom(params);
  const [page, product, tree] = await Promise.all([
    getCatalogPage(query),
    code ? getAdminProduct(code) : null,
    getAdminCategories(),
  ]);

  const pages = Math.max(1, Math.ceil(page.total / CATALOG_PAGE_SIZE));
  const hrefs = Object.fromEntries(
    page.rows.map((row) => [row.code, catalogHref(query, row.code)]),
  );
  // Undefined when the product is not on this page (a save can move it to another page or out of the filter): the
  // drawer then keeps the neighbours it had.
  const index = page.rows.findIndex((row) => row.code === product?.code);
  const neighbour = (row?: { code: string }) =>
    row ? catalogHref(query, row.code) : undefined;
  const neighbours =
    index >= 0
      ? {
          previousHref: neighbour(page.rows[index - 1]),
          nextHref: neighbour(page.rows[index + 1]),
        }
      : undefined;

  const viewHref = (view: Partial<CatalogQuery>) =>
    catalogHref({
      ...query,
      unlisted: false,
      filter: undefined,
      page: 1,
      ...view,
    });

  return (
    <>
      <ResultToaster />
      <ListPanel
        id="products-title"
        joinsTabs
        title="Productos"
        count={formatWholeNumber(page.total)}
        filters={
          <>
            <CatalogToolbar query={query} categories={page.categories} />
            <nav
              aria-label="Filtros"
              className="flex flex-wrap items-center gap-2"
            >
              {pills.map(({ filter, label, count }) => (
                <FilterPill
                  key={label}
                  href={viewHref({ filter })}
                  label={label}
                  count={page.counts[count]}
                  active={!query.unlisted && query.filter === filter}
                />
              ))}
              <ActionHint
                lines={[
                  "Productos marcados como no listados en el sistema de gestión.",
                  "No se ven en la tienda.",
                ]}
              >
                <FilterPill
                  href={viewHref({ unlisted: true })}
                  label="No listados"
                  count={page.counts.unlisted}
                  active={query.unlisted}
                  className="sm:ml-auto"
                />
              </ActionHint>
            </nav>
          </>
        }
        summary={pageSummary(
          query.page,
          CATALOG_PAGE_SIZE,
          page.rows.length,
          page.total,
        )}
        pagination={
          pages > 1 && (
            <Pagination
              page={query.page}
              pages={pages}
              PageLink={({ page: to, ...props }) => (
                <LoadingLink
                  href={catalogHref({ ...query, page: to })}
                  scrollToPanel
                  {...props}
                />
              )}
            />
          )
        }
      >
        <LoadingFrame>
          <ProductTable
            key={catalogHref(query)}
            rows={page.rows}
            hrefs={hrefs}
            selected={product?.code}
            readOnly={query.unlisted}
            categories={categoryChoices(tree)}
          />
        </LoadingFrame>
      </ListPanel>
      {product ? (
        <ProductPanel
          product={product}
          categories={categoryChoices(tree)}
          closeHref={catalogHref(query)}
          neighbours={neighbours}
          defaultNewUntil={argentinaDaysFromToday(NEW_DAYS)}
        />
      ) : (
        code && (
          <SideDrawer
            title={`No encontramos el producto ${code}`}
            closeHref={catalogHref(query)}
          />
        )
      )}
    </>
  );
}
