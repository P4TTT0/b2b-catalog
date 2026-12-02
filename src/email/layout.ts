const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

// The frame every app email shares. The look follows supabase/templates/confirmation.html: mail clients ignore
// stylesheets, so styles are inline. base is the site address without a trailing slash; content is trusted HTML.
export function emailLayout(base: string, content: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #fbf8ec">
  <tr>
    <td align="center" style="padding: 32px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border: 2px solid #0a2463; border-radius: 8px; font-family: Arial, Helvetica, sans-serif; color: #0a1a3f; font-size: 16px; line-height: 1.5">
        <tr>
          <td style="padding: 24px 32px; border-bottom: 2px solid #0a2463">
            <img src="${escapeHtml(base)}/email/logo.png" width="58" height="56" alt="Logo de Distribuidora Lionel" style="vertical-align: middle; border: 0" />
            <span style="vertical-align: middle; margin-left: 12px; font-size: 20px; font-weight: bold; color: #0a2463">Distribuidora Lionel</span>
          </td>
        </tr>
        <tr>
          <td style="padding: 32px">
${content}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
`;
}

// A button-looking link, the one the approval email uses.
export function emailButton(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 6px 6px 0">
              <tr>
                <td style="background-color: #0a2463; border-radius: 6px; box-shadow: 5px 5px 0 #004db7">
                  <a href="${escapeHtml(href)}" style="display: inline-block; padding: 14px 24px; font-weight: bold; color: #ffffff; text-decoration: none">${label}</a>
                </td>
              </tr>
            </table>`;
}
