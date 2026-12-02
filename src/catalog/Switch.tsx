import { Badge } from "@/ui/Badge";

const labels = {
  oferta: "Solo ofertas",
  nuevo: "Solo novedades",
};

// A "Mostrar" switch. The visible label is the product-card badge; the accessible name says what the switch does.
export function Switch({
  kind,
  checked,
  onChange,
}: {
  kind: keyof typeof labels;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labels[kind]}
      onClick={onChange}
      className="flex min-h-11 w-full items-center justify-between rounded-md focus-ring"
    >
      <Badge kind={kind} />
      <span
        aria-hidden="true"
        className={`flex h-7 w-11.5 flex-none items-center rounded-full border-2 px-0.5 transition-colors duration-150 ${
          checked ? "bg-celeste" : "bg-white"
        }`}
      >
        <span
          className={`size-4.5 rounded-full bg-navy transition-[translate] duration-150 ${
            checked ? "translate-x-5" : ""
          }`}
        />
      </span>
    </button>
  );
}
