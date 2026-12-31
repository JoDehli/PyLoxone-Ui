// What the monitor reports, without anything of the display.
// Signs as in Loxone: grid + import, storage + discharging, production + delivering, loads + consuming.
import { SOURCES } from "./constants.js";
import { isNumber } from "../shared/format.js";

const CONSUMERS = ["Load", "Wallbox"];
const KILOWATTS = { W: 0.001, MW: 1000 };
export const toKilowatts = (value, unit) => value * (KILOWATTS[unit] ?? 1);

// As in Loxone, less than half a watt counts as no flow; otherwise the arrows would flicker.
export const isFlowing = (value, unit) => isNumber(value) && Math.abs(toKilowatts(value, unit)) >= 0.0005;

const numberOrNull = (value) => (isNumber(value) ? value : null);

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

// From the attributes only: when the user picks another unit in Home Assistant, it converts the state but not them.
export const readFlow = (attr) => {
  const nodes = Array.isArray(attr.nodes) ? attr.nodes : [];
  const unit = attr.power_unit ?? "kW";
  const types = new Set(nodes.flatMap(typesOf));

  const sources = {};
  for (const [name, { attribute }] of Object.entries(SOURCES)) {
    const value = numberOrNull(attr[attribute]);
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
  return { unit, nodes, types, sources, house, consumers, others, rest };
};

// The structure file shows numbers as texts in one of its examples. As in Loxone, tiny totals count as 0.
const total = (value) => {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return isNumber(number) ? (Math.abs(number) < 1e-6 ? 0 : number) : null;
};

// The energy of a node in a period: `value` in its usual direction, `back` in the other one.
export const nodeTotal = (uuid, reply) => {
  const { total: value, totalNeg: back } = reply?.nodes?.[uuid] ?? {};
  return { value: total(value), back: total(back) };
};

// What is left of `sum` without the `parts`, or null if one of them is not known.
export const remainder = (sum, parts) =>
  [sum, ...parts].every(isNumber) ? parts.reduce((rest, value) => rest - value, sum) : null;

// Like readFlow, but for the answer to a period. `amounts` of a source are the values of its `totals`.
export const readTotals = (attr, reply) => {
  const flow = readFlow(attr);
  const values = reply?.values ?? {};
  const sources = {};
  for (const [name, { totals }] of Object.entries(SOURCES)) {
    const amounts = totals.map(({ key }) => total(values[key]));
    // Without a storage the Miniserver reports the grid import as "Discharge", so only a node proves a storage.
    const shown = name === "Grid" || flow.types.has(name) || (name === "Production" && amounts[0] > 0);
    sources[name] = { ...flow.sources[name], amounts, shown };
  }
  const house = total(values.Consumption);
  // The Miniserver leaves the rest out of its answer.
  const used = flow.consumers.map(({ uuid }) => {
    const { value, back } = nodeTotal(uuid, reply);
    return value === null ? null : value - (back ?? 0);
  });
  const rest = flow.rest && { value: flow.others.length ? null : remainder(house, used) };
  return { ...flow, unit: reply?.unit ?? "kWh", sources, house, rest };
};
