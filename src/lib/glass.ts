/**
 * The light in the glass buttons follows the pointer (V103), and the nearest edge of a button brightens as
 * the pointer comes close (V106): one listener for the whole site.
 */
const GLASS =
  ".qb, .worlds-btn, .btn-ink, .ch-link, .brief-main, .brief-x, .filters button, .shop-skip, .shop-sound, .cz-sound-pill, .cz-sound-toggle, .forest-sound";
/** How far away, in pixels, a button starts to notice the pointer. */
const REACH = 72;

export function glassLight() {
  let x = 0;
  let y = 0;
  let raf = 0;
  let lit = new Set<HTMLElement>();
  const light = () => {
    raf = 0;
    const next = new Set<HTMLElement>();
    for (const el of document.querySelectorAll<HTMLElement>(GLASS)) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const away = Math.hypot(
        Math.max(r.left - x, 0, x - r.right),
        Math.max(r.top - y, 0, y - r.bottom),
      );
      if (away > REACH) continue;
      next.add(el);
      el.style.setProperty("--gx", `${(x - r.left).toFixed(0)}px`);
      el.style.setProperty("--gy", `${(y - r.top).toFixed(0)}px`);
      el.style.setProperty("--near", (1 - away / REACH).toFixed(2));
    }
    for (const el of lit) if (!next.has(el)) el.style.setProperty("--near", "0");
    lit = next;
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    x = e.clientX;
    y = e.clientY;
    if (!raf) raf = requestAnimationFrame(light);
  };
  const leave = () => {
    x = y = -1e4;
    if (!raf) raf = requestAnimationFrame(light);
  };
  document.addEventListener("pointermove", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(raf);
    document.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", leave);
  };
}
