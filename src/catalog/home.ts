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
