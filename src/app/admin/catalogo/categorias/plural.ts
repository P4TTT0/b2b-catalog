import { formatWholeNumber } from "@/catalog/price";

export const plural = (n: number, one: string, many: string) =>
  `${formatWholeNumber(n)} ${n === 1 ? one : many}`;
