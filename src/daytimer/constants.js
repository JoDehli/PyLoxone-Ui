import { isNumber } from "../shared/format.js";

export const CARD = "loxone-daytimer";
export const DEVICE_TYPE = "Daytimer";

// The names of off and on, which can be set in Loxone. Without them the words of Loxone itself.
export const outputTexts = ({ text_off: off, text_on: on }, t) => [off || t.daytimerOff, on || t.daytimerOn];

// The number of decimals is set in Loxone and Home Assistant may know it; otherwise as in Loxone at least one.
export const formatValue = (value, { language, attributes, precision }, withUnit = true) => {
  if (!isNumber(value)) return "–";
  const digits = isNumber(precision)
    ? { minimumFractionDigits: precision, maximumFractionDigits: precision }
    : { minimumFractionDigits: 1, maximumFractionDigits: 3 };
  const unit = withUnit && attributes.unit_of_measurement;
  return `${value.toLocaleString(language, digits)}${unit ? ` ${unit}` : ""}`;
};
