import { Strip } from "./Strip";

/** The owner's photo of the whole strip, or a drawing with no words when there is none. */
export function StripPhoto({ src, brand }: { src: string | null; brand: string }) {
  if (!src) return <Strip blank />;
  return (
    // Private and already tiny, so it must not pass through the image optimiser.
    // eslint-disable-next-line @next/next/no-img-element
    <img className="own" src={src} alt={`Your photo of ${brand}`} />
  );
}
