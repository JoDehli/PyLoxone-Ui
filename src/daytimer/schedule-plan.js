// What an entry of a daytimer sets: a number (analog), or simply that the output is on (digital).
// See ScheduleView in shared/schedule.js.
import { formatValue, outputTexts } from "./constants.js";
import { isNumber } from "../shared/format.js";
import { node } from "../shared/node.js";

const isAnalog = ({ attributes }) => attributes.analog === true;

// The card adds the number of decimals to the attributes.
const withPrecision = (context) => ({ ...context, precision: context.attributes.precision });

const valueText = (segment, context) => {
  if (isAnalog(context)) return formatValue(segment.value, withPrecision(context));
  return outputTexts(context.attributes, context.t)[segment.isDefault ? 0 : 1];
};

const fields = (draft, change, context) => {
  if (!isAnalog(context)) return { elements: [], refresh: () => {}, valid: () => true };
  const row = node("label", "row");
  const input = document.createElement("input");
  input.type = "number";
  input.step = "any";
  // The number as it is, not rounded for display.
  input.value = isNumber(draft.value) ? String(draft.value) : "";
  // An empty field is NaN.
  input.addEventListener("input", change(() => (draft.value = input.valueAsNumber)));
  row.append(node("span", "", context.t.daytimerValue), input);
  return { elements: [row], refresh: () => {}, valid: () => isNumber(draft.value) };
};

export const SCHEDULE_PLAN = {
  action: "daytimer_set_schedule",
  activate: "daytimerNeedsActivation",
  sameValue: (a, b) => a.value === b.value,
  describe: (segment, context) =>
    [valueText(segment, context), segment.need_activate && context.t.daytimerNeedsActivation].filter(Boolean).join(" · "),
  kind: (entry) => (entry.isDefault ? "off" : entry.need_activate ? "locked" : "on"),
  label: (segment, context) => (isAnalog(context) ? formatValue(segment.value, withPrecision(context), false) : ""),
  // Analog entries show their value in the bar and are neither on nor off.
  legend: (schedule, { attributes, t }) => [
    ...(attributes.analog ? [] : [{ entry: {}, label: outputTexts(attributes, t)[1] }]),
    ...(schedule.entries.some((entry) => entry.need_activate)
      ? [{ entry: { need_activate: true }, label: t.daytimerNeedsActivation }] : []),
  ],
  // Like Loxone, which suggests 1; a digital default has no value.
  suggest: (schedule) => (isNumber(schedule.default?.value) ? { value: 1 } : {}),
  // Only analog entries have a value.
  toAction: ({ from, to, need_activate, value }) => ({
    from, to, need_activate: Boolean(need_activate), ...(isNumber(value) ? { value } : {}),
  }),
  fields,
};
