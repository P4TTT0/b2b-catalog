type AdminSection = "clients" | "orders" | "catalog" | "settings";

// The panel's section a path belongs to, for the rail and the mobile bar. Clients is the panel's home (/admin) and
// holds its client pages (/admin/clientes/…).
export function adminSection(pathname: string): AdminSection {
  if (pathname.startsWith("/admin/pedidos")) return "orders";
  if (pathname.startsWith("/admin/catalogo")) return "catalog";
  if (pathname.startsWith("/admin/configuracion")) return "settings";
  return "clients";
}
