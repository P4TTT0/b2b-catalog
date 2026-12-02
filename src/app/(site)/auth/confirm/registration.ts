import { isValidCuit } from "@/clients/cuit";

// Matches minimum_password_length in supabase/config.toml.
export const PASSWORD_MIN_LENGTH = 8;

export const FIELDS = [
  {
    name: "business_name",
    label: "Razón social",
    autoComplete: "organization",
  },
  { name: "store_name", label: "Nombre del comercio", autoComplete: "off" },
  { name: "contact_name", label: "Nombre de contacto", autoComplete: "name" },
  { name: "phone", label: "Teléfono", autoComplete: "tel" },
  { name: "tax_id", label: "CUIT", autoComplete: "off" },
  { name: "address", label: "Dirección", autoComplete: "street-address" },
  { name: "city", label: "Ciudad", autoComplete: "address-level2" },
  { name: "postal_code", label: "Código postal", autoComplete: "postal-code" },
] as const;

export type Field = (typeof FIELDS)[number]["name"];
export type Values = Record<Field, string>;
export type Errors = Partial<Record<Field | "password", string>>;

export const REQUIRED = "Completá este campo.";

// Normalizes what the user typed into what register_client stores, and reports what is wrong.
export function validateRegistration(formData: FormData) {
  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };

  const values = Object.fromEntries(
    FIELDS.map(({ name }) => [name, read(name).trim()]),
  ) as Values;
  values.tax_id = values.tax_id.replaceAll("-", "");
  values.postal_code = values.postal_code.toUpperCase();

  const password = read("password");
  const errors: Errors = {};

  for (const { name } of FIELDS) {
    if (!values[name]) errors[name] = REQUIRED;
  }
  if (values.tax_id && !/^[0-9]{11}$/.test(values.tax_id)) {
    errors.tax_id = "El CUIT tiene 11 dígitos.";
  } else if (values.tax_id && !isValidCuit(values.tax_id)) {
    errors.tax_id = "Revisá el CUIT: el último dígito no coincide.";
  }
  if (
    values.postal_code &&
    !/^([0-9]{4}|[A-Z][0-9]{4}[A-Z]{3})$/.test(values.postal_code)
  ) {
    errors.postal_code =
      "Ingresá los 4 dígitos del código postal o el CPA (por ejemplo, C1425ABC).";
  }
  const passwordIssue = validatePassword(password);
  if (passwordIssue) errors.password = passwordIssue;

  return { values, password, errors };
}

// Shared with password recovery. Returns the message to show, or undefined when the password is fine.
export function validatePassword(password: string) {
  if (!password) return REQUIRED;
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
}
