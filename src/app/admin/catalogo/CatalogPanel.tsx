import { cookies } from "next/headers";

import { argentinaToday } from "@/catalog/argentinaToday";
import { pageSummary } from "@/catalog/Pagination";
import { formatWholeNumber } from "@/catalog/price";
import { ActionHint } from "@/ui/ActionHint";
import { PAGE_SIZES, pageSizeCookie } from "@/ui/pageSize";
import { ListPanel } from "@/ui/ListPanel";
import { ResultToaster } from "@/ui/ResultToast";

import { getAdminCategories } from "./categorias/adminCategories";
import { categoryChoices } from "./categorias/categoryChoices";
import { getAdminProduct, getCatalogPage } from "./adminProducts";
import {
  CATALOG_TABLE_ID,
  catalogHref,
  catalogQueryFrom,
  isVisibleView,
  PILLS,
  pillIsActive,
  pillQuery,
  visibleQuery,
  productFrom,
} from "./catalogQuery";
import { FilterPill } from "./FilterPill";
import { LoadingFrame } from "./CatalogLoading";
import { CatalogPager } from "./CatalogPager";
import { ProductPanel } from "./ProductPanel";
import { ProductTable } from "./ProductTable";
import { SideDrawer } from "./SideDrawer";

// What Ventas 32 decides is not edited here: the table lists the products and completes how they look on the site.
// The column filters (?q=, ?categoria=, ?foto=, ?oferta=, ?agotado=) and the quick filters (?revisar=, ?novedades=,
// and the pills' own conditions) add up; ?estado=no-listados chooses the other view, ?pagina= and ?por-pagina= the
// page, ?orden= the sorted column and ?producto= the product open in the drawer.
export async function CatalogPanel({
  searchParams,
}: {
  searchParams: PageProps<"/admin/catalogo">["searchParams"];
}) {
  const params = await searchParams;
  const saved = (await cookies()).get(pageSizeCookie(CATALOG_TABLE_ID))?.value;
  const query = catalogQueryFrom(params, saved);
  const code = query.unlisted ? undefined : productFrom(params);
  const [page, product, tree] = await Promise.all([
    getCatalogPage(query),
    code ? getAdminProduct(code) : null,
    getAdminCategories(),
  ]);

  const pages = Math.max(1, Math.ceil(page.total / query.pageSize));
  const hrefs = Object.fromEntries(
    page.rows.map((row) => [row.code, catalogHref(query, row.code)]),
  );
  // Undefined when the product is not on this page (a save can move it to another page or out of the filter): the
  // drawer then keeps the neighbours it had.
  const index = page.rows.findIndex((row) => row.code === product?.code);
  // The first and last rows of the page have the product on the neighbouring page as their neighbour.
  const neighbours =
    index >= 0
      ? {
          previousHref:
            index > 0
              ? catalogHref(query, page.rows[index - 1].code)
              : page.before &&
                catalogHref(
                  { ...query, page: query.page - 1 },
                  page.before.code,
                ),
          nextHref:
            index < page.rows.length - 1
              ? catalogHref(query, page.rows[index + 1].code)
              : page.after &&
                catalogHref(
                  { ...query, page: query.page + 1 },
                  page.after.code,
                ),
        }
      : undefined;

  return (
    <>
      <ResultToaster />
      <ListPanel
        id="products-title"
        joinsTabs
        title="Productos"
        count={formatWholeNumber(page.total)}
        filters={
          <nav
            aria-label="Filtros"
            className="flex flex-wrap items-center gap-2"
          >
            <FilterPill
              href={catalogHref(visibleQuery(query))}
              label="Visibles"
              count={page.counts.visible}
              active={isVisibleView(query)}
            />
            {PILLS.map((pill) => (
              <FilterPill
                key={pill.id}
                href={catalogHref(pillQuery(query, pill))}
                label={pill.label}
                count={page.counts[pill.id]}
                active={pillIsActive(query, pill)}
              />
            ))}
            <ActionHint
              lines={[
                "Productos marcados como no listados en el sistema de gestión.",
                "No se ven en la tienda.",
              ]}
            >
              <FilterPill
                href={catalogHref({ ...query, unlisted: true, page: 1 })}
                label="No listados"
                count={page.counts.unlisted}
                active={query.unlisted}
              />
            </ActionHint>
          </nav>
        }
        summary={pageSummary(
          query.page,
          query.pageSize,
          page.rows.length,
          page.total,
        )}
        pagination={
          page.total > PAGE_SIZES[0] && (
            <CatalogPager query={query} pages={pages} />
          )
        }
      >
        <LoadingFrame>
          <ProductTable
            rows={page.rows}
            query={query}
            hrefs={hrefs}
            selected={product?.code}
            readOnly={query.unlisted}
            categories={categoryChoices(tree)}
            filterCategories={page.categories}
          />
        </LoadingFrame>
      </ListPanel>
      {product ? (
        <ProductPanel
          product={product}
          categories={categoryChoices(tree)}
          closeHref={catalogHref(query)}
          neighbours={neighbours}
          today={argentinaToday()}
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
