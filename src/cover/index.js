import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneBeschattung } from "./card.js";
import { CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "cover", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
  { name: "actions", selector: { boolean: {} } },
];
const LABELS = { entity: "editorCoverEntity", name: "editorName", actions: "editorCoverActions" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS, { actions: true });

registerCard({
  type: CARD,
  card: LoxoneBeschattung,
  name: "Loxone Blind and Window",
  description: "Blinds, shutters, curtains, awnings and windows of PyLoxone in Loxone style",
});
