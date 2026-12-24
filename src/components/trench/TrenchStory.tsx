/**
 * The dive as plain, server-rendered HTML: crawlers, screen readers and visitors without WebGL
 * read this. When the WebGL dive runs it is visually hidden, not removed (forest.css, `forest-on`).
 * Every fact comes from src/lib/facts.ts or src/lib/projects.ts.
 */
import { Link } from "@tanstack/react-router";
import { PERSON } from "@/lib/facts";
import { getProject } from "@/lib/projects";
import { LAYER_PROJECTS } from "@/components/forest/ForestStory";

export function TrenchStory() {
  const projects = LAYER_PROJECTS.map((s) => getProject(s)).filter((p) => p != null);
  return (
    <article className="forest-static" aria-labelledby="trench-title">
      <header className="fs-hero">
        <p className="fs-kicker">
          One dive into the Mariana Trench, from the surface of the open Pacific to the bottom of
          the Challenger Deep, 10,935 metres down
        </p>
        <h1 id="trench-title" className="fs-title">
          <span className="script-a">Abhishek's</span> <span className="script-b">World</span>
        </h1>
        <p className="fs-sub">
          {PERSON.name} · aspiring machine learning engineer · {PERSON.city} · looking for{" "}
          {PERSON.seeking}
        </p>
      </header>

      <section className="fs-chapter" aria-labelledby="ts-origin">
        <h2 id="ts-origin">Where it starts</h2>
        <p>
          On the coast of Mangaluru, a boy grew up around keyboards. His father was a typist. Keys
          were normal from a young age.
        </p>
        <p>He loved maths, so he followed it. The road led to {PERSON.city}.</p>
      </section>

      <section className="fs-chapter" aria-labelledby="ts-night">
        <h2 id="ts-night">The night shift</h2>
        <p>10 PM. The city sleeps. He doesn't. He likes music, but not while he works.</p>
        <p>
          {PERSON.degree}, {PERSON.university} ({PERSON.years}). GPA {PERSON.gpa}.
        </p>
      </section>

      <section className="fs-chapter" aria-labelledby="ts-work">
        <h2 id="ts-work">What he has built</h2>
        <ul className="fs-projects">
          {projects.map((p) => (
            <li key={p.slug}>
              <h3>
                <Link to="/projects/$slug" params={{ slug: p.slug }}>
                  {p.title}
                </Link>
              </h3>
              <p>{p.caseStudy.summary}</p>
            </li>
          ))}
        </ul>
        <p>
          <Link to="/resume">Résumé and every other project</Link>
        </p>
      </section>
    </article>
  );
}
