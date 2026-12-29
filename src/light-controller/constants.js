export const CARD = "loxone-light-controller";
// Name up to 0.6.2; existing dashboards still use it.
export const OLD_CARD = "loxone-lichtsteuerung";

// Circuit types the card can already control.
export const SWITCH_TYPES = ["Switch"];
export const DIMMER_TYPES = ["Dimmer", "EIBDimmer"];

// hsv(h,s,v) and temp(brightness,kelvin) as reported by the Miniserver, as a CSS colour.
export const cssColour = (value) => {
  const hsv = /^hsv\((\d+),(\d+),(\d+)\)$/.exec(value ?? "");
  if (hsv) return `hsl(${hsv[1]} ${hsv[2]}% ${Math.max(25, Math.round(hsv[3] / 2))}%)`;
  const temp = /^temp\((\d+),(\d+)\)$/.exec(value ?? "");
  if (temp) {
    // 2200 K warm (orange) to 6500 K cold (bluish)
    const share = Math.min(1, Math.max(0, (Number(temp[2]) - 2200) / 4300));
    return `hsl(${Math.round(35 + share * 175)} ${Math.round(100 - share * 40)}% ${Math.max(25, Math.round(90 - share * 15))}%)`;
  }
  return null;
};

// Current value of a colour circuit: { mode: "color" | "white", hue, saturation, kelvin, brightness }.
export const parseColour = (value) => {
  const hsv = /^hsv\((\d+),(\d+),(\d+)\)$/.exec(value ?? "");
  if (hsv) return { mode: "color", hue: +hsv[1], saturation: +hsv[2], brightness: +hsv[3] };
  const temp = /^temp\((\d+),(\d+)\)$/.exec(value ?? "");
  if (temp) return { mode: "white", brightness: +temp[1], kelvin: +temp[2] };
  return null;
};

// What a colour circuit can do: Rgb only colours, TunableWhite only white tones, Lumitech both.
export const canColour = (picker) => picker !== "TunableWhite";
export const canWhite = (picker) => picker !== "Rgb";

// <input type="color"> returns #rrggbb; the Miniserver wants hsv(h,s,v).
export const hexToHsv = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return `hsv(${Math.round(((h * 60) + 360) % 360)},${Math.round(max ? (d / max) * 100 : 0)},${Math.round(max * 100)})`;
};
export const hsvToHex = (value) => {
  const colour = parseColour(value);
  if (colour?.mode !== "color") return "#ffffff";
  const { hue: h, saturation: s } = colour, v = 100;
  const f = (n) => {
    const k = (n + h / 60) % 6;
    const x = (v / 100) * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)));
    return Math.round(x * 255).toString(16).padStart(2, "0");
  };
  return `#${f(5)}${f(3)}${f(1)}`;
};

export const MIN_INTERVAL = 1;
export const MAX_INTERVAL = 3600;
export const MAX_SEQUENCE_COLOURS = 20;

// Are the moods the same (in any order)?
export const sameIds = (a, b) =>
  Array.isArray(a) && Array.isArray(b) && a.length === b.length && [...a].sort().join() === [...b].sort().join();
