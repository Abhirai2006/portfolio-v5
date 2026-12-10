import { createFileRoute } from "@tanstack/react-router";
import { CosmosExperience } from "@/components/cosmos/CosmosExperience";
import { Footer } from "@/components/site/Chrome";

/**
 * Preview of the new start of the site (V26–V34) while it is being built: hidden from search and
 * not linked. When the journey reaches the Earth chooser it moves to "/" and the forest to /amazon (V34).
 */
export const Route = createFileRoute("/cosmos")({
  head: () => ({
    meta: [
      { title: "Abhishek's World · preview" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Cosmos,
});

function Cosmos() {
  return (
    <main className="home cosmos-page">
      <CosmosExperience />
      <Footer />
    </main>
  );
}
