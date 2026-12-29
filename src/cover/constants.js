export const CARD = "loxone-cover";
// Name up to 0.6.2; existing dashboards still use it.
export const OLD_CARD = "loxone-beschattung";

// Controls the card supports (attribute device_type of PyLoxone).
export const DEVICE_TYPES = ["Jalousie", "Window", "Gate"];

// Kind of cover by device_class: icons and labels as in Loxone.
// In Home Assistant `up` moves towards "open", `down` towards "close".
export const KINDS = {
  blind: { icons: ["mdi:blinds-horizontal-closed", "mdi:blinds-horizontal"], up: "coverUp", down: "coverDown", fullUp: "coverFullUp", fullDown: "coverFullDown" },
  shutter: { icons: ["mdi:window-shutter", "mdi:window-shutter-open"], up: "coverUp", down: "coverDown", fullUp: "coverFullUp", fullDown: "coverFullDown" },
  curtain: { icons: ["mdi:curtains-closed", "mdi:curtains"], up: "coverUp", down: "coverShut", fullUp: "coverFullUp", fullDown: "coverFullShut" },
  awning: { icons: ["mdi:awning-outline", "mdi:awning"], up: "coverIn", down: "coverOut", fullUp: "coverFullIn", fullDown: "coverFullOut" },
  // As in Loxone, windows have "Close" on the left and "Open" on the right.
  window: { icons: ["mdi:window-closed-variant", "mdi:window-open-variant"], up: "coverOpen", down: "coverClose", fullUp: "coverFullOpen", fullDown: "coverFullClose", closeFirst: true, countsOpen: true },
  // Gates only travel fully, so their buttons have the short labels, in the same order as for windows.
  gate: { icons: ["mdi:gate", "mdi:gate-open"], up: "coverOpen", down: "coverClose", fullUp: "coverOpen", fullDown: "coverClose", closeFirst: true, countsOpen: true },
};

// Bit in supported_features: PyLoxone sets it if the Miniserver can open the gate partially.
export const PARTIAL_OPEN = 8192;

// The device_class of a gate depends on its animation in Loxone.
const GATE_ICONS = {
  garage: ["mdi:garage", "mdi:garage-open"],
  door: ["mdi:garage-variant", "mdi:garage-open-variant"],
};
export const iconsOf = (kind, attr) => (kind === "gate" && GATE_ICONS[attr.device_class]) || KINDS[kind].icons;

const KIND_OF_TYPE = { Window: "window", Gate: "gate" };
export const kindOf = (attr) =>
  KIND_OF_TYPE[attr.device_type] ?? (KINDS[attr.device_class] ? attr.device_class : "shutter");

// Loxone counts differently from Home Assistant: for covers the closed or extended share,
// Home Assistant the open one. For windows and gates both count the open share. Applies in both directions.
export const loxonePercent = (kind, position) => {
  // A gate that is not quite closed must not be shown as closed.
  if (kind === "gate" && position > 0 && position < 100) return Math.min(99, Math.max(1, Math.round(position)));
  return Math.round(KINDS[kind].countsOpen ? position : 100 - position);
};

// Text for the state as Loxone writes it. `value` is the share as Loxone counts it.
export const stateText = (t, kind, value, moving) => {
  const percent = (key) => t[key].replace("{}", value);
  if (kind === "window") {
    if (moving) return percent(moving === "opening" ? "coverOpening" : "coverClosing");
    return value <= 0 ? t.coverClosed : percent("coverOpenBy");
  }
  if (kind === "gate") {
    if (moving) return t[moving === "opening" ? "gateOpening" : "gateClosing"];
    return value <= 0 ? t.coverClosed : value >= 100 ? t.coverOpened : percent("coverOpenBy");
  }
  if (kind === "awning") {
    if (moving) return percent(moving === "opening" ? "coverRetracting" : "coverExtending");
    return value <= 0 ? t.coverRetracted : value >= 100 ? t.coverExtended : percent("coverExtendedBy");
  }
  if (moving) return percent(moving === "opening" ? "coverOpening" : "coverClosing");
  return value <= 0 ? t.coverOpened : value >= 100 ? t.coverClosed : percent("coverClosedBy");
};
