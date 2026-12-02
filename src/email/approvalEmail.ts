import { emailButton, emailLayout } from "./layout";

// The address travels in the fragment: browsers never send it, so it stays out of the server request logs.
export function approvalEmail(siteUrl: string, clientEmail: string) {
  const base = siteUrl.replace(/\/+$/, "");
  const loginUrl = `${base}/ingresar#email=${encodeURIComponent(clientEmail)}`;
  const subject = "Tu cuenta fue aprobada";

  const html = emailLayout(
    base,
    `            <h1 style="margin: 0 0 16px; font-size: 28px; line-height: 1.2; color: #0a2463">Tu cuenta fue aprobada</h1>
            <p style="margin: 0 0 16px">Ya podés ver los precios de Distribuidora Lionel.</p>
            <p style="margin: 0 0 24px">Ingresá con tu email y tu contraseña para empezar a armar tu pedido:</p>
            ${emailButton(loginUrl, "Ingresar")}
            <p style="margin: 24px 0 0; color: #4a5578; font-size: 14px">Este es un aviso automático: no respondas este email.</p>`,
  );

  const text = `Tu cuenta fue aprobada

Ya podés ver los precios de Distribuidora Lionel.

Ingresá con tu email y tu contraseña para empezar a armar tu pedido:
${loginUrl}

Este es un aviso automático: no respondas este email.
`;

  return { subject, html, text };
}
