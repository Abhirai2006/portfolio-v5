/** The four worlds as pictures, under the home page's title, where the 3D opening does not run (V102). */
import { WORLDS } from "@/cosmos/worlds";
import { stillSrc, type StillWorld } from "@/lib/still";
import { LightNote } from "./LightNote";
import "./still.css";

/** The frame that shows each world best. */
const FACE: Record<StillWorld, number> = { amazon: 9, sahara: 8, mariana: 7, everest: 10 };

export function StillWorlds() {
  return (
    <section className="still-worlds" aria-label="The four worlds in pictures">
      <LightNote />
      <ul>
        {WORLDS.map((w) => (
          <li key={w.id}>
            <a href={w.href ?? undefined}>
              <img
                src={stillSrc(w.id as StillWorld, FACE[w.id as StillWorld], "wide")}
                alt=""
                width={1600}
                height={900}
                loading="lazy"
                decoding="async"
              />
              <span>{w.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
