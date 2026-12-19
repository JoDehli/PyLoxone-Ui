export const CARD = "loxone-raumregelung";

// Wert des Attributs "operating_mode" (= setOperatingMode/<n>)
export const MODES = {
  "-1": { label: "off", icon: "mdi:home-off-outline" },
  0: { label: "auto", icon: "mdi:sun-snowflake-variant" },
  1: { label: "heating", icon: "mdi:fire" },
  2: { label: "cooling", icon: "mdi:snowflake" },
  // 3–5 sind die manuellen Betriebsarten ("Unbegrenzt"); Loxone beschriftet sie wie 0–2.
  3: { label: "auto", icon: "mdi:sun-snowflake-variant" },
  4: { label: "heating", icon: "mdi:fire" },
  5: { label: "cooling", icon: "mdi:snowflake" },
};
export const MENU = [0, 2, 1, -1]; // Reihenfolge wie in Loxone

// Temperaturmodi: Die Nummern sind in Loxone fest vergeben (override/<n>).
export const PRESETS = [
  { id: 1, label: "comfort", icon: "mdi:thermometer" },
  { id: 0, label: "eco", icon: "mdi:leaf" },
  { id: 2, label: "protection", icon: "mdi:shield-outline" },
];

// Betriebsart und Temperaturmodus: Kennung des Miniservers -> Name in den Aktionen von PyLoxone.
export const OPERATING_NAMES = { 0: "auto", 1: "heating", 2: "cooling", "-1": "off" };
export const PRESET_NAMES = { 0: "eco", 1: "comfort", 2: "building_protection" };

export const isManual = (operating) => operating >= 3;

// "line" und "column" sind der feste Platz neben der Skala, in derselben Reihenfolge wie in Loxone.
export const TEMPERATURES = [
  { attribute: "comfort_temperature", label: "comfortHeat", name: "comfort", icon: "mdi:fire", line: 4, column: 1,
    setting: "comfort_heating", command: "setComfortTemperature" },
  { attribute: "comfort_temperature_cool", label: "comfortCool", name: "comfort", icon: "mdi:snowflake", line: 3, column: 1,
    setting: "comfort_cooling", command: "setComfortTemperatureCool" },
  { attribute: "absent_min_offset", label: "ecoHeat", name: "eco", icon: "mdi:fire", line: 5, column: 1,
    setting: "eco_heating_offset", command: "setAbsentMinTemperature", base: "comfort_temperature", sign: -1 },
  { attribute: "absent_max_offset", label: "ecoCool", name: "eco", icon: "mdi:snowflake", line: 2, column: 1,
    setting: "eco_cooling_offset", command: "setAbsentMaxTemperature", base: "comfort_temperature_cool", sign: 1 },
  { attribute: "frost_protect_temperature", label: "frost", name: "frost", line: 6, column: 3,
    setting: "frost_protection", command: "setecoplusmintemperature" },
  { attribute: "heat_protect_temperature", label: "heatProtect", name: "heatProtect", line: 1, column: 3,
    setting: "heat_protection", command: "setecoplusmaxtemperature" },
];

// Hat der Miniserver den erwarteten Wert gemeldet?
export const reported = (key, actual, expected) => {
  if (expected === null) return actual == null || (key === "active_mode" && Number(actual) < 3);
  if (key === "override_until") return Math.abs(new Date(actual) - new Date(expected)) <= 90000;
  return actual != null && Number(actual) === Number(expected);
};
// Name des laufenden Modus aus dem Attribut "active_mode".
export const presetLabel = (active) => {
  // Fixe Sollwerte stecken als Temperatur * 2560 + Kennung im selben Wert.
  if (active >= 256 || active === 14 || active === 112) return "fixed";
  if (active === 3) return "manual";
  return PRESETS.find((preset) => preset.id === active)?.label ?? "overridden";
};

// Kennung eines fixen Sollwerts wie im Loxone-Webinterface:
// Temperatur * 10 * 256 + 16 (fixer Sollwert) + 32 (Heizen) + 64 (Kühlen).
export const fixedSetpoint = (temperature, operating) => {
  const heat = ![2, 5].includes(operating);
  const cool = ![1, 4].includes(operating);
  return Math.round(temperature * 10) * 256 + 16 + (heat ? 32 : 0) + (cool ? 64 : 0);
};

// Was die Regelung gerade tut; bei "idle" wird nichts angezeigt.
export const ACTIONS = { heating: "heats", cooling: "cools", preheating: "preheats" };
export const statusKey = (attr) =>
  attr.preset_mode === "paused_door_window" ? "paused" : ACTIONS[attr.hvac_action];
