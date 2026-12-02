import { useId, type ComponentProps, type ReactNode } from "react";

type TextFieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
  // Sits beside the label, for a HelpTip. Hints never go under the field: only errors do.
  help?: ReactNode;
  // Sits inside the input, on the right. The caller must keep it within the input's height.
  adornment?: ReactNode;
  // Sits inside the input, on the left, such as a currency sign.
  leading?: string;
};

export function TextField({
  label,
  error,
  help,
  adornment,
  leading,
  className = "",
  ...props
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const describedBy = [error && errorId].filter(Boolean);

  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <div className="flex items-center gap-1.5">
        <label htmlFor={id} className="font-bold">
          {label}
        </label>
        {help}
      </div>
      <div className="relative">
        <input
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy.join(" ") || undefined}
          className={`h-13 w-full rounded-md border-2 bg-white px-3.5 text-body placeholder:text-muted focus-ring disabled:cursor-not-allowed disabled:border-dashed disabled:border-line disabled:bg-agotado-bg disabled:text-muted ${
            adornment ? "pr-24" : ""
          } ${leading ? "pl-9" : ""} ${error ? "border-error" : "border-navy"}`}
        />
        {leading && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-bold text-muted"
          >
            {leading}
          </span>
        )}
        {adornment && (
          <div className="absolute inset-y-1.5 right-1.5 flex">{adornment}</div>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-small font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  );
}
