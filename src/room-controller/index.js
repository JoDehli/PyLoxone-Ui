import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneRaumregelung } from "./card.js";
import { CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "climate", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
];
const LABELS = { entity: "editorEntity", name: "editorName" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS);

registerCard({
  type: CARD,
  card: LoxoneRaumregelung,
  name: "Loxone Room Controller",
  description: "Intelligent room controller of PyLoxone in Loxone style",
});
