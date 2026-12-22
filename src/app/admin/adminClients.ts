import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";

const PENDING_CARDS = 3;

export type AdminClient = {
  id: string;
  storeName: string;
  city: string;
  taxId: string;
  createdAt: string;
};

export type ListedClient = {
  id: string;
  storeName: string;
  city: string;
  minimumRequired: boolean;
};
export type ListStatus = "approved" | "blocked";

type ClientRow = {
  id: string;
  store_name: string;
  city: string;
  tax_id: string;
  created_at: string;
  status: "pending" | ListStatus;
  minimum_required: boolean;
};

const columns =
  "id, store_name, city, tax_id, created_at, status, minimum_required";

// Server only. These read with the admin's session, so RLS decides what comes back (admins read every client).
// A failure throws: an empty list would read as "nobody is waiting", which is wrong.
// PostgREST caps one response at max_rows (1000): the exact count makes a truncation visible instead of silent.
async function readClients(): Promise<ClientRow[]> {
  await io();
  const supabase = await createSessionClient();
  const { data, error, count } = await supabase
    .from("clients")
    .select(columns, { count: "exact" })
    .order("created_at", { ascending: false })
    .overrideTypes<ClientRow[], { merge: false }>();
  if (error) throw error;
  if (count !== null && count > data.length) {
    console.error("The clients list is truncated by the row limit", {
      returned: data.length,
      total: count,
    });
  }
  return data;
}

export async function getPendingCount(): Promise<number> {
  await io();
  const supabase = await createSessionClient();
  const { count, error } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) throw error;
  return count ?? 0;
}

export type ClientDetail = {
  id: string;
  status: "pending" | "approved" | "blocked";
  businessName: string;
  storeName: string;
  taxId: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
  createdAt: string;
  approvedAt: string | null;
  updatedAt: string;
  minimumRequired: boolean;
};

type ClientDetailRow = {
  id: string;
  status: ClientDetail["status"];
  business_name: string;
  store_name: string;
  tax_id: string;
  contact_name: string;
  phone: string;
  address: string;
  city: string;
  postal_code: string;
  created_at: string;
  approved_at: string | null;
  updated_at: string;
  minimum_required: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Server only. Null when the client does not exist. The email lives in auth.users, so it comes from
// get_client_email, which checks is_admin() itself; a non-admin makes it throw instead of returning data.
export async function getClientDetail(
  id: string,
): Promise<ClientDetail | null> {
  // Postgres rejects a malformed uuid with an error: a made-up URL is "not found", not a failure.
  if (!UUID.test(id)) return null;

  await io();
  const supabase = await createSessionClient();
  const { data: row, error } = await supabase
    .from("clients")
    .select(
      "id, status, business_name, store_name, tax_id, contact_name, phone, address, city, postal_code, created_at, approved_at, updated_at, minimum_required",
    )
    .eq("id", id)
    .maybeSingle<ClientDetailRow>();
  if (error) throw error;
  if (!row) return null;

  const { data: email, error: emailError } = await supabase.rpc(
    "get_client_email",
    { p_client_id: id },
  );
  if (emailError) throw emailError;

  return {
    id: row.id,
    status: row.status,
    businessName: row.business_name,
    storeName: row.store_name,
    taxId: row.tax_id,
    contactName: row.contact_name,
    phone: row.phone,
    email: email as string,
    address: row.address,
    city: row.city,
    postalCode: row.postal_code,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
    updatedAt: row.updated_at,
    minimumRequired: row.minimum_required,
  };
}

// Fits the few hundred clients of one distributor: one read, split here.
export async function getClientsPanel(listStatus: ListStatus) {
  const rows = await readClients();
  const pending = rows.filter((row) => row.status === "pending");
  const listed = rows.filter((row) => row.status === listStatus);

  return {
    pending: pending.slice(0, PENDING_CARDS).map((row): AdminClient => ({
      id: row.id,
      storeName: row.store_name,
      city: row.city,
      taxId: row.tax_id,
      createdAt: row.created_at,
    })),
    pendingTotal: pending.length,
    counts: {
      approved: rows.filter((row) => row.status === "approved").length,
      blocked: rows.filter((row) => row.status === "blocked").length,
    },
    listed: listed
      .map((row): ListedClient => ({
        id: row.id,
        storeName: row.store_name,
        city: row.city,
        minimumRequired: row.minimum_required,
      }))
      .sort((a, b) => a.storeName.localeCompare(b.storeName, "es")),
  };
}
