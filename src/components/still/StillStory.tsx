/**
 * A world as plain, server-rendered HTML with photographs of itself (V102). Crawlers, screen readers and
 * devices without WebGL read this. When the 3D runs it is visually hidden, not removed, and its pictures are
 * never fetched (still.css). Every fact comes from src/lib/facts.ts or src/lib/projects.ts.
 */
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PERSON, QUICK_FACTS } from "@/lib/facts";
import { getProject } from "@/lib/projects";
import { STILL, stillSrc, type StillWorld } from "@/lib/still";
import { LightNote } from "./LightNote";
import "./still.css";

const metric = (slug: string, like: RegExp) => {
  const m = getProject(slug)?.metrics.find((x) => like.test(x.label));
  return (
    <>
      <b>{m?.value}</b> {m?.label}
    </>
  );
};
const AUC = QUICK_FACTS.join(" ").match(/([\d.]+) ROC-AUC on held-out data/)?.[1];
const RECALL = getProject("customer-churn-intelligence-system")?.metrics.find((m) =>
  /recall/i.test(m.label),
)?.value;

/** What is said about each project: the 3D version's words. */
function Words({ slug }: { slug: string }): ReactNode {
  const p = getProject(slug);
  switch (slug) {
    case "customer-churn-intelligence-system":
      return (
        <>
          <p>
            <b>Bluemind Solutions.</b> His AI &amp; ML internship capstone: the {p?.title}. It finds
            the customers who are about to leave, and why.
          </p>
          <p>
            <b>{AUC}</b> ROC-AUC on held-out data. <b>{RECALL}</b> of churners caught.
          </p>
        </>
      );
    case "ittige":
      return (
        <>
          <p>
            <b>{p?.title}</b> is Kannada for brick. {p?.hook}
          </p>
          <p>{metric(slug, /stages/i)}, all drawn in code.</p>
        </>
      );
    default: {
      const say: Record<string, ReactNode> = {
        "muse-students-voice": (
          <>
            {metric(slug, /verified/i)}. {metric(slug, /exposed/i)}.
          </>
        ),
        "ro-bio": (
          <>
            Its arm reaches on a <b>{p?.metrics.find((m) => /reach/i.test(m.label))?.value}</b>{" "}
            curve, a smooth start and a smooth stop. {metric(slug, /tests/i)}.
          </>
        ),
        "earth-and-ethos": <>{metric(slug, /model files/i)}.</>,
        arthra: <>{metric(slug, /tests/i)}.</>,
        wonderland: <>{metric(slug, /photos/i)}, and one candle.</>,
      };
      return (
        <>
          <p>
            <b>{p?.title}.</b> {p?.hook}
          </p>
          <p>{say[slug]}</p>
        </>
      );
    }
  }
}

function Picture({ world, n, alt }: { world: StillWorld; n: number; alt: string }) {
  return (
    <picture>
      <source media="(max-aspect-ratio: 4/5)" srcSet={stillSrc(world, n, "tall")} />
      <img
        src={stillSrc(world, n, "wide")}
        alt={alt}
        width={1600}
        height={900}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}

export function StillStory({ world }: { world: StillWorld }) {
  const s = STILL[world];
  const id = (n: number) => `still-${world}-${n}`;
  return (
    <article className="forest-static still" data-world={world} aria-labelledby={id(0)}>
      <header className="still-shot still-open">
        <Picture world={world} n={0} alt="" />
        <div className="still-words">
          <h1 id={id(0)} className="fs-title">
            <span className="script-a">Abhishek's</span> <span className="script-b">World</span>
          </h1>
          <p className="fs-sub">
            {PERSON.name} · aspiring machine learning engineer · {PERSON.city} · looking for{" "}
            {PERSON.seeking}
          </p>
          <p className="still-intro">{s.intro}.</p>
          <LightNote />
        </div>
      </header>
      {s.chapters.map((c, i) => (
        <section key={c.title} className="still-shot" aria-labelledby={id(i + 1)}>
          <Picture world={world} n={i + 1} alt={c.tag} />
          <div className="still-words">
            <p className="ch-kicker">
              {String(i + 1).padStart(2, "0")} · {c.where}
            </p>
            <h2 id={id(i + 1)}>{c.title}</h2>
            {i === 0 && (
              <>
                <p>
                  On the coast of <b>Mangaluru</b>, a boy grew up around keyboards. His father was a
                  typist. Keys were normal from a young age.
                </p>
                <p>
                  He loved <b>maths</b>, so he followed it. The road led to <b>{PERSON.city}</b>.
                </p>
              </>
            )}
            {i === 1 && (
              <>
                <p>
                  <b>10 PM.</b> The city sleeps. He doesn't. He likes music, but not while he works.
                </p>
                <p>
                  {PERSON.degree}, {PERSON.university} ({PERSON.years}). GPA <b>{PERSON.gpa}</b>.
                </p>
              </>
            )}
            {c.slug && (
              <>
                <Words slug={c.slug} />
                <Link className="ch-link" to="/projects/$slug" params={{ slug: c.slug }}>
                  Read the case study →
                </Link>
              </>
            )}
            <p className="still-tag" aria-hidden="true">
              {c.tag}
            </p>
          </div>
        </section>
      ))}
      <section className="still-shot still-end" aria-label={s.end}>
        <Picture world={world} n={10} alt={s.end} />
        <div className="still-words">
          <Link className="ch-link" to="/resume">
            Résumé and every other project →
          </Link>
          <p className="still-tag" aria-hidden="true">
            {s.end}
          </p>
        </div>
      </section>
    </article>
  );
}
