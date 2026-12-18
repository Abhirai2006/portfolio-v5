import { createFileRoute } from "@tanstack/react-router";
import { Crest, PageNav, Footer } from "@/components/site/Chrome";
import { CREDIT_GROUPS, LICENCE_URL, MADE_IN_CODE } from "@/lib/credits";
import { PERSON } from "@/lib/facts";
import { SITE } from "@/lib/site";

// Every model, song, recording and texture made by someone else (V64), linked from every footer.
const TITLE = "Credits | Abhishek Rai A";
const DESCRIPTION =
  "The artists whose free 3D models, music and recordings appear in Abhishek's World, with links and licences.";

export const Route = createFileRoute("/credits")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/credits` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/credits` }],
  }),
  component: CreditsPage,
});

function CreditsPage() {
  return (
    <div className="page">
      <PageNav />
      <main className="page-wrap credits">
        <Crest size={200} className="credits-crest" />
        <p className="page-kicker">Abhishek's World</p>
        <h1 className="page-title">Credits</h1>
        <p className="page-lede">
          The worlds on this site are built with free work by other artists: 3D models and scans,
          music and field recordings. Thank you. Each is listed below with a link to where it came
          from and its licence.
        </p>
        <p className="credits-honesty">
          The ML and algorithm work is {PERSON.name.split(" ")[0]}'s. The web layer of this site was
          built with AI as a copilot, and he says so.
        </p>

        {CREDIT_GROUPS.map((g) => (
          <section key={g.title} className="credits-group" aria-labelledby={`cg-${g.title}`}>
            <h2 id={`cg-${g.title}`}>{g.title}</h2>
            {g.intro && <p className="credits-intro">{g.intro}</p>}
            <ul className="credits-list">
              {g.items.map((c) => (
                <li key={c.url + c.what}>
                  <span className="credits-what">{c.what}</span>
                  <span className="credits-by">
                    by{" "}
                    <a href={c.url} rel="noopener" target="_blank">
                      {c.by}
                    </a>
                  </span>
                  <a
                    className="credits-licence"
                    href={LICENCE_URL[c.licence]}
                    rel="noopener license"
                    target="_blank"
                  >
                    {c.licence}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="credits-group" aria-labelledby="cg-code">
          <h2 id="cg-code">Made in code for this site</h2>
          <ul className="credits-made">
            {MADE_IN_CODE.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
