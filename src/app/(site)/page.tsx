import type { Metadata } from "next";
import { getImageProps } from "next/image";
import Link from "next/link";
import { Suspense, use, type ReactNode } from "react";
import { preload } from "react-dom";

import { getCategories } from "@/catalog/categories";
import { CategoryGrid } from "@/catalog/CategoryGrid";
import { getCatalogSample, getNews, getOffers } from "@/catalog/home";
import { NEWS_HREF, OFFERS_HREF } from "@/catalog/listingQuery";
import type { Product } from "@/catalog/product";
import { ProductRail, ProductRailSkeleton } from "@/catalog/ProductRail";
import { organizationData } from "@/catalog/seo";
import { findSiteSettings } from "@/settings/siteSettings";
import { PencilDoodle } from "@/shell/PencilDoodle";
import { ScrollSnap } from "@/shell/ScrollSnap";
import { buttonClasses } from "@/ui/Button";
import { JsonLd } from "@/ui/JsonLd";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  // Not awaited: the page shell prerenders and each rail fills in at request time.
  const news = getNews();
  const offers = getOffers();

  return (
    <main className="flex flex-col gap-14 pt-4 lg:gap-20 lg:pt-8">
      {/* Page snapping: each section settles centered. */}
      <ScrollSnap />
      <PencilDoodle />
      {/* First stop, the top of the page: the margin puts the snap position above 0, so it clamps there. */}
      <div className="page-width snap-start snap-always scroll-mt-10">
        <Hero news={news} />
      </div>
      <Suspense
        fallback={
          <NewsBand>
            <ProductRailSkeleton label="Cargando las novedades…" />
          </NewsBand>
        }
      >
        <NewsSection products={news} />
      </Suspense>
      <Suspense
        fallback={
          <OffersBand>
            <ProductRailSkeleton label="Cargando las ofertas…" />
          </OffersBand>
        }
      >
        <OffersSection products={offers} />
      </Suspense>
      <Suspense>
        <CatalogSampleSection news={news} offers={offers} />
      </Suspense>
      <Suspense>
        <CategoriesSection />
      </Suspense>
      <Suspense>
        <OrganizationData />
      </Suspense>
    </main>
  );
}

// The company for search engines. The email and Instagram come from the site settings.
async function OrganizationData() {
  return <JsonLd data={organizationData(await findSiteSettings())} />;
}

// A rail with no products is left out of the page, band included.
function NewsSection({ products }: { products: Promise<Product[]> }) {
  const news = use(products);
  if (news.length === 0) return null;
  return (
    <NewsBand>
      <ProductRail
        id="news"
        title="Novedades"
        href={NEWS_HREF}
        products={news}
      />
    </NewsBand>
  );
}

function NewsBand({ children }: { children: ReactNode }) {
  return <PaperBand paper="bg-crumpled-blush">{children}</PaperBand>;
}

function OffersBand({ children }: { children: ReactNode }) {
  return <PaperBand paper="bg-crumpled-mint">{children}</PaperBand>;
}

