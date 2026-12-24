import "../light-controller/index.js";
import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneZentrallicht } from "./card.js";
import { CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "light", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
];
const LABELS = { entity: "editorCentralEntity", name: "editorName" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS);

registerCard({
  type: CARD,
  card: LoxoneZentrallicht,
  name: "Loxone Central Light",
  description: "Central light controller of PyLoxone in Loxone style",
});
