import { useId } from "react";

// What send_order accepts; it refuses a longer note.
const NOTE_MAX_LENGTH = 500;

// The client's optional note, always in sight in the summary. It grows with the text up to a cap, lower below lg where
// the summary is a bar over the page, and then scrolls with a light scrollbar. The text lives in the cart view, so a refresh after a
// refused send keeps it.
export function NoteField({
  value,
  onChange,
}: {
  value: string;
  onChange: (note: string) => void;
}) {
  const id = useId();

  return (
    <div className="mt-4 flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold text-navy">
        Aclaraciones <span className="font-normal text-muted">(opcional)</span>
      </label>
      <textarea
        id={id}
        maxLength={NOTE_MAX_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Indicaciones para armar tu pedido"
        className="field-sizing-content max-h-28 min-h-24 w-full resize-none overflow-y-auto [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin] lg:max-h-40 rounded-md border-2 border-navy bg-white px-3.5 py-2.5 text-body focus-ring"
      />
    </div>
  );
}
