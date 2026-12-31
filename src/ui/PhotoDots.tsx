// More dots than this do not fit across the photo on a phone; the counter already says where you are.
const MAX_DOTS = 12;

// Where the shown photo is among the others, at the bottom of a photo frame (a `group`). It gives way to the
// thumbnails on hover or focus.
export function PhotoDots({
  count,
  current,
}: {
  count: number;
  current: number;
}) {
  if (count > MAX_DOTS) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="photo-dots"
      className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5 transition-opacity group-has-[:focus-visible]:opacity-0 group-hover:opacity-0"
    >
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={`h-2 rounded-full transition-[width,background-color] ${
            index === current ? "w-5 bg-navy" : "w-2 bg-navy/25"
          }`}
        />
      ))}
    </div>
  );
}
