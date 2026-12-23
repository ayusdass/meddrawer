/** The owner's photo of the whole strip, tube or bottle. */
export function StripPhoto({ src, brand }: { src: string | null; brand: string }) {
  if (!src) return <span className="nophoto">No photo yet</span>;
  return (
    // Private and already tiny, so it must not pass through the image optimiser.
    // eslint-disable-next-line @next/next/no-img-element
    <img className="own" src={src} alt={`Your photo of ${brand}`} />
  );
}
