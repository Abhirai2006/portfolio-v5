import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@/lib/site";
import ogCover from "@/assets/og-cover.jpg.asset.json";
import { TrenchStory } from "@/components/trench/TrenchStory";
import { TrenchExperience } from "@/components/trench/TrenchExperience";
import { Finale, Footer } from "@/components/site/Chrome";
import { QuickBar } from "@/components/site/QuickBar";

// The third world (V98): the same story, told in one dive into the Mariana Trench.
const TITLE = "The Mariana Trench · Abhishek Rai A, Aspiring ML Engineer · Abhishek's World";
const DESCRIPTION =
  "Abhishek Rai A is an aspiring machine learning engineer in Mysuru (B.E. AI & ML, GPA 9.44) looking for ML internships. His story as one dive into the Mariana Trench, from the surface of the Pacific to the deepest place in the sea: projects, résumé and contact.";

export const Route = createFileRoute("/mariana")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/mariana` },
      { property: "og:image", content: `${SITE}${ogCover.url}` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE}${ogCover.url}` },
    ],
    links: [{ rel: "canonical", href: `${SITE}/mariana` }],
    scripts: [
      // Before first paint: if the WebGL dive will run, hide the static article now (no flash).
      {
        children:
          "try{var c=document.createElement('canvas');if(c.getContext('webgl2')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/tier=static/.test(location.search))document.documentElement.classList.add('forest-on')}catch(e){}",
      },
    ],
  }),
  component: Mariana,
});

function Mariana() {
  return (
    <main id="story" className="home home-forest home-trench">
      <a className="skip-link" href="#contact">
        Skip to contact
      </a>
      <QuickBar place="world" />
      <TrenchStory />
      <TrenchExperience />
      <Finale place="The deepest place in the sea" />
      <Footer />
    </main>
  );
}
