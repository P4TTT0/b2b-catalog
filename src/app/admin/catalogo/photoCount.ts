// The database holds the same limit, in the check on product_images.position.
export const MAX_PHOTOS = 30;

export const PHOTOS_FULL = `Este producto ya tiene ${MAX_PHOTOS} fotos. Borrá una para agregar otra.`;

export const photoCount = (count: number) =>
  count === 1 ? "1 foto" : `${count} fotos`;
