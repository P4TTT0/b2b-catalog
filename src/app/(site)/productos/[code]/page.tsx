import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ProductDetail, ProductDetailSkeleton } from "@/catalog/ProductDetail";
import { getProduct } from "@/catalog/products";
import { OPEN_GRAPH, productData, SHARE_IMAGE } from "@/catalog/seo";
import { JsonLd } from "@/ui/JsonLd";

type Params = PageProps<"/productos/[code]">["params"];

// The first photo is the preview when the link is shared (WhatsApp reads Open Graph). An unknown code gets nothing.
export async function generateMetadata({
  params,
}: PageProps<"/productos/[code]">): Promise<Metadata> {
  const code = decodedCode((await params).code);
  const found = code ? await getProduct(code) : null;
  if (!found) return {};
  const { name, code: shownCode, href, imageUrls } = found.product;
  const description =
    found.product.description ??
    `${name}, código ${shownCode}. Venta por mayor para comercios: registrá tu comercio para ver los precios.`;
  return {
    title: name,
    description,
    alternates: { canonical: href },
    openGraph: {
      ...OPEN_GRAPH,
      title: name,
      description,
      url: href,
      images: imageUrls[0] ?? SHARE_IMAGE,
    },
  };
}

// Not async: the code is read inside the boundary, so the shell still prerenders and shows while the product loads.
export default function ProductPage({
  params,
}: PageProps<"/productos/[code]">) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}

// notFound() runs after the shell was sent, so a missing product answers HTTP 200 with noindex, not 404.
// That is the price of prerendering the shell: a real 404 would need the lookup before any byte is sent.
async function Product({ params }: { params: Params }) {
  const code = decodedCode((await params).code);
  const found = code ? await getProduct(code) : null;
  if (!found) notFound();
  return (
    <>
      <JsonLd data={productData(found.product)} />
      <ProductDetail {...found} />
    </>
  );
}

// Next.js hands over the param still encoded. Decoding throws on a malformed escape, which is just a missing product.
// (Next.js itself already answers 500 to some, such as "/productos/100%", before this page runs.)
function decodedCode(code: string) {
  try {
    return decodeURIComponent(code);
  } catch {
    return null;
  }
}
