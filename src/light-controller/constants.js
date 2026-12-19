export const CARD = "loxone-lichtsteuerung";

// Kreistypen, die die Karte schon bedienen kann.
export const SWITCH_TYPES = ["Switch"];
export const DIMMER_TYPES = ["Dimmer", "EIBDimmer"];

// hsv(h,s,v) und temp(helligkeit,kelvin) wie der Miniserver sie meldet, als CSS-Farbe.
export const cssColour = (value) => {
  const hsv = /^hsv\((\d+),(\d+),(\d+)\)$/.exec(value ?? "");
  if (hsv) return `hsl(${hsv[1]} ${hsv[2]}% ${Math.max(25, Math.round(hsv[3] / 2))}%)`;
  const temp = /^temp\((\d+),(\d+)\)$/.exec(value ?? "");
  if (temp) {
    // 2200 K warm (orange) bis 6500 K kalt (bläulich)
    const share = Math.min(1, Math.max(0, (Number(temp[2]) - 2200) / 4300));
    return `hsl(${Math.round(35 + share * 175)} ${Math.round(100 - share * 40)}% ${Math.max(25, Math.round(90 - share * 15))}%)`;
  }
  return null;
};

// Sind die Stimmungen gleich (Reihenfolge egal)?
export const sameIds = (a, b) =>
  Array.isArray(a) && Array.isArray(b) && a.length === b.length && [...a].sort().join() === [...b].sort().join();
