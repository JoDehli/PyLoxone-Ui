export const CARD = "loxone-beschattung";

// Bausteine, die die Karte bedient (Attribut device_type von PyLoxone).
export const DEVICE_TYPES = ["Jalousie", "Window"];

// Art des Behangs nach device_class: Symbole und Beschriftungen wie in Loxone.
// `up` fährt in Home Assistant Richtung "open", `down` Richtung "close".
export const KINDS = {
  blind: { icons: ["mdi:blinds-horizontal-closed", "mdi:blinds-horizontal"], up: "coverUp", down: "coverDown", fullUp: "coverFullUp", fullDown: "coverFullDown" },
  shutter: { icons: ["mdi:window-shutter", "mdi:window-shutter-open"], up: "coverUp", down: "coverDown", fullUp: "coverFullUp", fullDown: "coverFullDown" },
  curtain: { icons: ["mdi:curtains-closed", "mdi:curtains"], up: "coverUp", down: "coverShut", fullUp: "coverFullUp", fullDown: "coverFullShut" },
  awning: { icons: ["mdi:awning-outline", "mdi:awning"], up: "coverIn", down: "coverOut", fullUp: "coverFullIn", fullDown: "coverFullOut" },
  // Beim Fenster steht wie in Loxone "Schließen" links und "Öffnen" rechts.
  window: { icons: ["mdi:window-closed-variant", "mdi:window-open-variant"], up: "coverOpen", down: "coverClose", fullUp: "coverFullOpen", fullDown: "coverFullClose", closeFirst: true },
};

export const kindOf = (attr) => (attr.device_type === "Window" ? "window" : KINDS[attr.device_class] ? attr.device_class : "shutter");

// Loxone zählt anders als Home Assistant: beim Behang den geschlossenen bzw. ausgefahrenen Anteil,
// Home Assistant den offenen. Beim Fenster zählen beide den offenen. Gilt in beide Richtungen.
export const loxonePercent = (kind, position) => Math.round(kind === "window" ? position : 100 - position);

// Text zum Stand, wie ihn Loxone schreibt. `value` ist der Anteil in Loxone-Zählweise.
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
