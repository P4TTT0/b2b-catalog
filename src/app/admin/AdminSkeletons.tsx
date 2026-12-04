import type { ReactNode } from "react";

import { boneClasses as block } from "@/ui/Skeleton";

import { AdminMain } from "./AdminMain";

// Loading shapes for the admin pages, sized like the real content so nothing shifts when it arrives. Presentational only.

function Group() {
  return (
    <div className="flex flex-col gap-2">
      <div className={`mx-5 h-4 w-24 ${block}`} />
      <div className="overflow-hidden rounded-lg border-2 bg-white shadow-hard">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="h-13 border-t border-divider first:border-t-0"
          />
        ))}
      </div>
    </div>
  );
}

export function ClientDetailSkeleton() {
  return (
    <AdminMain busy>
      <div aria-hidden="true">
        <div className="sticky top-15.5 z-5 -mx-4 -mt-6 flex min-h-11 items-center border-b-2 bg-white px-4 sm:-mx-8 sm:px-8 lg:top-0 lg:-mx-14 lg:-mt-10 lg:px-14">
          <div className={`h-5 w-24 ${block}`} />
        </div>
        <div className="mx-auto mt-6 flex max-w-250 flex-col gap-7 pb-24 md:pb-0">
          <div className="flex items-center gap-3 md:gap-5">
            <div className={`h-10 w-64 max-w-full md:h-11 ${block}`} />
            <div className={`h-7 w-24 rounded-full ${block}`} />
          </div>
          <div className="grid gap-7 md:grid-cols-2 md:items-start">
            {[0, 1, 2, 3].map((group) => (
              <Group key={group} />
            ))}
          </div>
        </div>
      </div>
    </AdminMain>
  );
}

function PanelSkeleton({
  joinsTabs = false,
  children,
}: {
  joinsTabs?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`overflow-hidden rounded-lg border-2 bg-white shadow-hard ${
        joinsTabs ? "rounded-tl-none" : ""
      }`}
    >
      <div className="flex h-15 items-center border-b-2 bg-surface px-4 sm:h-18 sm:px-6">
        <div className={`h-7 w-40 ${block}`} />
      </div>
      {children}
    </div>
  );
}

export function ClientsPanelSkeleton() {
  return (
    <AdminMain busy>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <div className="flex flex-col gap-1">
          <div className={`h-10 w-48 md:h-11 ${block}`} />
          <div className={`h-6 w-80 max-w-full ${block}`} />
        </div>
        <PanelSkeleton>
          <div className="grid grid-cols-1 gap-4 p-4 sm:p-6 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((card) => (
              <div
                key={card}
                className="h-52 rounded-md border-2 border-divider bg-white"
              />
            ))}
          </div>
        </PanelSkeleton>
        <PanelSkeleton>
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-22 border-b border-divider last:border-b-0"
            />
          ))}
        </PanelSkeleton>
      </div>
    </AdminMain>
  );
}

export function OrdersPanelSkeleton() {
  return (
    <AdminMain busy>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <div className="flex flex-col gap-1">
          <div className={`h-10 w-48 md:h-11 ${block}`} />
          <div className={`h-6 w-80 max-w-full ${block}`} />
        </div>
        <PanelSkeleton>
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-24 border-b border-divider last:border-b-0"
            />
          ))}
        </PanelSkeleton>
      </div>
    </AdminMain>
  );
}

export function SettingsSkeleton() {
  return (
    <AdminMain busy>
      <div aria-hidden="true" className="mx-auto flex max-w-250 flex-col gap-8">
        <div className="flex flex-col gap-1">
          <div className={`h-10 w-48 md:h-11 ${block}`} />
          <div className={`h-6 w-80 max-w-full ${block}`} />
        </div>
        <div className="h-96 rounded-lg border-2 bg-white shadow-hard md:h-80" />
      </div>
    </AdminMain>
  );
}

// The views of the catalog sit under its title and tabs, so their shapes start below them.

function CatalogHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className={`h-10 w-48 md:h-11 ${block}`} />
      <div className="-mb-0.5 flex items-end gap-2.5">
        {[0, 1].map((tab) => (
          <div
            key={tab}
            className="flex h-14 flex-1 items-center rounded-t-md border-2 bg-dimmed px-5 sm:h-21 sm:max-w-100"
          >
            <div className={`h-5 w-32 ${block}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CatalogSkeleton() {
  return (
    <div aria-hidden="true">
      <PanelSkeleton joinsTabs>
        <div className="flex flex-col gap-3 border-b-2 p-4 sm:p-6">
          <div className="flex flex-wrap gap-3">
            <div className={`h-12 w-full sm:w-96 ${block}`} />
            <div className={`h-12 w-48 ${block}`} />
          </div>
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4].map((pill) => (
              <div key={pill} className={`h-10 w-28 rounded-full ${block}`} />
            ))}
          </div>
        </div>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="h-18 border-b border-divider last:border-b-0"
          />
        ))}
      </PanelSkeleton>
    </div>
  );
}

// While the session is read: the whole page, with the products view as its body.
export function CatalogShellSkeleton() {
  return (
    <AdminMain busy>
      <div className="flex flex-col">
        <div aria-hidden="true">
          <CatalogHeaderSkeleton />
        </div>
        <CatalogSkeleton />
      </div>
    </AdminMain>
  );
}

export function CategoriesSkeleton() {
  return (
    <div aria-hidden="true">
      <PanelSkeleton joinsTabs>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div
            key={row}
            className="h-17 border-b border-divider last:border-b-0"
          />
        ))}
      </PanelSkeleton>
    </div>
  );
}
