import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@/lib/site";
import ogCover from "@/assets/og-cover.jpg.asset.json";
import { EverestStory } from "@/components/everest/EverestStory";
import { EverestExperience } from "@/components/everest/EverestExperience";
import { Finale, Footer } from "@/components/site/Chrome";
import { QuickBar } from "@/components/site/QuickBar";

// The fourth world (V85): the same story, told as a journey through the Everest region.
const TITLE = "Mount Everest · Abhishek Rai A, Aspiring ML Engineer · Abhishek's World";
const DESCRIPTION =
  "Abhishek Rai A is an aspiring machine learning engineer in Mysuru (B.E. AI & ML, GPA 9.44) looking for ML internships. His story as a journey through the Everest region, from the forests below to sunrise on the summit: projects, résumé and contact.";

export const Route = createFileRoute("/everest")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/everest` },
      { property: "og:image", content: `${SITE}${ogCover.url}` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE}${ogCover.url}` },
    ],
    links: [{ rel: "canonical", href: `${SITE}/everest` }],
    scripts: [
      // Before first paint: if the WebGL climb will run, hide the static article now (no flash).
      {
        children:
          "try{var c=document.createElement('canvas');if(c.getContext('webgl2')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/tier=static/.test(location.search))document.documentElement.classList.add('forest-on')}catch(e){}",
      },
    ],
  }),
  component: Everest,
});

function Everest() {
  return (
    <main id="story" className="home home-forest home-everest">
      <a className="skip-link" href="#contact">
        Skip to contact
      </a>
      <QuickBar place="world" />
      <EverestStory />
      <EverestExperience />
      <Finale place="Sunrise on the summit" />
      <Footer />
    </main>
  );
}
