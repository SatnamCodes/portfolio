// The homepage's single editable source. The words live in content/home.json (edited through the
// local admin, `npm run admin`); this file only gives them types. The manifesto keeps its informal
// voice; its spelling was corrected at the owner's request (Dec 2026).
import data from "./home.json";

// top: upper right margin · prism: beside the light · plate: beside the Chladni plate · corner: lower left of the first screen · body: beside the manifesto
export type Slot = "top" | "prism" | "plate" | "corner" | "body";
export type ManifestoItem = string | { heading: string };

type Home = {
  heading: string;
  manifesto: ManifestoItem[];
  manifestoIsPlaceholder: boolean;
  annotations: { id: string; near: Slot; text: string }[];
  // Ordered red → violet: the first item sits at the red band, the last at violet.
  interests: string[];
  path: string[];
  prismDescription: string;
  plateDescription: string;
};

export const home = data as Home;
