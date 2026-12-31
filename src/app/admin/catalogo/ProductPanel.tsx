"use client";

import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Lock,
  TriangleAlert,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { addDays } from "@/catalog/argentinaToday";
import { formatPrice } from "@/catalog/price";
import { ActionHint } from "@/ui/ActionHint";
import { Button } from "@/ui/Button";
import { HelpTip } from "@/ui/HelpTip";
import { TextField } from "@/ui/TextField";

import { AmountField } from "../configuracion/AmountField";
import { markReviewed, saveProduct, type CatalogResult } from "./actions";
import type { AdminProductDetail } from "./adminProducts";
import { CategoryPicker } from "./CategoryPicker";
import {
  categoryPath,
  type CategoryChoice,
} from "./categorias/categoryChoices";
import { SideDrawer } from "./SideDrawer";
import { PhotoStrip } from "./PhotoStrip";
import { VariantsEditor } from "./VariantsEditor";
import { usePhotoDraft } from "./usePhotoDraft";
import { useSave } from "./useSave";
import { useVariantDraft } from "./useVariantDraft";
import {
  minQuantityError,
  validateProduct,
  type ProductErrors,
} from "./validateProduct";

const focus = "focus-ring";

type Values = {
  displayName: string;
  description: string;
  minQuantity: string;
  step: string;
  salePrice: string;
  newUntil: string;
  saleUntil: string;
  soldOut: boolean;
  categoryId: string;
};

const initialValues = (product: AdminProductDetail): Values => ({
  displayName: product.displayName ?? "",
  description: product.description ?? "",
  minQuantity: String(product.minQuantity),
  step: String(product.step),
  salePrice: product.salePrice ? String(Math.round(product.salePrice)) : "",
  newUntil: product.newUntil ?? "",
  saleUntil: product.saleUntil ?? "",
  soldOut: product.soldOut,
  categoryId: product.categoryId ?? "",
});

// Trimmed, so a stray space is not a change.
const normalize = (values: Values): Values => ({
  ...values,
  displayName: values.displayName.trim(),
  description: values.description.trim(),
  minQuantity: values.minQuantity.trim(),
  step: values.step.trim(),
  newUntil: values.newUntil.trim(),
  saleUntil: values.saleUntil.trim(),
});

const FIELDS: (keyof Values)[] = [
  "displayName",
  "description",
  "minQuantity",
  "step",
  "salePrice",
  "newUntil",
  "saleUntil",
  "soldOut",
  "categoryId",
];

const sameValues = (a: Values, b: Values) => {
  const [x, y] = [normalize(a), normalize(b)];
  return FIELDS.every((key) => x[key] === y[key]);
};

// The fields the admin has not touched since `from` take the value of `to`: what the server sends while the admin keeps
// typing must not wipe what was typed.
function rebase(values: Values, from: Values, to: Values): Values {
  const next = { ...values };
  for (const key of FIELDS) {
    if (values[key] === from[key]) Object.assign(next, { [key]: to[key] });
  }
  return next;
}

// The fields of `sent` that differ from what the server has confirmed.
function changedFields(sent: Values, confirmed: Values): Partial<Values> {
  const [a, b] = [normalize(sent), normalize(confirmed)];
  const patch: Partial<Values> = {};
  for (const key of FIELDS) {
    if (a[key] !== b[key]) Object.assign(patch, { [key]: sent[key] });
  }
  return patch;
}

// What a save that failed after the admin moved on left behind, by product code, as the fields that were being saved:
// they go over the fresh server values when the product opens again, so the edits are never lost silently. A later
// save that works clears the entry.
const failedEdits = new Map<string, Partial<Values>>();

// The forms open right now, by product code: a save that fails after its form closed and the product opened again
// hands the edits to the new form.
const openForms = new Map<string, (patch: Partial<Values>) => void>();

// The percentage the site shows (rounded down, like the database), while the sale price is a valid one.
function discountPercent(salePrice: string, listPrice: number | null) {
  const sale = Number(salePrice);
  if (listPrice === null || !salePrice || sale < 1 || sale >= listPrice) {
    return null;
  }
  return Math.floor(((listPrice - sale) * 100) / listPrice);
}