// A band of crumpled paper with torn edges, holding a notebook page. paper is a bg-crumpled-* utility.
function PaperBand({
  paper,
  children,
}: {
  paper: string;
  children: ReactNode;
}) {
  return (
    <div className="torn-paper-shadow">
      <div className={`torn-paper ${paper}`}>
        <div className="page-width">
          {/* The snap stop is the notebook page, not the taller band: a stop taller than the screen scrolls freely. */}
          <div className="flex snap-center snap-always flex-col gap-6 rounded-lg bg-paper px-4 pt-5 pb-7 shadow-panel lg:gap-5 lg:px-8 lg:pt-4">
            <div aria-hidden="true" className="bg-notebook-holes h-4" />
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function OffersSection({ products }: { products: Promise<Product[]> }) {
  const offers = use(products);
  if (offers.length === 0) return null;
  return (
    <OffersBand>
      <ProductRail
        id="offers"
        title="Ofertas"
        href={OFFERS_HREF}
        products={offers}
      />
    </OffersBand>
  );
}

// With news or offers missing the home would be short of products: a sample of the catalog fills in.
async function CatalogSampleSection({
  news,
  offers,
}: {
  news: Promise<Product[]>;
  offers: Promise<Product[]>;
}) {
  const [newsList, offersList] = await Promise.all([news, offers]);
  if (newsList.length > 0 && offersList.length > 0) return null;
  const sample = await getCatalogSample();
  if (sample.length === 0) return null;
  return (
    <PlainBand>
      <ProductRail
        id="catalog-sample"
        title="Conocé nuestros productos"
        href="/categorias"
        linkLabel="Ver catálogo"
        products={sample}
      />
    </PlainBand>
  );
}

// Always last: the way into the catalog, whatever the rails above show. The nav already loaded the same list.
async function CategoriesSection() {
  const categories = await getCategories();
  if (categories.length === 0) return null;
  return (
    <PlainBand>
      <CategoryGrid categories={categories} />
    </PlainBand>
  );
}

function PlainBand({ children }: { children: ReactNode }) {
  return <div className="page-width snap-center snap-always">{children}</div>;
}

// The media queries match Tailwind's lg (64rem), so the photo switches with the layout even with a larger default font.
const ROW_MEDIA = "(width < 64rem)";
const FAN_MEDIA = "(width >= 64rem)";

// From xl the panel has a fixed height and the fan is sized from it, so a wider screen widens the panel without stretching the fan.
// On short screens (a 768 px laptop) that height gives way to the viewport, minus the header and a bottom margin like the top one.
// Below lg a row of upright pencils is the panel's bottom edge instead. One <picture>, so each screen downloads only its photo.
function Hero({ news }: { news: Promise<Product[]> }) {
  const {
    props: { src: rowSrc, srcSet: rowSrcSet, sizes: rowSizes },
  } = getImageProps({
    src: "/home/pencils-upright.webp",
    width: 616,
    height: 1094,
    alt: "",
    sizes: "100vw",
  });
  const {
    props: { srcSet: fanSrcSet, ...fan },
  } = getImageProps({
    src: "/home/pencil-fan.webp",
    width: 1136,
    height: 1233,
    alt: "",
    priority: true,
    sizes: "(width >= 80rem) 900px, 640px",
  });
  // getImageProps does not add the <link rel="preload"> that <Image priority> does: this is the page's LCP image.
  preload(rowSrc, {
    as: "image",
    imageSrcSet: rowSrcSet,
    imageSizes: rowSizes,
    media: ROW_MEDIA,
    fetchPriority: "high",
  });
  preload(fan.src, {
    as: "image",
    imageSrcSet: fanSrcSet,
    imageSizes: fan.sizes,
    media: FAN_MEDIA,
    fetchPriority: "high",
  });

  return (
    <section className="relative overflow-hidden rounded-lg bg-crumpled-sky px-5 pt-8 lg:px-14 lg:py-10 xl:flex xl:h-[clamp(25rem,100svh-8.75rem,34rem)] xl:items-center xl:py-0">
      <div className="relative z-10 flex flex-col items-center gap-4 text-center md:gap-5 lg:max-w-[50%] lg:items-start lg:text-left xl:max-w-150">
        {/* From lg to xl the text takes half the panel and the fan is smaller, so they do not overlap. */}
        <h1 className="text-hero text-navy">
          Todo para tu librería, en un solo pedido.
        </h1>
        {/* Narrower than the heading: on a notebook-width panel one long line reaches the pencil tips. */}
        <p className="text-navy lg:max-w-md">
          Más de 25 años acompañando a librerías, papelerías y emprendedores.
        </p>
        {/* While the news load only "Ver catálogo" shows: a button that appears is fine, one that vanishes is not. */}
        <Suspense fallback={<HeroButtons withNews={false} />}>
          <HeroButtonsForNews news={news} />
        </Suspense>
      </div>
      {/* Row: a band across the bottom edge, bled to the panel's sides, showing the tips and a bit of each pencil.
          From lg the band is gone (contents) and the fan is placed against the panel: top edge inside it and the meeting
          point past the bottom-right corner, so every pencil that shows has its tip and the point where they meet never shows. */}
      <picture className="pointer-events-none -mx-5 mt-6 block aspect-[10/3] overflow-hidden lg:contents">
        <source media={ROW_MEDIA} srcSet={rowSrcSet} sizes={rowSizes} />
        <source media={FAN_MEDIA} srcSet={fanSrcSet} sizes={fan.sizes} />
        <img
          {...fan}
          alt=""
          className="size-full object-cover object-top lg:absolute lg:top-6 lg:-right-8 lg:h-[135%] lg:w-auto xl:h-[170%] lg:max-w-none"
        />
      </picture>
    </section>
  );
}

function HeroButtonsForNews({ news }: { news: Promise<Product[]> }) {
  return <HeroButtons withNews={use(news).length > 0} />;
}

// One row always: on phones the buttons slim down, and below about 340 px their labels wrap instead.
// Without news, "Ver catálogo" is left alone and takes the room of both.
function HeroButtons({ withNews }: { withNews: boolean }) {
  return (
    <div className="flex justify-center gap-3 pt-2 sm:gap-4 lg:justify-start">
      {withNews && (
        <Link
          href={NEWS_HREF}
          className={`${buttonClasses("primary")} max-sm:px-3`}
        >
          Ver novedades
        </Link>
      )}
      <Link
        href="/categorias"
        className={`${buttonClasses("secondary")} ${withNews ? "max-sm:px-3" : "w-60 sm:w-68"}`}
      >
        Ver catálogo
      </Link>
    </div>
  );
}
