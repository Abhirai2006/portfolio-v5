import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@/lib/site";
import ogCover from "@/assets/og-cover.jpg.asset.json";
import { ReefStory } from "@/components/reef/ReefStory";
import { ReefExperience } from "@/components/reef/ReefExperience";
import { Finale, Footer } from "@/components/site/Chrome";
import { QuickBar } from "@/components/site/QuickBar";

// The third world (V83): the same story, told in one dive on the Great Barrier Reef.
const TITLE = "The Great Barrier Reef · Abhishek Rai A, Aspiring ML Engineer · Abhishek's World";
const DESCRIPTION =
  "Abhishek Rai A is an aspiring machine learning engineer in Mysuru (B.E. AI & ML, GPA 9.44) looking for ML internships. His story as one dive on the Great Barrier Reef, from the sunny surface to the night the corals spawn: projects, résumé and contact.";

export const Route = createFileRoute("/reef")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/reef` },
      { property: "og:image", content: `${SITE}${ogCover.url}` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: `${SITE}${ogCover.url}` },
    ],
    links: [{ rel: "canonical", href: `${SITE}/reef` }],
    scripts: [
      // Before first paint: if the WebGL dive will run, hide the static article now (no flash).
      {
        children:
          "try{var c=document.createElement('canvas');if(c.getContext('webgl2')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/tier=static/.test(location.search))document.documentElement.classList.add('forest-on')}catch(e){}",
      },
    ],
  }),
  component: Reef,
});

function Reef() {
  return (
    <main id="story" className="home home-forest home-reef">
      <a className="skip-link" href="#contact">
        Skip to contact
      </a>
      <QuickBar place="world" />
      <ReefStory />
      <ReefExperience />
      <Finale place="The night the corals spawn" />
      <Footer />
    </main>
  );
}