// A white card on the drawer's cream page: one group of fields.
function Section({
  title,
  help,
  children,
}: {
  title: string;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-md border-[1.5px] border-divider bg-white px-4.5 pt-4 pb-4.5">
      <div className="flex items-center gap-1.5">
        <h3 className="text-small font-bold tracking-wider text-muted uppercase">
          {title}
        </h3>
        {help}
      </div>
      {children}
    </section>
  );
}

const lock = (
  <Lock aria-hidden="true" className="size-3 flex-none" strokeWidth={2.5} />
);

// A value Ventas 32 owns: a disabled field with a lock that says where it is changed.
function Ventas32Field({ label, value }: { label: string; value: string }) {
  return (
    <TextField
      label={label}
      value={value}
      disabled
      readOnly
      help={
        <HelpTip
          label={`${label}: se cambia en el sistema de gestión`}
          icon={lock}
        >
          Se cambia en el sistema de gestión
        </HelpTip>
      }
    />
  );
}

const shortcutButton = `min-h-13 rounded-md border-2 px-3 font-bold text-navy hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

// A date with shortcuts that count days from today, and "Quitar" to empty it.
function UntilField({
  label,
  value,
  onChange,
  error,
  help,
  notice,
  today,
  days,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  help: ReactNode;
  notice?: ReactNode;
  today: string;
  days: number[];
  disabled?: boolean;
}) {
  // The shortcuts go below the date: beside it, they leave the date too narrow to read in the drawer.
  return (
    <div className="flex flex-col gap-2">
      <TextField
        label={label}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={error}
        help={
          <>
            {help}
            {notice}
          </>
        }
        disabled={disabled}
      />
      <div className="flex flex-wrap gap-2">
        {days.map((count) => (
          <button
            key={count}
            type="button"
            disabled={disabled}
            onClick={() => onChange(addDays(today, count))}
            className={shortcutButton}
          >
            {count} días
          </button>
        ))}
        <button
          type="button"
          disabled={disabled || !value}
          onClick={() => onChange("")}
          className={shortcutButton}
        >
          Quitar
        </button>
      </div>
    </div>
  );
}

function ReviewBanner({ product }: { product: AdminProductDetail }) {
  const save = useSave();
  const [, startTransition] = useTransition();
  // The banner goes at once; it comes back if the mark could not be cleared.
  const [cleared, setCleared] = useState(false);
  if (cleared) return null;
  return (
    <section
      aria-label="Producto para revisar"
      className="flex flex-col gap-2 rounded-md border-2 border-warning bg-warning-bg p-4 text-warning"
    >
      <strong className="flex items-center gap-2">
        <TriangleAlert aria-hidden="true" className="size-5 flex-none" />
        Cambió el nombre en el sistema de gestión
      </strong>
      <p className="text-ink">
        Antes: {product.previousName}
        <br />
        Ahora: {product.originalName}
      </p>
      <p className="text-ink">
        Si es otro producto, revisá las fotos y el nombre en la web.
      </p>
      <button
        type="button"
        onClick={() => {
          setCleared(true);
          startTransition(async () => {
            const result = await save(() => markReviewed(product.code));
            if (!result.ok) setCleared(false);
          });
        }}
        className={`min-h-11 self-start rounded-md border-2 border-warning bg-white px-4 font-bold ${focus}`}
      >
        Ya lo revisé
      </button>
    </section>
  );
}

function ProductForm({
  product,
  categories,
  nextHref,
  today,
  onDirtyChange,
}: {
  product: AdminProductDetail;
  categories: CategoryChoice[];
  nextHref?: string;
  today: string;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const save = useSave();
  const photos = usePhotoDraft(product.code, product.images);
  const variants = useVariantDraft(product.code, product.variants);
  const [, startTransition] = useTransition();
  const descriptionId = useId();
  const serverValues = initialValues(product);
  const [values, setValues] = useState<Values>(() => ({
    ...serverValues,
    ...failedEdits.get(product.code),
  }));
  // What the server has, or will have once the save in flight lands: the form is clean against it at once.
  const [baseline, setBaseline] = useState(serverValues);
  const [seen, setSeen] = useState(serverValues);
  // The server's values changed while a save was in flight, so they have not been applied yet.
  const [deferred, setDeferred] = useState(false);
  const [inflight, setInflight] = useState(0);
  const [errors, setErrors] = useState<ProductErrors>({});
  const mounted = useRef(true);
  // What the server has confirmed: only a save that worked moves it. A failed save goes back to it, whatever
  // other saves are still in flight.
  const confirmed = useRef(serverValues);
  const baselineNow = useRef(baseline);
  useEffect(() => {
    baselineNow.current = baseline;
  });
  const update = (patch: Partial<Values>) =>
    setValues((current) => ({ ...current, ...patch }));

  const snapshot = JSON.stringify(normalize(serverValues));
  useEffect(() => {
    confirmed.current = serverValues;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- serverValues is what `snapshot` says
  }, [snapshot]);

  useEffect(() => {
    const code = product.code;
    mounted.current = true;
    failedEdits.delete(code);
    // Edits of a save that failed while this form was already open: they go to the fields not touched since.
    const take = (patch: Partial<Values>) =>
      setValues((current) => {
        const next = { ...current };
        for (const key of FIELDS) {
          if (key in patch && current[key] === baselineNow.current[key]) {
            Object.assign(next, { [key]: patch[key] });
          }
        }
        return next;
      });
    openForms.set(code, take);
    return () => {
      mounted.current = false;
      if (openForms.get(code) === take) openForms.delete(code);
    };
  }, [product.code]);

  // A change that comes from the server (the row's switch, a review) reaches the fields not edited since. It is only
  // looked at when the server's values change, and not while saves are in flight: until the last one lands the server
  // still sends what it had before them. A change that came during a save is applied when the saves are done.
  const changed = !sameValues(seen, serverValues);
  if (changed || (deferred && inflight === 0)) {
    if (changed) setSeen(serverValues);
    if (inflight === 0) {
      setDeferred(false);
      setBaseline(serverValues);
      setValues(rebase(values, baseline, serverValues));
    } else {
      setDeferred(true);
    }
  }

  const dirty = !sameValues(values, baseline);
  const unsaved = dirty || photos.dirty || variants.dirty;
  useEffect(() => onDirtyChange(unsaved), [unsaved, onDirtyChange]);

  const hasVariants = variants.variants.length > 0;
  const describeFailure = (failure: CatalogResult): CatalogResult =>
    mounted.current
      ? failure
      : {
          ok: false,
          message: `No pudimos guardar el producto ${product.code}. Volvé a abrirlo: tus cambios siguen en el formulario.`,
        };

  // The save runs in the background: the form is clean at once and "Guardar y seguir" moves on without waiting. A failure
  // brings the edits back, in this form or, when the admin already moved on, the next time the product opens.
  function submit(intent: "save" | "next") {
    const go = intent === "next" && nextHref;
    if (photos.uploading) return;
    if (!dirty) {
      photos.save(describeFailure);
      variants.save(describeFailure);
      if (go) router.push(nextHref, { scroll: false });
      return;
    }
    const sent = values;
    const typedPrice = sent.salePrice.trim();
    const checked = validateProduct(
      {
        ...normalize(sent),
        // As the server does: a sale price that was not touched is not checked again.
        salePrice: typedPrice !== serverValues.salePrice ? typedPrice : "",
        // An offer without a price has no end.
        saleUntil: typedPrice ? sent.saleUntil.trim() : "",
      },
      { listPrice: product.price },
    );
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    photos.save(describeFailure);
    variants.save(describeFailure);
    setBaseline(sent);
    setInflight((count) => count + 1);

    const data = new FormData();
    data.set("code", product.code);
    for (const key of FIELDS) {
      // A product with variants sends no flag: its variants decide.
      if (key === "soldOut" && hasVariants) continue;
      data.set(key, String(sent[key]));
    }
    if (go) router.push(nextHref, { scroll: false });

    startTransition(async () => {
      const result = await save(() => saveProduct(data), describeFailure);
      setInflight((count) => count - 1);
      if (result.ok) {
        confirmed.current = sent;
        failedEdits.delete(product.code);
        return;
      }
      if (mounted.current) {
        setBaseline(confirmed.current);
        setErrors(result.errors ?? {});
        return;
      }
      const patch = changedFields(sent, confirmed.current);
      const reopened = openForms.get(product.code);
      if (reopened) reopened(patch);
      else {
        failedEdits.set(product.code, {
          ...failedEdits.get(product.code),
          ...patch,
        });
      }
    });
  }

  const hasPrice = product.price !== null;
  // Shown as the admin types, so the form never waits for a save to say the pair does not work.
  const minError = minQuantityError(values.minQuantity, values.step);
  // The offer has ended: the site no longer shows it, so neither does the percentage.
  const expired = Boolean(values.saleUntil) && values.saleUntil < today;
  const percent = expired
    ? null
    : discountPercent(values.salePrice, product.price);
  const suggested = categories.find(
    (choice) => choice.id === product.suggestedCategoryId,
  );

  return (
    <form
      onSubmit={(event) => {
        // Enter in a field saves, like Guardar.
        event.preventDefault();
        submit("save");
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto overscroll-contain px-6 py-5">
        {product.previousName && <ReviewBanner product={product} />}

        <Section title="Fotos">
          <PhotoStrip
            photos={photos.photos}
            onAdd={(files) => void photos.add(files)}
            onRemove={photos.remove}
            onReorder={photos.reorder}
          />
        </Section>

        <Section title="Cómo se ve">
          <TextField
            label="Nombre en la web"
            name="displayName"
            autoComplete="off"
            placeholder={product.originalName}
            value={values.displayName}
            onChange={(event) => update({ displayName: event.target.value })}
            error={errors.displayName}
            help={
              <HelpTip label="Qué pasa si lo dejás vacío">
                Si lo dejás vacío, se muestra el nombre que tiene en el sistema
                de gestión.
              </HelpTip>
            }
          />
          <div className="flex flex-col gap-2">
            <CategoryPicker
              label="Categoría"
              name="categoryId"
              choices={categories}
              value={values.categoryId}
              onChange={(categoryId) => update({ categoryId })}
              help={
                <HelpTip label="Cómo funciona la categoría">
                  El producto se ve en el sitio solo si tiene categoría. Elegí
                  una categoría o una subcategoría.
                </HelpTip>
              }
            />
            {!values.categoryId && suggested && (
              <p className="text-small text-muted">
                Sugerida:{" "}
                <strong className="font-bold text-ink">
                  {categoryPath(suggested)}
                </strong>
                {" · "}
                <button
                  type="button"
                  onClick={() => update({ categoryId: suggested.id })}
                  className="text-navy inline-link"
                >
                  Usar
                </button>
              </p>
            )}
          </div>
          {errors.categoryId && (
            <p className="text-small font-semibold text-error">
              {errors.categoryId}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <label htmlFor={descriptionId} className="font-bold">
              Descripción
            </label>
            <textarea
              id={descriptionId}
              name="description"
              rows={3}
              value={values.description}
              onChange={(event) => update({ description: event.target.value })}
              className={`rounded-md border-2 border-navy bg-white px-3.5 py-2.5 text-body ${focus}`}
            />
          </div>
        </Section>

        <Section title="Venta">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <TextField
              label="Cantidad mínima"
              name="minQuantity"
              inputMode="numeric"
              autoComplete="off"
              value={values.minQuantity}
              onChange={(event) => update({ minQuantity: event.target.value })}
              error={minError ?? errors.minQuantity}
              help={
                <HelpTip label="Qué es la cantidad mínima">
                  Lo menos que un cliente puede pedir de este producto.
                </HelpTip>
              }
            />
            <TextField
              label="Se vende de a"
              name="step"
              inputMode="numeric"
              autoComplete="off"
              value={values.step}
              // The minimum is never adjusted to fit: an inconsistent pair is flagged on the minimum and blocks saving.
              onChange={(event) => update({ step: event.target.value })}
              error={errors.step}
              help={
                <HelpTip label="Cómo funciona el paso de venta">
                  El cliente suma o resta de a esta cantidad. Por ejemplo, de a
                  12 con mínimo 24: 24, 36, 48…
                </HelpTip>
              }
            />
          </div>
        </Section>

        <Section title="Oferta">
          {/* One column on a phone: side by side, the sale price input has no room left beside its percent. */}
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <Ventas32Field
              label="Precio de lista"
              value={
                product.price === null
                  ? "Sin precio"
                  : `${formatPrice(product.price)} + IVA`
              }
            />
            <AmountField
              label="Precio de oferta"
              name="salePrice"
              digits={values.salePrice}
              onChange={(salePrice) => update({ salePrice })}
              error={errors.salePrice}
              help={
                <HelpTip label="Cómo funciona el precio de oferta">
                  {hasPrice
                    ? "Vacío: sin oferta. Tiene que ser menor al precio de lista."
                    : "Este producto no tiene precio de lista."}
                </HelpTip>
              }
              adornment={
                percent !== null && (
                  <span className="flex items-center rounded-sm bg-success-bg px-2.5 font-bold text-success tabular-nums">
                    -{percent} %
                  </span>
                )
              }
              disabled={!hasPrice}
            />
          </div>
          <UntilField
            label="Oferta hasta"
            value={values.saleUntil}
            onChange={(saleUntil) => update({ saleUntil })}
            error={errors.saleUntil}
            today={today}
            days={[7, 30]}
            disabled={!values.salePrice}
            help={
              <HelpTip label="Cómo funciona el fin de la oferta">
                Último día en que vale la oferta. Después, el producto vuelve al
                precio de lista. Vacío: la oferta no vence.
              </HelpTip>
            }
            notice={
              expired && (
                <span className="ml-auto rounded-sm bg-warning-bg px-2.5 py-0.5 font-bold text-warning">
                  Venció
                </span>
              )
            }
          />
        </Section>

        <Section title="Estado">
          <UntilField
            label="Novedad hasta"
            value={values.newUntil}
            onChange={(newUntil) => update({ newUntil })}
            error={errors.newUntil}
            today={today}
            days={[30]}
            help={
              <HelpTip label="Cómo funciona la novedad">
                Hasta esa fecha el producto figura como novedad. Vacío: no
                figura.
              </HelpTip>
            }
          />
          {!hasVariants && (
            <div className="flex min-h-13 items-center justify-between gap-3 rounded-md border-2 bg-white px-4">
              <span className="flex items-center gap-1.5">
                <strong className="text-navy">Agotado</strong>
                <HelpTip label="Qué significa agotado">
                  Se ve con foto y precio, sin poder agregarlo al carrito.
                </HelpTip>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={values.soldOut}
                aria-label="Agotado"
                onClick={() => update({ soldOut: !values.soldOut })}
                className={`flex min-h-11 min-w-11 items-center justify-center rounded-md ${focus}`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-12 flex-none items-center rounded-full border-2 px-0.5 transition-colors duration-150 motion-reduce:transition-none ${
                    values.soldOut ? "justify-end bg-navy" : "bg-white"
                  }`}
                >
                  <span
                    className={`size-4.5 rounded-full ${values.soldOut ? "bg-white" : "bg-navy"}`}
                  />
                </span>
              </button>
            </div>
          )}
        </Section>

        <Section
          title="Variantes"
          help={
            <HelpTip label="Cómo funcionan las variantes">
              Modelos o colores del producto. El producto figura agotado cuando
              todas están agotadas.
            </HelpTip>
          }
        >
          <VariantsEditor
            variants={variants.variants}
            firstSoldOut={values.soldOut}
            onChange={variants.change}
          />
        </Section>

        <Section title="Del sistema de gestión">
          <Ventas32Field label="Nombre original" value={product.originalName} />
          <Ventas32Field
            label="Rubro y subrubro"
            value={
              product.rubro
                ? `${product.rubro} / ${product.subrubro}`
                : "Sin rubro"
            }
          />
          <Ventas32Field
            label="En lista"
            value={product.isListed ? "Sí" : "No"}
          />
        </Section>
      </div>

      <div className="flex flex-wrap justify-end gap-3 border-t-2 bg-paper px-6 py-4">
        <Button
          type="submit"
          variant="secondary"
          disabled={!unsaved || photos.uploading || Boolean(minError)}
        >
          Guardar
        </Button>
        {nextHref && (
          <Button
            disabled={photos.uploading || Boolean(minError)}
            onClick={() => submit("next")}
            className="gap-2"
          >
            Guardar y seguir
            <ChevronDown aria-hidden="true" className="size-5" />
          </Button>
        )}
      </div>
    </form>
  );
}

