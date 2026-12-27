/** This world as pictures and plain HTML: see StillStory (V102). */
import { StillStory } from "@/components/still/StillStory";

/** The projects that get a forest layer and a creature (DECISIONS V7), in descent order (draft). */
export const LAYER_PROJECTS = [
  "customer-churn-intelligence-system",
  "muse-students-voice",
  "ro-bio",
  "earth-and-ethos",
  "arthra",
  "ittige",
  "wonderland",
] as const;

export const ForestStory = () => <StillStory world="amazon" />;
