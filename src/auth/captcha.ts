export const CAPTCHA_FAILED =
  "No pudimos verificar que no sos un robot. Recargá la página e intentá de nuevo.";

// The widget (src/ui/useCaptcha.tsx) puts the token in the form. Without one the check cannot pass.
export function captchaToken(formData: FormData) {
  const value = formData.get("captchaToken");
  return typeof value === "string" && value ? value : undefined;
}
