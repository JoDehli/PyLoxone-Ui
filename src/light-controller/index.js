import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneLightController } from "./card.js";
import { CARD, OLD_CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "light", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
];
const LABELS = { entity: "editorLightEntity", name: "editorName" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS);

registerCard({
  type: CARD,
  alias: OLD_CARD,
  card: LoxoneLightController,
  name: "Loxone Light Controller",
  description: "Light controller V2 of PyLoxone in Loxone style",
});
