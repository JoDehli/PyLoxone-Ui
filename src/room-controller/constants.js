export const CARD = "loxone-room-controller";
// Name up to 0.6.2; existing dashboards still use it.
export const OLD_CARD = "loxone-raumregelung";

// Value of the attribute "operating_mode" (= setOperatingMode/<n>)
export const MODES = {
  "-1": { label: "off", icon: "mdi:home-off-outline" },
  0: { label: "auto", icon: "mdi:sun-snowflake-variant" },
  1: { label: "heating", icon: "mdi:fire" },
  2: { label: "cooling", icon: "mdi:snowflake" },
  // 3–5 are the manual operating modes ("Unlimited"); Loxone labels them like 0–2.
  3: { label: "auto", icon: "mdi:sun-snowflake-variant" },
  4: { label: "heating", icon: "mdi:fire" },
  5: { label: "cooling", icon: "mdi:snowflake" },
};
export const MENU = [0, 2, 1, -1]; // Order as in Loxone

// Temperature modes: the numbers are fixed in Loxone (override/<n>).
export const PRESETS = [
  { id: 1, label: "comfort", icon: "mdi:thermometer" },
  { id: 0, label: "eco", icon: "mdi:leaf" },
  { id: 2, label: "protection", icon: "mdi:shield-outline" },
];

// Operating mode and temperature mode: identifier of the Miniserver -> name in the PyLoxone actions.
export const OPERATING_NAMES = { 0: "auto", 1: "heating", 2: "cooling", "-1": "off" };
export const PRESET_NAMES = { 0: "eco", 1: "comfort", 2: "building_protection" };

export const isManual = (operating) => operating >= 3;

// "line" and "column" are the fixed place next to the scale, in the same order as in Loxone.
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

// Has the Miniserver reported the expected value?
export const reported = (key, actual, expected) => {
  if (expected === null) return actual == null || (key === "active_mode" && Number(actual) < 3);
  if (key === "override_until") return Math.abs(new Date(actual) - new Date(expected)) <= 90000;
  return actual != null && Number(actual) === Number(expected);
};
// Name of the running mode from the attribute "active_mode".
export const presetLabel = (active) => {
  // Fixed setpoints are stored as temperature * 2560 + identifier in the same value.
  if (active >= 256 || active === 14 || active === 112) return "fixed";
  if (active === 3) return "manual";
  return PRESETS.find((preset) => preset.id === active)?.label ?? "overridden";
};

// Identifier of a fixed setpoint as in the Loxone web interface:
// temperature * 10 * 256 + 16 (fixed setpoint) + 32 (heating) + 64 (cooling).
export const fixedSetpoint = (temperature, operating) => {
  const heat = ![2, 5].includes(operating);
  const cool = ![1, 4].includes(operating);
  return Math.round(temperature * 10) * 256 + 16 + (heat ? 32 : 0) + (cool ? 64 : 0);
};

// What the controller is doing right now; nothing is shown for "idle".
export const ACTIONS = { heating: "heats", cooling: "cools", preheating: "preheats" };
export const statusKey = (attr) =>
  attr.preset_mode === "paused_door_window" ? "paused" : ACTIONS[attr.hvac_action];
