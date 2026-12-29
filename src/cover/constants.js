export const CARD = "loxone-cover";
// Name up to 0.6.2; existing dashboards still use it.
export const OLD_CARD = "loxone-beschattung";

// Controls the card supports (attribute device_type of PyLoxone).
export const DEVICE_TYPES = ["Jalousie", "Window"];

// Kind of cover by device_class: icons and labels as in Loxone.
// In Home Assistant `up` moves towards "open", `down` towards "close".
export const KINDS = {
  blind: { icons: ["mdi:blinds-horizontal-closed", "mdi:blinds-horizontal"], up: "coverUp", down: "coverDown", fullUp: "coverFullUp", fullDown: "coverFullDown" },
  shutter: { icons: ["mdi:window-shutter", "mdi:window-shutter-open"], up: "coverUp", down: "coverDown", fullUp: "coverFullUp", fullDown: "coverFullDown" },
  curtain: { icons: ["mdi:curtains-closed", "mdi:curtains"], up: "coverUp", down: "coverShut", fullUp: "coverFullUp", fullDown: "coverFullShut" },
  awning: { icons: ["mdi:awning-outline", "mdi:awning"], up: "coverIn", down: "coverOut", fullUp: "coverFullIn", fullDown: "coverFullOut" },
  // As in Loxone, windows have "Close" on the left and "Open" on the right.
  window: { icons: ["mdi:window-closed-variant", "mdi:window-open-variant"], up: "coverOpen", down: "coverClose", fullUp: "coverFullOpen", fullDown: "coverFullClose", closeFirst: true },
};

export const kindOf = (attr) => (attr.device_type === "Window" ? "window" : KINDS[attr.device_class] ? attr.device_class : "shutter");

// Loxone counts differently from Home Assistant: for covers the closed or extended share,
// Home Assistant the open one. For windows both count the open share. Applies in both directions.
export const loxonePercent = (kind, position) => Math.round(kind === "window" ? position : 100 - position);

// Text for the state as Loxone writes it. `value` is the share as Loxone counts it.
export const stateText = (t, kind, value, moving) => {
  const percent = (key) => t[key].replace("{}", value);
  if (kind === "window") {
    if (moving) return percent(moving === "opening" ? "coverOpening" : "coverClosing");
    return value <= 0 ? t.coverClosed : percent("coverOpenBy");
  }
  if (kind === "awning") {
    if (moving) return percent(moving === "opening" ? "coverRetracting" : "coverExtending");
    return value <= 0 ? t.coverRetracted : value >= 100 ? t.coverExtended : percent("coverExtendedBy");
  }
  if (moving) return percent(moving === "opening" ? "coverOpening" : "coverClosing");
  return value <= 0 ? t.coverOpened : value >= 100 ? t.coverClosed : percent("coverClosedBy");
};
