import { createFileRoute } from "@tanstack/react-router";
import { Journal } from "@/components/journal/Journal";
import { Footer, PageNav } from "@/components/site/Chrome";
import { SITE } from "@/lib/site";

// The field journal (V108): the four worlds and the projects as a book you turn page by page.
const TITLE = "Field journal | Abhishek Rai A";
const DESCRIPTION =
  "Abhishek Rai A's field journal: four worlds and the projects told in them, in a book you turn page by page.";

export const Route = createFileRoute("/journal")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/journal` },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: `${SITE}/journal` }],
  }),
  component: () => (
    <div className="page jr-page">
      <PageNav />
      <main>
        <h1 className="sr-only">Field journal</h1>
        <Journal />
      </main>
      <Footer />
    </div>
  ),
});
