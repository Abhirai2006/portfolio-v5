import { QuickBar } from "@/components/site/QuickBar";
import { createFileRoute } from "@tanstack/react-router";
import { homeJsonLd } from "@/lib/seo";
import { SITE } from "@/lib/site";
import portrait from "@/assets/abhishek-portrait.jpg.asset.json";
import ogCover from "@/assets/og-cover.jpg.asset.json";
import { CosmosExperience } from "@/components/cosmos/CosmosExperience";
import { StillWorlds } from "@/components/still/StillWorlds";
import { SlimFooter } from "@/components/site/Chrome";

// The opening (V34): from the Big Bang to Earth, where you choose a world. The forest is at /amazon.
const TITLE = "Abhishek Rai A · Aspiring ML Engineer, Mysuru · Abhishek's World";
const DESCRIPTION =
  "Abhishek Rai A is an aspiring machine learning engineer in Mysuru (B.E. AI & ML, GPA 9.44) looking for ML internships. His portfolio starts at the Big Bang and lands in a real rainforest: projects, résumé and contact.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "profile" },
      { property: "og:url", content: `${SITE}/` },
      { property: "og:image", content: `${SITE}${ogCover.url}` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE}${ogCover.url}` },
    ],
    links: [{ rel: "canonical", href: `${SITE}/` }],
    scripts: [
      // Before first paint: if the WebGL cosmos will run, show its loader now (V55). Without it (no
      // script, no WebGL, reduced motion) the title stays on its still night sky.
      {
        children:
          "try{var c=document.createElement('canvas');if(c.getContext('webgl2')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/tier=static/.test(location.search))document.documentElement.classList.add('cosmos-on')}catch(e){}",
      },
      ...homeJsonLd(SITE, portrait.url).map((block) => ({
        type: "application/ld+json",
        children: JSON.stringify(block),
      })),
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="home cosmos-page">
      <a className="skip-link" href="#worlds">
        Skip to the worlds
      </a>
      <QuickBar place="home" />
      <CosmosExperience />
      <StillWorlds />
      <SlimFooter />
    </main>
  );
}
