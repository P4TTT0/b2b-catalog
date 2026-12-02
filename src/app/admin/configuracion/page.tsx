import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminGate } from "../AdminGate";
import { SettingsSkeleton } from "../AdminSkeletons";
import { SettingsView } from "./SettingsView";

export const metadata: Metadata = { robots: { index: false } };

// Not async: the session is read inside the boundary, so the shell still prerenders.
export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <AdminGate>
        <SettingsView />
      </AdminGate>
    </Suspense>
  );
}
