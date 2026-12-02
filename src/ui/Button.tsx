import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "solid" | "celeste";

// Hard-shadow controls lift on hover and sink into their shadow when pressed.
export const pressClasses =
  "transition-[translate,box-shadow,background-color] duration-150 not-disabled:hover:-translate-x-0.5 not-disabled:hover:-translate-y-0.5 not-disabled:active:translate-x-1 not-disabled:active:translate-y-1 not-disabled:active:shadow-none";

const base =
  "inline-flex min-h-12 items-center justify-center rounded-md border-2 px-5 text-center text-base font-bold focus-ring";

const variants: Record<Variant, string> = {
  primary: `${pressClasses} border-navy bg-navy text-white shadow-hard-blue hover:shadow-[6px_6px_0_var(--color-blue)]`,
  secondary: `${pressClasses} border-navy bg-white text-navy shadow-hard-sm hover:shadow-[6px_6px_0_var(--color-navy)]`,
  celeste: `${pressClasses} border-navy bg-celeste text-navy shadow-hard-sm hover:shadow-[6px_6px_0_var(--color-navy)]`,
  // Flat, for repeated actions inside cards: brightens on hover, gives a quick squeeze on press.
  solid:
    "border-navy bg-navy text-white transition-[background-color,border-color,scale] duration-200 ease-out hover:border-blue hover:bg-blue active:scale-[0.96] active:duration-75",
};

const disabled =
  "cursor-not-allowed border-dashed border-line bg-agotado-bg text-muted";

// Shared with links that must look like buttons.
export function buttonClasses(variant: Variant) {
  return `${base} ${variants[variant]}`;
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant };

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const look = props.disabled ? `${base} ${disabled}` : buttonClasses(variant);
  return <button type={type} className={`${look} ${className}`} {...props} />;
}