// Moves to the previous or next product of the table. While the form has changes it only explains why it will not move:
// aria-disabled keeps the button focusable, so the hint opens on hover and on focus.
function ProductStep({
  label,
  href,
  dirty,
  icon,
}: {
  label: string;
  href?: string;
  dirty: boolean;
  icon: ReactNode;
}) {
  const router = useRouter();
  const blocked = dirty && Boolean(href);
  const button = (
    <button
      type="button"
      aria-label={label}
      disabled={!href}
      aria-disabled={blocked || undefined}
      onClick={() => !blocked && href && router.push(href, { scroll: false })}
      className={`flex size-11 flex-none items-center justify-center rounded-md text-navy transition-colors hover:bg-surface disabled:opacity-40 disabled:hover:bg-transparent aria-disabled:opacity-40 aria-disabled:hover:bg-transparent ${focus}`}
    >
      {icon}
    </button>
  );
  return blocked ? (
    <ActionHint lines={["Guardá o descartá los cambios"]}>{button}</ActionHint>
  ) : (
    button
  );
}

type Neighbours = { previousHref?: string; nextHref?: string };

// The links to the products around this one in the table. A save can move the product to another page or out of the
// filter, and the page then no longer lists it: the neighbours it had stay, so the arrows keep working.
function useNeighbours(code: string, found?: Neighbours) {
  const [kept, setKept] = useState<{ code: string; found?: Neighbours }>({
    code,
    found,
  });
  if (
    kept.code !== code ||
    (found &&
      (kept.found?.previousHref !== found.previousHref ||
        kept.found?.nextHref !== found.nextHref))
  ) {
    setKept({ code, found });
  }
  return found ?? (kept.code === code ? kept.found : undefined);
}

