/**
 * The real covers (V99): catalogue artwork from Kitsu, the same as in the list below the shop, painted into
 * one sheet in the visitor's browser. Nothing of it is stored in this repository. A cover that does not come
 * leaves what was there before it: the shop's own drawn one.
 */
import * as THREE from "three";

const via = (url: string) => `/api/public/poster?url=${encodeURIComponent(url)}`;

export function coverSheet(o: {
  urls: (string | null)[];
  cols: number;
  rows: number;
  /** Size of one cover on the sheet, pixels. */
  w: number;
  h: number;
  /** What the sheet looks like until the covers come. */
  under?: CanvasImageSource;
  /** Called now and then, when more covers are on the sheet, and once when all have come. */
  onMore: (done: boolean) => void;
}) {
  const c = document.createElement("canvas");
  c.width = o.cols * o.w;
  c.height = o.rows * o.h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1d2230";
  g.fillRect(0, 0, c.width, c.height);
  if (o.under) g.drawImage(o.under, 0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let stop = false;
  const load = async () => {
    const queue = o.urls.map((u, i) => [u, i] as const).filter(([u]) => u);
    let since = 0;
    const one = async () => {
      for (let q = queue.shift(); q && !stop; q = queue.shift()) {
        try {
          const r = await fetch(via(q[0]!));
          if (!r.ok) continue;
          const im = await createImageBitmap(await r.blob());
          // Fill the cell, cutting a little off whichever way it is too long.
          const k = Math.max(o.w / im.width, o.h / im.height);
          const sw = o.w / k;
          const sh = o.h / k;
          const x = (q[1] % o.cols) * o.w;
          const y = Math.floor(q[1] / o.cols) * o.h;
          g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, x, y, o.w, o.h);
          im.close();
          if (++since >= 16) {
            since = 0;
            if (!stop) {
              tex.needsUpdate = true;
              o.onMore(false);
            }
          }
        } catch {
          // (No network, or a cover that has moved: the drawn one stays.)
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, one));
    if (stop) return;
    tex.needsUpdate = true;
    o.onMore(true);
  };
  return {
    tex,
    load,
    dispose() {
      stop = true;
      tex.dispose();
    },
  };
}
