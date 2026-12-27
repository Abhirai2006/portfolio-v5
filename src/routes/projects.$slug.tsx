import { useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { firstShotUrl, pickShot, type Shot } from "@/lib/shots";
import { getProject, PROJECTS, type ProjectEntry } from "@/lib/projects";
import { sceneFor } from "@/lib/scenes";
import { mailto } from "@/lib/contact";
import { PageNav, Footer } from "@/components/site/Chrome";
import { SITE } from "@/lib/site";
import { TryModel } from "@/components/churn/TryModel";
import { SectionRail, type RailItem } from "@/components/case/SectionRail";

// A case study (V65): it opens on a still from the project's own scene in the worlds, then reads
// like a field journal entry: what the problem was, what had to hold, what was built, the decisions,
// what came of it. Every fact comes from src/lib/projects.ts.

// The headings the paper plane flies between (V105); the churn study starts with its model.
const SECTIONS: RailItem[] = [
  { id: "problem", label: "The problem" },
  { id: "constraints", label: "What had to hold" },
  { id: "built", label: "What I built" },
  { id: "decisions", label: "Decisions" },
  { id: "outcome", label: "What came of it" },
  { id: "stack", label: "Built with" },
];
const WITH_MODEL: RailItem[] = [{ id: "try", label: "Try the model" }, ...SECTIONS];

const KIND_LABEL: Record<ProjectEntry["kind"], string> = {
  ml: "Machine learning",
  product: "Product",
  algo: "Algorithms",
  practice: "Practice",
};

function Screens({ title, shots }: { title: string; shots: Shot[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const urls = shots
    .map((shot) => pickShot(shot, false, failed))
    .filter((u): u is string => u !== null);
  if (urls.length === 0) return null;
  return (
    <div className="shots">
      {urls.map((src, i) => (
        <figure key={src} style={i === 0 ? { gridColumn: "1 / -1" } : undefined}>
          <img
            src={src}
            alt={`${title}, screen ${i + 1}`}
            loading="lazy"
            decoding="async"
            onError={() => setFailed((f) => (f.includes(src) ? f : [...f, src]))}
          />
          <figcaption>
            fig. {i + 1} · {title}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export const Route = createFileRoute("/projects/$slug")({
  loader: ({ params }) => {
    const project = getProject(params.slug);
    if (!project) throw notFound();
    return { project };
  },
  head: ({ params, loaderData }) => {
    const p = loaderData?.project;
    const title = p ? `${p.title}: case study · Abhishek Rai A` : "Case study · Abhishek Rai A";
    const desc = p?.caseStudy.summary ?? "Project case study by Abhishek Rai A.";
    const url = `${SITE}/projects/${params.slug}`;
    const still = p ? sceneFor(p.slug)?.still : undefined;
    const first = still ?? firstShotUrl(p?.images?.[0]);
    const img = first ? `${SITE}${first}` : undefined;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        ...(img
          ? [
              { property: "og:image", content: img },
              { name: "twitter:image", content: img },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: p
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": p.repo ? ["CreativeWork", "SoftwareSourceCode"] : "CreativeWork",
                name: p.title,
                headline: `${p.title}: case study`,
                description: p.caseStudy.summary,
                url,
                ...(p.repo ? { codeRepository: p.repo } : {}),
                ...(p.live ? { sameAs: [p.live] } : {}),
                keywords: p.caseStudy.stack.join(", "),
                author: { "@type": "Person", name: "Abhishek Rai A", url: `${SITE}/` },
              }),
            },
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
                  { "@type": "ListItem", position: 2, name: "The Amazon", item: `${SITE}/amazon` },
                  { "@type": "ListItem", position: 3, name: p.title, item: url },
                ],
              }),
            },
          ]
        : [],
    };
  },
  component: CaseStudyPage,
});

function CaseStudyPage() {
  const { project: p } = Route.useLoaderData() as { project: ProjectEntry };
  const cs = p.caseStudy;
  const scene = sceneFor(p.slug);
  const i = PROJECTS.findIndex((o) => o.slug === p.slug);
  const prev = PROJECTS[i - 1];
  const next = PROJECTS[i + 1];
  return (
    <div className={`page case scene-${scene?.tone ?? "amazon"}`}>
      <PageNav />
      <main>
        <article>
          <header className="case-hero">
            {scene && <img src={scene.still} alt={scene.alt} width={1600} height={900} />}
            <div className="case-hero-text">
              <p className="case-meta">
                {KIND_LABEL[p.kind]} · {p.tag} · {p.year}
              </p>
              <h1 className="page-title">{p.title}</h1>
              <p className="case-hook">{p.hook}</p>
            </div>
          </header>

          <div className="case-body">
            <SectionRail
              items={p.slug === "customer-churn-intelligence-system" ? WITH_MODEL : SECTIONS}
            />
            <div className="case-links" aria-label="Project links">
              {p.slug === "customer-churn-intelligence-system" && (
                <a className="btn-ink primary" href="#try">
                  Try the model
                </a>
              )}
              {p.live && (
                <a className="btn-ink primary" href={p.live} target="_blank" rel="noreferrer">
                  {p.client ? "Live demo ↗" : "Live site ↗"}
                </a>
              )}
              {p.repo && (
                <a className="btn-ink" href={p.repo} target="_blank" rel="noreferrer">
                  Code on GitHub ↗
                </a>
              )}
              {p.pendingRepo &&
                (p.pendingRepo.isPublic ? (
                  <a className="btn-ink" href={p.pendingRepo.url} target="_blank" rel="noreferrer">
                    {p.pendingRepo.label} ↗
                  </a>
                ) : (
                  <span className="btn-ink" aria-disabled="true">
                    {p.pendingRepo.label}: going public soon
                  </span>
                ))}
              {!p.live && !p.repo && (
                <span className="btn-ink" aria-disabled="true">
                  Private project: no public link
                </span>
              )}
              {p.client && <span className="badge">Paid client project · {p.client.name}</span>}
            </div>

            {p.metrics.length > 0 && (
              <dl className="case-facts">
                {p.metrics.map((m) => (
                  <div key={m.label}>
                    <dt>{m.label}</dt>
                    <dd>{m.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <p className="case-summary">{cs.summary}</p>
            {scene && scene.seen.length > 0 && (
              <p className="case-seen">
                In the worlds:{" "}
                {scene.seen.map((s, k) => (
                  <span key={s.href}>
                    {k > 0 && " · "}
                    <a href={s.href}>{s.world}</a>, {s.chapter}
                  </span>
                ))}
              </p>
            )}

            {p.slug === "customer-churn-intelligence-system" && <TryModel />}

            <Screens title={p.title} shots={p.images ?? []} />

            <div className="prose">
              <h2 id="problem">The problem</h2>
              <p>{cs.problem}</p>
              <h2 id="constraints">What had to hold</h2>
              <ul>
                {cs.constraints.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <h2 id="built">What I built</h2>
              <ul>
                {cs.built.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              {p.snippet && (
                <figure style={{ margin: "32px 0" }}>
                  <pre className="code-block">{p.snippet.lines.join("\n")}</pre>
                  <figcaption className="case-seen" style={{ marginTop: 10 }}>
                    {p.snippet.title}
                  </figcaption>
                </figure>
              )}
              <h2 id="decisions">Decisions</h2>
              <ul className="case-decisions">
                {cs.tradeoffs.map((t) => (
                  <li key={t.choice}>
                    <b>{t.choice}</b>
                    <span>{t.why}</span>
                  </li>
                ))}
              </ul>
              <h2 id="outcome">What came of it</h2>
              <ul>
                {cs.outcome.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <h2 id="stack">Built with</h2>
              <ul className="chips">
                {cs.stack.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>

            {p.prequel && (
              <aside className="case-aside">
                <h2>Where it came from: {p.prequel.title}</h2>
                <p>{p.prequel.story}</p>
                <a href={p.prequel.repo} target="_blank" rel="noreferrer">
                  {p.prequel.title} on GitHub ↗
                </a>
              </aside>
            )}

            <div className="case-close">
              <p>Want the long version? I'm happy to walk you through the decisions.</p>
              <a className="btn-ink primary" href={mailto("internship")}>
                Email Abhishek
              </a>
            </div>

            <nav aria-label="More case studies" className="pager">
              {prev ? (
                <Link to="/projects/$slug" params={{ slug: prev.slug }}>
                  {sceneFor(prev.slug) && (
                    <img src={sceneFor(prev.slug)!.still} alt="" loading="lazy" decoding="async" />
                  )}
                  <small>← Previous</small>
                  <span>{prev.title}</span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link to="/projects/$slug" params={{ slug: next.slug }}>
                  {sceneFor(next.slug) && (
                    <img src={sceneFor(next.slug)!.still} alt="" loading="lazy" decoding="async" />
                  )}
                  <small>Next →</small>
                  <span>{next.title}</span>
                </Link>
              )}
            </nav>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
