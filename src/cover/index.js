import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneCover } from "./card.js";
import { CARD, OLD_CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "cover", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
  { name: "actions", selector: { boolean: {} } },
];
const LABELS = { entity: "editorCoverEntity", name: "editorName", actions: "editorCoverActions" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS, { actions: true });

registerCard({
  type: CARD,
  alias: OLD_CARD,
  card: LoxoneCover,
  name: "Loxone Blind, Window and Gate",
  description: "Blinds, shutters, curtains, awnings, windows and gates of PyLoxone in Loxone style",
});
