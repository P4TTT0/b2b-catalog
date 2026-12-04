import { io } from "next/cache";
import { argentinaToday } from "./argentinaToday";
import type { Product } from "./product";
import {
  imageUrl,
  productCardColumns,
  toProduct,
  type ProductCardRow,
} from "./products";
import { getCatalogClient } from "./supabase";

const railSize = 12;

// Server only; RLS leaves product_prices empty unless the viewer is an approved client. Same io() and
// failure policy as getCategories: a failure returns an empty rail instead of taking the home down.
export async function getNews(): Promise<Product[]> {
  await io();
  try {
    const today = argentinaToday();
    const { data, error } = await (
      await getCatalogClient()
    )
      .from("products")
      .select(productCardColumns)
      .eq("is_active", true)
      .gte("new_until", today)
      .order("new_until", { ascending: false })
      .order("shown_name")
      .order("code")
      .limit(railSize)
      .overrideTypes<ProductCardRow[], { merge: false }>();
    if (error) throw error;
    return data.map((row) => toProduct(row, today, imageUrl));
  } catch (error) {
    console.error("Could not load news", error);
    return [];
  }
}

export async function getOffers(): Promise<Product[]> {
  await io();
  try {
    const today = argentinaToday();
    const { data, error } = await (
      await getCatalogClient()
    )
      .from("products")
      .select(productCardColumns)
      .eq("is_active", true)
      .not("discount_percent", "is", null)
      // The code breaks ties so the rail is deterministic.
      .order("discount_percent", { ascending: false })
      .order("code")
      .limit(railSize)
      .overrideTypes<ProductCardRow[], { merge: false }>();
    if (error) throw error;
    return data.map((row) => toProduct(row, today, imageUrl));
  } catch (error) {
    console.error("Could not load offers", error);
    return [];
  }
}

// The rail the home adds when news or offers are missing, without either: products with a photo first, so the cards are not blank,
// then the rest to fill the rail.
export async function getCatalogSample(): Promise<Product[]> {
  await io();
  try {
    const today = argentinaToday();
    const client = await getCatalogClient();
    const sample = (withPhoto: boolean, limit: number) => {
      const query = client
        .from("products")
        .select(productCardColumns)
        .eq("is_active", true)
        // Not the news or the offers: their own rails already show them.
        .is("discount_percent", null)
        .or(`new_until.is.null,new_until.lt.${today}`);
      return (
        withPhoto
          ? query.not("product_images", "is", null)
          : query.is("product_images", null)
      )
        .order("shown_name")
        .order("code")
        .limit(limit)
        .overrideTypes<ProductCardRow[], { merge: false }>();
    };
    const withPhoto = await sample(true, railSize);
    if (withPhoto.error) throw withPhoto.error;
    let rows = withPhoto.data;
    if (rows.length < railSize) {
      const rest = await sample(false, railSize - rows.length);
      if (rest.error) throw rest.error;
      rows = [...rows, ...rest.data];
    }
    return rows.map((row) => toProduct(row, today, imageUrl));
  } catch (error) {
    console.error("Could not load the catalog sample", error);
    return [];
  }
}
