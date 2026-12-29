import "../light-controller/index.js";
import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneCentralLight } from "./card.js";
import { CARD, OLD_CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "light", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
];
const LABELS = { entity: "editorCentralEntity", name: "editorName" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS);

registerCard({
  type: CARD,
  alias: OLD_CARD,
  card: LoxoneCentralLight,
  name: "Loxone Central Light",
  description: "Central light controller of PyLoxone in Loxone style",
});
