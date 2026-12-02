import { getCategoryTree, type CategoryNode } from "@/catalog/categories";
import { SITE_NAME, siteUrl } from "@/catalog/seo";
import {
  findSiteSettings,
  instagramUrl,
  type SiteSettings,
} from "@/settings/siteSettings";

// llms.txt (llmstxt.org): who the distributor is and how to buy, in plain Markdown for AI assistants. Built per request
// from the categories and the site settings, so it follows what the admin changes. Never a price, nor the minimum
// order: the site shows it only to logged-in clients.
export async function GET() {
  const [tree, settings] = await Promise.all([
    getCategoryTree(),
    findSiteSettings(),
  ]);
  return new Response(llmsText(siteUrl() ?? "", tree, settings), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}

function llmsText(
  url: string,
  tree: CategoryNode[],
  settings: SiteSettings | null,
) {
  const contact = [
    settings && `- Email: ${settings.email}`,
    settings?.instagram &&
      `- Instagram: [@${settings.instagram}](${instagramUrl(settings.instagram)})`,
  ].filter(Boolean);

  return [
    `# ${SITE_NAME}`,
    "> Distribuidora mayorista de artículos de librería escolar y de oficina, en Argentina, con más de 25 años en el rubro. Vende por mayor a librerías, papelerías, comercios y emprendedores.",
    "## Cómo comprar",
    [
      `- El catálogo es público, en ${url}/categorias. Los precios los ven solo los comercios registrados y aprobados.`,
      `- Para comprar, el comercio se registra en ${url}/ingresar y la distribuidora aprueba la cuenta.`,
      "- Con la cuenta aprobada, arma el pedido en el sitio y lo envía: le llega a la distribuidora por email.",
      "- Los precios se muestran sin IVA. No hay pago online.",
    ].join("\n"),
    "## Categorías",
    tree
      .map(({ slug, name, children }) => {
        const subcategories = children.map((child) => child.name).join(", ");
        return `- [${name}](${url}/categorias/${slug})${subcategories ? `: ${subcategories}` : ""}`;
      })
      .join("\n"),
    ...(contact.length > 0 ? ["## Contacto", contact.join("\n")] : []),
  ].join("\n\n");
}
