import { defineEditor } from "../shared/editor.js";
import { registerCard } from "../shared/card.js";
import { LoxoneEnergyFlow } from "./card.js";
import { CARD } from "./constants.js";

const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "sensor", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
];
const LABELS = { entity: "editorEnergyEntity", name: "editorName" };

defineEditor(`${CARD}-editor`, SCHEMA, LABELS);

registerCard({
  type: CARD,
  card: LoxoneEnergyFlow,
  name: "Loxone Energy Flow",
  description: "Energy flow monitor of PyLoxone in Loxone style",
});
