import { formatCuit } from "@/clients/cuit";
import { emailButton, emailLayout, escapeHtml } from "./layout";

export type NewClient = {
  id: string;
  email: string;
  business_name: string;
  store_name: string;
  contact_name: string;
  phone: string;
  tax_id: string;
  address: string;
  city: string;
  postal_code: string;
};

// The notice the admin gets when a client finishes registering and waits for approval.
export function newClientEmail(siteUrl: string, client: NewClient) {
  const base = siteUrl.replace(/\/+$/, "");
  const clientUrl = `${base}/admin/clientes/${encodeURIComponent(client.id)}`;
  // Whitespace collapsed: a line break in the subject would inject headers.
  const subject = `Nuevo cliente para aprobar: ${client.store_name.replace(/\s+/g, " ")}`;

  const details = [
    ["Comercio", client.store_name],
    ["Razón social", client.business_name],
    ["CUIT", formatCuit(client.tax_id)],
    ["Contacto", client.contact_name],
    ["Teléfono", client.phone],
    ["Email", client.email],
    ["Dirección", `${client.address}, ${client.city} (${client.postal_code})`],
  ];

  const rows = details
    .map(
      ([label, value]) =>
        `              <tr>
                <td style="padding: 4px 16px 4px 0; color: #4a5578; vertical-align: top">${label}</td>
                <td style="padding: 4px 0; font-weight: bold">${escapeHtml(value)}</td>
              </tr>`,
    )
    .join("\n");

  const html = emailLayout(
    base,
    `            <h1 style="margin: 0 0 16px; font-size: 28px; line-height: 1.2; color: #0a2463">Nuevo cliente para aprobar</h1>
            <p style="margin: 0 0 16px">Un comercio completó sus datos y espera tu aprobación para ver los precios.</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 0 24px">
${rows}
            </table>
            ${emailButton(clientUrl, "Ver cliente")}
            <p style="margin: 24px 0 0; color: #4a5578; font-size: 14px">Este es un aviso automático: no respondas este email.</p>`,
  );

  const text = `Nuevo cliente para aprobar

Un comercio completó sus datos y espera tu aprobación para ver los precios.

${details.map(([label, value]) => `${label}: ${value}`).join("\n")}

Ver cliente:
${clientUrl}

Este es un aviso automático: no respondas este email.
`;

  return { subject, html, text };
}
