import { PERSON, QUICK_FACTS } from "./facts";
import { MAIN_ARCS, SIDE_STORIES } from "./projects";

/**
 * /llms.txt: a plain-text briefing for AI answer engines (the llmstxt.org convention).
 * Same facts as the page, in the order someone asking "who is Abhishek Rai A?" needs them.
 */
export function llmsTxt(site: string): string {
  const lines = [
    `# ${PERSON.name}`,
    "",
    `> ${PERSON.role} from ${PERSON.city}, ${PERSON.region}, India, looking for ML internships. ${PERSON.degree}, ${PERSON.university} (${PERSON.years}), average GPA ${PERSON.gpa}/10.`,
    "",
    ...QUICK_FACTS.map((f) => `- ${f}`),
    "",
    "## Pages",
    "",
    `- [Portfolio home](${site}/): "Abhishek's World", a journey from the Big Bang to Earth, where you choose a world, with his contact`,
    `- [The Amazon](${site}/amazon): his story as a walk down through a real rainforest, with every project, his skills and contact`,
    `- [The Sahara](${site}/sahara): the same story as one day's walk across the dunes, from dawn to the Milky Way`,
    `- [The Great Barrier Reef](${site}/reef): the same story as one dive, from the sunny surface down into the dark, and up again to the night the corals spawn`,
    `- [Mount Everest](${site}/everest): the same story as a journey through the Everest region, from the forests below to sunrise on the summit`,
    `- [Résumé](${site}/resume): education, internship, projects and skills`,
    "",
    "## Main projects",
    "",
    ...MAIN_ARCS.map((p) => `- [${p.title}](${site}/projects/${p.slug}): ${p.caseStudy.summary}`),
    "",
    "## More projects",
    "",
    ...SIDE_STORIES.map((p) => `- [${p.title}](${site}/projects/${p.slug}): ${p.hook}`),
    "",
    "## Profiles",
    "",
    `- GitHub: ${PERSON.github}`,
    `- LinkedIn: ${PERSON.linkedin}`,
    "",
  ];
  return lines.join("\n");
}

/** Structured data for the homepage: a ProfilePage whose main entity is Abhishek. */
export function homeJsonLd(site: string, portraitPath: string): Record<string, unknown>[] {
  const person = {
    "@type": "Person",
    "@id": `${site}/#person`,
    name: PERSON.name,
    jobTitle: PERSON.role,
    description: QUICK_FACTS.join(" "),
    url: `${site}/`,
    image: `${site}${portraitPath}`,
    address: {
      "@type": "PostalAddress",
      addressLocality: PERSON.city,
      addressRegion: PERSON.region,
      addressCountry: PERSON.country,
    },
    alumniOf: { "@type": "CollegeOrUniversity", name: PERSON.university },
    knowsLanguage: [...PERSON.languages],
    knowsAbout: [
      "Machine Learning",
      "Python",
      "Scikit-learn",
      "LightGBM",
      "XGBoost",
      "Customer churn prediction",
      "Data Structures and Algorithms",
    ],
    seeks: { "@type": "Demand", name: "Machine learning internship" },
    sameAs: [PERSON.github, PERSON.linkedin, PERSON.instagram],
  };
  return [
    {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: `${site}/`,
      name: `${PERSON.name} · ${PERSON.role}`,
      mainEntity: person,
    },
  ];
}
