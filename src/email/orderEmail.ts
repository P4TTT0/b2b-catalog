import { IVA_RATE_PERCENT, formatPrice } from "@/catalog/price";
import { formatCuit } from "@/clients/cuit";
import type { Order } from "@/orders/order";
import { formatSentAt } from "@/orders/sentAt";
import { cartTotals } from "@/orders/totals";

import { emailButton, emailLayout, escapeHtml } from "./layout";

const CELL =
  "padding: 8px; border-bottom: 1px solid #d5d9e3; vertical-align: top";
const NUMBER = `${CELL}; text-align: right; white-space: nowrap`;

// What changes between the distributor's email and the client's copy; the order itself reads the same in both.
type Wording = {
  subject: string;
  title: string;
  intro: string;
  // A link to the order's page; only the client's copy has it, the distributor prints the attached note.
  button?: string;
  replyNote: string;
};

// An order email: who sent it, every line with its code, and the totals. Everything the client typed is escaped.
function orderMessage(
  siteUrl: string,
  order: Order,
  clientEmail: string,
  wording: Wording,
) {
  const base = siteUrl.replace(/\/+$/, "");
  const { client, lines } = order;
  const totals = cartTotals(lines);
  const { subject, title, intro, button, replyNote } = wording;
  const orderUrl = `${base}/pedidos/${order.id}`;
  const buttonHtml = button ? emailButton(orderUrl, button) : "";
  const buttonText = button ? `\n${button}: ${orderUrl}\n` : "";

  const clientRows: [string, string][] = [
    ["Comercio", client.storeName],
    ["Razón social", client.businessName],
    ["CUIT", formatCuit(client.taxId)],
    ["Contacto", client.contactName],
    ["Teléfono", client.phone],
    ["Email", clientEmail],
    ["Dirección", `${client.address}, ${client.city} (${client.postalCode})`],
  ];

  const noteHtml = order.note
    ? `<p style="margin: 0 0 24px; font-size: 15px"><strong style="color: #0a2463">Aclaraciones</strong><br /><span style="white-space: pre-wrap">${escapeHtml(order.note).replace(/\r?\n/g, "<br />")}</span></p>`
    : "";
  const noteText = order.note ? `\nAclaraciones:\n${order.note}\n` : "";

  const lineRows = lines
    .map(
      (line) => `<tr>
                <td style="${CELL}; white-space: nowrap">${escapeHtml(line.code)}</td>
                <td style="${CELL}">${escapeHtml(line.name)}${line.variant ? `<br /><span style="color: #4a5578; font-size: 14px">${escapeHtml(line.variant)}</span>` : ""}</td>
                <td style="${NUMBER}">${line.quantity}</td>
                <td style="${NUMBER}">${formatPrice(line.unitPrice)}</td>
                <td style="${NUMBER}">${formatPrice(line.quantity * line.unitPrice)}</td>
              </tr>`,
    )
    .join("\n");

  const html = emailLayout(
    base,
    `            <h1 style="margin: 0 0 8px; font-size: 28px; line-height: 1.2; color: #0a2463">${escapeHtml(title)}</h1>
            <p style="margin: 0 0 24px; color: #4a5578">${escapeHtml(intro)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 0 24px; font-size: 15px">
${clientRows.map(([label, value]) => `              <tr><td style="padding: 2px 16px 2px 0; color: #4a5578">${label}</td><td style="padding: 2px 0">${escapeHtml(value)}</td></tr>`).join("\n")}
            </table>
            ${noteHtml}<table cellpadding="0" cellspacing="0" width="100%" style="border-collapse: collapse; font-size: 14px">
              <tr style="color: #4a5578; text-align: left">
                <th style="${CELL}">Código</th>
                <th style="${CELL}">Producto</th>
                <th style="${NUMBER}">Cant.</th>
                <th style="${NUMBER}">Precio s/IVA</th>
                <th style="${NUMBER}">Subtotal</th>
              </tr>
${lineRows}
            </table>
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin: 16px 0 24px">
              <tr><td style="padding: 2px 0; color: #4a5578">Subtotal sin IVA</td><td style="padding: 2px 0; text-align: right">${formatPrice(totals.net)}</td></tr>
              <tr><td style="padding: 2px 0; color: #4a5578">IVA ${IVA_RATE_PERCENT}%</td><td style="padding: 2px 0; text-align: right">${formatPrice(totals.iva)}</td></tr>
              <tr><td style="padding: 6px 0 0; font-weight: bold; color: #0a2463">Total con IVA</td><td style="padding: 6px 0 0; text-align: right; font-weight: bold; color: #0a2463; font-size: 18px">${formatPrice(totals.total)}</td></tr>
            </table>
            ${buttonHtml}<p style="margin: ${button ? "24px" : "0"} 0 0; color: #4a5578; font-size: 14px">${replyNote}</p>`,
  );

  const text = `${title}
${intro}

${clientRows.map(([label, value]) => `${label}: ${value}`).join("\n")}
${noteText}
${lines
  .map(
    (line) =>
      `${line.code}  ${line.name}${line.variant ? ` (${line.variant})` : ""}
  ${line.quantity} x ${formatPrice(line.unitPrice)} = ${formatPrice(line.quantity * line.unitPrice)}`,
  )
  .join("\n")}

Subtotal sin IVA: ${formatPrice(totals.net)}
IVA ${IVA_RATE_PERCENT}%: ${formatPrice(totals.iva)}
Total con IVA: ${formatPrice(totals.total)}
${buttonText}
${replyNote}
`;

  return { subject, html, text };
}

// To the distributor. Replying goes to the client (the caller sets reply-to). noteAttached: the order note PDF travels
// with the email, so the body says so.
export function orderEmail(
  siteUrl: string,
  order: Order,
  clientEmail: string,
  noteAttached: boolean,
) {
  const title = `Nuevo pedido de ${order.client.storeName}`;
  return orderMessage(siteUrl, order, clientEmail, {
    subject: title,
    title,
    intro: `Enviado el ${formatSentAt(order.sentAt)}.${noteAttached ? " Adjuntamos la nota de pedido en PDF, lista para imprimir." : ""}`,
    replyNote: "Si respondés este email, le escribís al cliente.",
  });
}

// The client's copy, as the confirmation. Replying goes to the distributor (the caller sets reply-to).
export function orderCopyEmail(
  siteUrl: string,
  order: Order,
  clientEmail: string,
) {
  return orderMessage(siteUrl, order, clientEmail, {
    subject: "Recibimos tu pedido",
    title: "Recibimos tu pedido",
    intro: `Le enviamos tu pedido del ${formatSentAt(order.sentAt)} a la distribuidora. Este es el detalle.`,
    button: "Ver tu pedido",
    replyNote:
      "Si tenés una consulta sobre el pedido, respondé este email y le escribís a la distribuidora.",
  });
}
