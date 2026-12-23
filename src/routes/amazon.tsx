import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@/lib/site";
import ogCover from "@/assets/og-cover.jpg.asset.json";
import { ForestStory } from "@/components/forest/ForestStory";
import { ForestExperience } from "@/components/forest/ForestExperience";
import { Finale, Footer } from "@/components/site/Chrome";
import { QuickBar } from "@/components/site/QuickBar";

// The first world: the Amazon rainforest, where the cosmos lands (V34). His story, projects and contact.
const TITLE = "The Amazon · Abhishek Rai A, Aspiring ML Engineer · Abhishek's World";
const DESCRIPTION =
  "Abhishek Rai A is an aspiring machine learning engineer in Mysuru (B.E. AI & ML, GPA 9.44) looking for ML internships. His story as a walk down through a real rainforest: projects, résumé and contact.";

export const Route = createFileRoute("/amazon")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/amazon` },
      { property: "og:image", content: `${SITE}${ogCover.url}` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE}${ogCover.url}` },
    ],
    links: [{ rel: "canonical", href: `${SITE}/amazon` }],
    scripts: [
      // Before first paint: if the WebGL forest will run, hide the static article now (no flash before hydration).
      {
        children:
          "try{var c=document.createElement('canvas');if(c.getContext('webgl2')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/tier=static/.test(location.search))document.documentElement.classList.add('forest-on')}catch(e){}",
      },
    ],
  }),
  component: Amazon,
});

function Amazon() {
  return (
    <main id="story" className="home home-forest">
      <a className="skip-link" href="#contact">
        Skip to contact
      </a>
      <QuickBar place="world" />
      <ForestStory />
      <ForestExperience />
      <Finale />
      <Footer />
    </main>
  );
}
