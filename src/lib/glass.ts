/** The light in the glass buttons follows the pointer (V103): one listener for the whole site. */
const GLASS =
  ".qb, .worlds-btn, .btn-ink, .ch-link, .brief-main, .brief-x, .filters button, .shop-skip, .shop-sound, .cz-sound-pill, .cz-sound-toggle, .forest-sound";

export function glassLight() {
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(GLASS);
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--gx", `${(e.clientX - r.left).toFixed(0)}px`);
    el.style.setProperty("--gy", `${(e.clientY - r.top).toFixed(0)}px`);
  };
  document.addEventListener("pointermove", move, { passive: true });
  return () => document.removeEventListener("pointermove", move);
}