// The drawer of the product that ?producto= names. It overlays the table; closing it removes the product from the URL.
export function ProductPanel({
  product,
  categories,
  closeHref,
  neighbours,
  today,
}: {
  product: AdminProductDetail;
  // Every category and subcategory, for the picker that files this product under one of them.
  categories: CategoryChoice[];
  closeHref: string;
  // Undefined when the page does not list the product.
  neighbours?: Neighbours;
  // The Argentine calendar day, for the date shortcuts and to tell an expired offer.
  today: string;
}) {
  const [dirty, setDirty] = useState(false);
  const { previousHref, nextHref } =
    useNeighbours(product.code, neighbours) ?? {};

  // Reloading or leaving the site: the browser asks with its own words.
  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  return (
    <SideDrawer
      unsaved={dirty}
      meta={`Código ${product.code}`}
      title={product.displayName ?? product.originalName}
      closeHref={closeHref}
      actions={
        <>
          {!product.categoryId && (
            <span className="mr-1 inline-flex h-6.5 items-center gap-1 rounded-full border-[1.5px] border-warning bg-warning-bg px-2.5 text-small font-bold whitespace-nowrap text-warning">
              <CircleAlert aria-hidden="true" className="size-3.5" />
              Sin categoría
            </span>
          )}
          <ProductStep
            label="Producto anterior"
            href={previousHref}
            dirty={dirty}
            icon={<ChevronUp aria-hidden="true" className="size-5" />}
          />
          <ProductStep
            label="Producto siguiente"
            href={nextHref}
            dirty={dirty}
            icon={<ChevronDown aria-hidden="true" className="size-5" />}
          />
        </>
      }
    >
      <ProductForm
        key={product.code}
        product={product}
        categories={categories}
        nextHref={nextHref}
        today={today}
        onDirtyChange={setDirty}
      />
    </SideDrawer>
  );
}
