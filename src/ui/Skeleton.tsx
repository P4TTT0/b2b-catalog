// Loading placeholders, sized like the content they stand for so nothing shifts when it arrives. The shapes are empty
// boxes (no lists, rules or text), so screen readers skip them and hear only the LoadingStatus line.
export const boneClasses = "rounded-md bg-dimmed motion-safe:animate-pulse";

export function Bone({ className = "" }: { className?: string }) {
  return <div className={`${boneClasses} ${className}`} />;
}

// One line of text: as tall as the line box of the text style in className (font size, leading), with a slimmer bar
// inside, so a block of these lines up with the real text. The width goes in className too.
export function TextBone({ className = "" }: { className?: string }) {
  return (
    <div className={`flex h-[1lh] items-center ${className}`}>
      <div className={`${boneClasses} h-[0.7em] w-full`} />
    </div>
  );
}

// Absolutely positioned (sr-only), so it takes no room in the flex or grid it sits in.
export function LoadingStatus({ label }: { label: string }) {
  return (
    <p role="status" className="sr-only">
      {label}
    </p>
  );
}
