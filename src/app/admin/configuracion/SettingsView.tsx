import { getSiteSettings } from "@/settings/siteSettings";

import { SettingsForm } from "./SettingsForm";

export async function SettingsView() {
  const settings = await getSiteSettings();

  return (
    <div className="mx-auto flex max-w-250 flex-col gap-8 tabular-nums">
      <header className="flex flex-col gap-1">
        <h1 className="text-section text-navy">Configuración</h1>
        <p className="text-muted">
          Los datos de contacto del sitio y el monto mínimo del pedido.
        </p>
      </header>
      <SettingsForm settings={settings} />
    </div>
  );
}
