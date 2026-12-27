/** One page of the field journal (V108). Sizes are in cqw, so a page looks the same at any size, like print. */
import { Crest } from "@/components/site/Chrome";
import { CONTACT_EMAIL, mailto } from "@/lib/contact";
import { PERSON } from "@/lib/facts";
import { CONTENTS, type JournalPage } from "@/lib/journal";
import { getProject, SIDE_STORIES } from "@/lib/projects";
import { sceneFor } from "@/lib/scenes";
import { STILL, stillSrc } from "@/lib/still";

type Props = { page: JournalPage; n: number; onGo?: (page: number) => void };

export function Page({ page, n, onGo }: Props) {
  return (
    <div className={`jp page-${page.kind}`}>
      <Inside page={page} n={n} onGo={onGo} />
      {!["cover", "back", "picture", "owner"].includes(page.kind) && (
        <span className="jp-n" aria-hidden="true">
          {n}
        </span>
      )}
    </div>
  );
}

function Inside({ page, onGo }: Props) {
  switch (page.kind) {
    case "cover":
      return (
        <div className="jp-cloth">
          <Crest size={300} className="jp-crest" />
          <p className="jp-cover-title">Field journal</p>
          <p className="jp-cover-by">{PERSON.name}</p>
        </div>
      );
    case "back":
      return <div className="jp-cloth" />;
    case "owner":
      return (
        <div className="jp-owner">
          <p>This journal belongs to</p>
          <p className="jp-sign">{PERSON.name}</p>
          <p>
            {PERSON.city}, {PERSON.region}
            <br />
            {PERSON.degree}, {PERSON.years}
          </p>
        </div>
      );
    case "contents":
      return (
        <>
          <h2>Where it goes</h2>
          <ol className="jp-contents">
            {CONTENTS.map((c) => (
              <li key={c.name}>
                <a
                  href={`#page-${c.page}`}
                  onClick={(e) => {
                    if (!onGo) return;
                    e.preventDefault();
                    onGo(c.page);
                  }}
                >
                  <span>{c.name}</span>
                  <i />
                  <b>{c.page}</b>
                </a>
              </li>
            ))}
          </ol>
          <p className="jp-small">
            Drag a page to turn it. The pictures are frames from the 3D worlds on this site.
          </p>
        </>
      );
    case "picture":
      return (
        <img
          src={stillSrc(page.world, 0, "tall")}
          alt={`${STILL[page.world].name}: the opening view`}
          draggable={false}
          loading="lazy"
        />
      );
    case "words": {
      const w = STILL[page.world];
      return (
        <>
          <h2>{w.name}</h2>
          <p className="jp-lede">{w.intro}.</p>
          <ol className="jp-route">
            {w.chapters.map((c) => (
              <li key={c.where}>{c.where}</li>
            ))}
          </ol>
          <p>
            <a href={`/${page.world}`}>Walk it in 3D</a>
          </p>
        </>
      );
    }
    case "sights":
      return (
        <>
          {page.chapters.map((k) => {
            const c = STILL[page.world].chapters[k - 1];
            return (
              <figure key={k}>
                <img
                  src={stillSrc(page.world, k, "wide")}
                  alt=""
                  width={1600}
                  height={900}
                  draggable={false}
                  loading="lazy"
                />
                <figcaption>
                  <b>{c.where}.</b> {c.tag}.
                </figcaption>
              </figure>
            );
          })}
        </>
      );
    case "project": {
      const p = getProject(page.slug)!;
      const scene = sceneFor(p.slug);
      return (
        <>
          {scene && (
            <figure>
              <img
                src={scene.still}
                alt={scene.alt}
                width={1600}
                height={900}
                draggable={false}
                loading="lazy"
              />
            </figure>
          )}
          <h2>{p.title}</h2>
          <p className="jp-lede">{p.hook}</p>
          {p.metrics.length > 0 && (
            <dl className="jp-facts">
              {p.metrics.slice(0, 3).map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>{m.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p>
            <a href={`/projects/${p.slug}`}>Read the case study</a>
          </p>
        </>
      );
    }
    case "more":
      return (
        <>
          <h2>Also made</h2>
          <ul className="jp-more">
            {SIDE_STORIES.map((p) => (
              <li key={p.slug}>
                <a href={`/projects/${p.slug}`}>{p.title}</a>
                <span>{p.tag}</span>
              </li>
            ))}
          </ul>
        </>
      );
    case "contact":
      return (
        <>
          <h2>Write to me</h2>
          <p className="jp-lede">I'm looking for {PERSON.seeking}.</p>
          <ul className="jp-ways">
            <li>
              <a href={mailto("internship")}>{CONTACT_EMAIL}</a>
            </li>
            <li>
              <a href={PERSON.github} target="_blank" rel="me noopener">
                GitHub
              </a>
            </li>
            <li>
              <a href={PERSON.linkedin} target="_blank" rel="me noopener">
                LinkedIn
              </a>
            </li>
            <li>
              <a href="/resume">Résumé</a>
            </li>
          </ul>
        </>
      );
    case "blank":
      return <p className="jp-next">This page is for the next one.</p>;
  }
}
