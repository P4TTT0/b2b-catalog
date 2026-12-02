import { gunzipSync } from "node:zlib";

import { createAdminClient } from "@/auth/adminClient";
import { hasBearer } from "@/ventas32/bearer";
import {
  ARTICLE_FILE,
  readArticles,
  RUBRO_FILE,
  SUBRUBRO_FILE,
} from "@/ventas32/articles";
import { UploadError } from "@/ventas32/dbf";
import { noStoreJson } from "@/ventas32/json";
import { PRICE_FILE, readPriceList } from "@/ventas32/priceList";

// Caps the decompressed size of a file, so a small gzip bomb cannot exhaust the memory. The upload itself is capped
// by Vercel at 4.5 MB.
const MAX_FILE_BYTES = 20 * 1024 * 1024;

// SQLSTATE of the guard in apply_ventas32_sync against a file that would unlist most of the catalog.
const REFUSED_BY_GUARD = "V3201";

// The agent in the distributor's PC uploads the Ventas 32 files here, one gzip-compressed multipart field per file,
// named after the file (FRGVLP00). All four are required: the products and the prices are applied together, so a price
// never arrives before its product. Fields this version does not know are ignored. Whatever goes wrong after the token
// check is recorded as a failed sync, so the admin panel never shows a stale "all good".
export async function POST(request: Request) {
  const token = process.env.VENTAS32_SYNC_TOKEN;
  if (!token) return noStoreJson({ error: "Sync is not configured" }, 503);
  if (!hasBearer(request, token)) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const form = await readForm(request);
    const articleFile = await readUploadedFile(form, ARTICLE_FILE);
    const rubroFile = await readUploadedFile(form, RUBRO_FILE);
    const subrubroFile = await readUploadedFile(form, SUBRUBRO_FILE);
    const priceFile = await readUploadedFile(form, PRICE_FILE);
    const articles = readArticles(articleFile, rubroFile, subrubroFile);
    const list = readPriceList(priceFile);
    const { data, error } = await createAdminClient().rpc(
      "apply_ventas32_sync",
      {
        p_products: articles.products,
        p_prices: list.prices,
        p_product_duplicates: articles.duplicates,
        p_product_invalid_rows: articles.invalid,
        p_duplicates: list.duplicates,
        p_invalid_rows: list.invalid,
      },
    );
    if (error?.code === REFUSED_BY_GUARD) {
      // The database refused to unlist too many products: its message says how many, and it holds no data.
      await recordFailure(error.message);
      return noStoreJson({ error: error.message }, 422);
    }
    if (error) {
      console.error("Ventas 32 sync not applied", error.code);
      await recordFailure("The database refused the sync");
      return noStoreJson({ error: "The database refused the sync" }, 500);
    }
    return noStoreJson(data, 200);
  } catch (error) {
    if (error instanceof UploadError) {
      await recordFailure(error.message);
      return noStoreJson({ error: error.message }, 422);
    }
    console.error(
      "Ventas 32 sync failed",
      error instanceof Error ? error.name : "unknown",
    );
    await recordFailure("Unexpected error");
    return noStoreJson({ error: "Unexpected error" }, 500);
  }
}

// Never throws: a failing record must not hide the answer to the agent.
async function recordFailure(reason: string) {
  try {
    const { error } = await createAdminClient().rpc("record_ventas32_failure", {
      p_error: reason,
    });
    if (error) console.error("Ventas 32 failure not recorded", error.code);
  } catch {
    console.error("Ventas 32 failure not recorded");
  }
}

async function readForm(request: Request) {
  try {
    return await request.formData();
  } catch {
    throw new UploadError("The upload is not a valid form");
  }
}

async function readUploadedFile(form: FormData, name: string) {
  const part = form.get(name);
  if (typeof part === "string" || part === null) {
    throw new UploadError(`Missing file ${name}`);
  }
  try {
    return gunzipSync(await part.arrayBuffer(), {
      maxOutputLength: MAX_FILE_BYTES,
    });
  } catch {
    throw new UploadError(`File ${name} is not valid gzip or is too large`);
  }
}
