// What an entry of the heating and cooling schedule sets: a temperature mode or a fixed setpoint.
// See ScheduleView in shared/schedule.js.
import { format, isNumber } from "../shared/format.js";
import { node } from "../shared/node.js";

const KINDS = { comfort: "comfort", eco: "eco", building_protection: "protection", fixed: "fixed" };
const FIXED = { temperature_mode: "fixed" };
// The choices of Loxone in its order.
const CHOICES = [
  { label: "eco", kind: "eco", value: { temperature_mode: "eco" } },
  { label: "comfort", kind: "comfort", value: { temperature_mode: "comfort" } },
  { label: "protection", kind: "protection", value: { temperature_mode: "building_protection" } },
  { label: "fixed", kind: "fixed", value: { ...FIXED, heating: true, cooling: true } },
  { label: "scheduleFixedCooling", kind: "fixed", value: { ...FIXED, heating: false, cooling: true } },
  { label: "scheduleFixedHeating", kind: "fixed", value: { ...FIXED, heating: true, cooling: false } },
];

const describe = (segment, { language, t }) => {
  const parts = [t[KINDS[segment.temperature_mode] ?? "unknown"]];
  if (segment.temperature_mode === "fixed") {
    if (isNumber(segment.temperature)) parts[0] += ` ${format(segment.temperature, language)}°`;
    const kinds = [segment.heating && t.heating, segment.cooling && t.cooling].filter(Boolean);
    if (kinds.length) parts.push(kinds.join(" / "));
  }
  if (segment.need_activate) parts.push(t.schedulePresence);
  return parts.join(" · ");
};

const fields = (draft, change, context) => {
  const { t } = context;
  let limits;
  const button = (className, text, action) => {
    const element = node("button", className, text);
    element.addEventListener("click", change(action));
    return element;
  };
  const step = (delta) => () => {
    draft.temperature = Math.min(limits.max, Math.max(limits.min, draft.temperature + delta));
  };
  if (!isNumber(draft.temperature)) draft.temperature = 22;

  const choices = CHOICES.map(({ label, kind, value }) => {
    const element = button("choice", "", () => Object.assign(draft, value));
    element.append(node("span", `colour kind-${kind}`), node("span", "", t[label]));
    return { element, value };
  });
  const kinds = node("div", "choices");
  kinds.append(...choices.map(({ element }) => element));

  const setpoint = node("div", "setpoint");
  const colder = button("minus", "−", step(-0.5));
  const warmer = button("plus", "+", step(0.5));
  colder.setAttribute("aria-label", t.colder);
  warmer.setAttribute("aria-label", t.warmer);
  const target = node("div", "target");
  setpoint.append(colder, target, warmer);

  return {
    elements: [kinds, setpoint],
    refresh: ({ attributes, language }) => {
      limits = { min: attributes.min_temp ?? 5, max: attributes.max_temp ?? 40 };
      for (const { element, value } of choices) {
        const chosen = Object.entries(value).every(([key, expected]) => draft[key] === expected);
        element.setAttribute("aria-pressed", String(chosen));
      }
      setpoint.hidden = draft.temperature_mode !== "fixed";
      target.textContent = `${format(draft.temperature, language)}°`;
    },
    // A temperature mode this card does not know can be replaced, but not sent.
    valid: () => CHOICES.some(({ value }) => value.temperature_mode === draft.temperature_mode),
  };
};

export const SCHEDULE_PLAN = {
  action: "set_schedule",
  activate: "scheduleActivate",
  sameValue: (a, b) =>
    a.temperature_mode === b.temperature_mode &&
    (a.temperature_mode !== "fixed" ||
      (a.temperature === b.temperature && !a.heating === !b.heating && !a.cooling === !b.cooling)),
  describe,
  kind: (entry) => `${KINDS[entry.temperature_mode] ?? "unknown"}${entry.need_activate ? " presence" : ""}`,
  label: () => "",
  // Only the kinds that occur; eco and comfort always.
  legend: (schedule, { t }) => {
    const all = [schedule.default, ...schedule.entries];
    const present = new Set(["comfort", "eco", ...all.map((entry) => entry?.temperature_mode)]);
    return Object.keys(KINDS).filter((name) => present.has(name))
      .map((name) => ({ entry: { temperature_mode: name }, label: t[KINDS[name]] }));
  },
  suggest: (schedule) =>
    ({ temperature_mode: schedule.default?.temperature_mode === "comfort" ? "eco" : "comfort" }),
  // A temperature only with "fixed", need_activate always.
  toAction: ({ from, to, temperature_mode, temperature, heating, cooling, need_activate }) => ({
    from, to, temperature_mode,
    ...(temperature_mode === "fixed" ? { temperature, heating: Boolean(heating), cooling: Boolean(cooling) } : {}),
    need_activate: Boolean(need_activate),
  }),
  fields,
};
