// The URL part of a category: lowercase, accents stripped, anything else a single hyphen. It is generated once, when
// the category is created, and kept when it is renamed, so a link or a bookmark keeps working.
export function categorySlug(name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "categoria";
}

// The slug for the nth try: the plain one first, then -2, -3 and so on.
export function slugAttempt(slug: string, attempt: number) {
  return attempt === 0 ? slug : `${slug}-${attempt + 1}`;
}
