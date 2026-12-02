type SettingsFields = {
  email: string;
  phone: string;
  instagram: string;
  minOrderNet: string;
};

export type SettingsErrors = Partial<Record<keyof SettingsFields, string>>;

type ValidSettings = {
  email: string;
  phone: string;
  instagram: string | null;
  minOrderNet: number;
};

// The same rules as the site_settings checks, so the form explains what the database would reject.
// ? & , ; < > " % are out: they could add headers or recipients to the mailto link.
const EMAIL = /^[^@\s?&,;<>"%]+@[^@\s?&,;<>"%]+\.[^@\s?&,;<>"%]+$/;
const PHONE_MAX_LENGTH = 30;
const INSTAGRAM_USERNAME = /^[A-Za-z0-9._]{1,30}$/;
// Whole pesos, within numeric(12, 2): up to 10 digits.
const AMOUNT = /^\d{1,10}$/;

export function validateSettings(
  fields: SettingsFields,
):
  | { ok: true; settings: ValidSettings }
  | { ok: false; errors: SettingsErrors } {
  const email = fields.email.trim();
  const phone = fields.phone.trim();
  const instagram = fields.instagram.trim();
  const minOrderNet = fields.minOrderNet.trim();
  const errors: SettingsErrors = {};

  if (!EMAIL.test(email)) errors.email = "Ingresá un email válido.";
  if (phone.length === 0 || phone.length > PHONE_MAX_LENGTH) {
    errors.phone = "Ingresá un teléfono de hasta 30 caracteres.";
  }
  if (instagram && !INSTAGRAM_USERNAME.test(instagram)) {
    errors.instagram =
      "Ingresá solo el usuario, sin @ ni link. Puede tener letras, números, puntos y guiones bajos.";
  }
  if (!AMOUNT.test(minOrderNet) || Number(minOrderNet) <= 0) {
    errors.minOrderNet = "Ingresá un monto en pesos mayor a 0, sin decimales.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    settings: {
      email,
      phone,
      instagram: instagram || null,
      minOrderNet: Number(minOrderNet),
    },
  };
}
