// What the monitor reports, without anything of the display.
// Signs as in Loxone: grid + import, storage + discharging, production + delivering, loads + consuming.
import { SOURCES } from "./constants.js";
import { isNumber } from "../shared/format.js";

const CONSUMERS = ["Load", "Wallbox"];
const KILOWATTS = { W: 0.001, MW: 1000 };
export const toKilowatts = (value, unit) => value * (KILOWATTS[unit] ?? 1);

// As in Loxone, less than half a watt counts as no flow; otherwise the arrows would flicker.
export const isFlowing = (value, unit) => isNumber(value) && Math.abs(toKilowatts(value, unit)) >= 0.0005;

// A state is a text, "unknown" as long as there is no value.
const numberOrNull = (value) => (isNumber(value) ? value : null);
const readState = (state) => numberOrNull(Number.parseFloat(state));

const childrenOf = (node) => (Array.isArray(node.nodes) ? node.nodes : []);

// All types of devices in a node. Other nodes than groups can have children too, for example the meter of a
// distribution board; such a node counts as what it is.
const typesOf = (node) =>
  node.type === "Group" ? childrenOf(node).flatMap(typesOf) : [CONSUMERS.includes(node.type) ? "Load" : node.type];

// "Load", one of the SOURCES, or undefined: a mixed or empty group, or an unknown type.
export const roleOf = (node) => {
  const types = new Set(typesOf(node));
  const [type] = types;
  return types.size === 1 && (type === "Load" || SOURCES[type]) ? type : undefined;
};

export const readFlow = (state, attr) => {
  const nodes = Array.isArray(attr.nodes) ? attr.nodes : [];
  const unit = attr.unit_of_measurement ?? "kW";
  const types = new Set(nodes.flatMap(typesOf));

  const sources = {};
  for (const [name, { attribute }] of Object.entries(SOURCES)) {
    const value = attribute ? numberOrNull(attr[attribute]) : readState(state);
    // A system without production or storage has neither the nodes nor a value.
    const shown = name === "Grid" || types.has(name) || isFlowing(value, unit);
    sources[name] = { value, shown, nodes: nodes.filter((node) => roleOf(node) === name) };
  }

  // A missing value is not 0: the house is then unknown too.
  const parts = Object.values(sources).filter(({ shown }) => shown).map(({ value }) => value);
  const house = parts.every(isNumber) ? parts.reduce((sum, value) => sum + value, 0) : null;

  const consumers = nodes.filter((node) => roleOf(node) === "Load");
  const others = nodes.filter((node) => !roleOf(node));
  let rest;
  if (attr.show_rest) {
    // What a mixed group consumes is not known, and so neither is the rest.
    const known = house !== null && !others.length && consumers.every(({ value }) => isNumber(value));
    rest = { value: known ? consumers.reduce((sum, { value }) => sum - value, house) : null };
  }
  return { unit, nodes, sources, house, consumers, others, rest };
};
