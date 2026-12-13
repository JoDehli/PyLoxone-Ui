export const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
// Eine Nachkommastelle in der Schreibweise der eingestellten Sprache.
export const format = (value, language) =>
  isNumber(value)
    ? value.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : "–";

export const textSpan = (key) => {
  const span = document.createElement("span");
  span.dataset.t = key;
  return span;
};
