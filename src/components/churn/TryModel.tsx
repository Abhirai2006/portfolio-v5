/** "Try the model" on the churn case study: the words are server-rendered, the model loads as it nears. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { SWARM_COUNTS } from "@/lib/churn/swarm";

const ChurnLab = lazy(() => import("./ChurnLab"));

export function TryModel() {
  const box = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(
      (e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        setNear(true);
        seen.disconnect();
      },
      { rootMargin: "600px" },
    );
    if (box.current) seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  // On a phone the score stays under the page's own header, whose height depends on the screen.
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>(".page-nav");
    if (!nav) return;
    const size = new ResizeObserver(() =>
      box.current?.style.setProperty("--nav-h", `${nav.offsetHeight}px`),
    );
    size.observe(nav);
    return () => size.disconnect();
  }, []);
  return (
    <section id="try" ref={box} className="try" aria-labelledby="try-h">
      <h2 id="try-h">Try the model</h2>
      <p>
        This is the capstone&apos;s own LightGBM model, running in your browser. Nothing you do here
        is sent anywhere.
      </p>
      <noscript>
        <p>
          The model needs JavaScript to run. On the {SWARM_COUNTS.all.toLocaleString("en-US")} test
          customers it caught {SWARM_COUNTS.caught} of the {SWARM_COUNTS.left} who left, and raised{" "}
          {SWARM_COUNTS.falseAlarms} false alarms.
        </p>
      </noscript>
      <div className="try-room">
        {near && (
          <Suspense fallback={<p className="lab-quiet">Loading the model…</p>}>
            <ChurnLab />
          </Suspense>
        )}
      </div>
      <p className="lab-quiet">
        The customers come from IBM&apos;s public Telco sample data. The reasons show what the model
        leaned on. They don&apos;t prove that changing a contract would make someone stay.
      </p>
    </section>
  );
}
