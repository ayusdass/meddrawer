export const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs `update` now, and once per frame while the page scrolls or resizes. Returns the clean-up. */
export function onScrollFrame(update: () => void): () => void {
  let frame = 0;
  const request = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };
  update();
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener("scroll", request);
    removeEventListener("resize", request);
  };
}
