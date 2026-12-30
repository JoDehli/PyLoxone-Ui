export const CARD = "loxone-hvac-controller";

// Attribute device_type of the PyLoxone entity; the same for "HVAC Controller"
// and "Heating and Cooling Controller" in Loxone Config.
export const DEVICE_TYPE = "ClimateController";

// Bits of the attribute capabilities.
export const CAN_HEAT = 1;
export const CAN_COOL = 2;
export const HAS_THRESHOLD = 16;

// Order as in Loxone, symbols as in the room controller card; `needs` is the capability required for the mode.
export const MODES = [
  { mode: "auto", label: "auto", icon: "mdi:sun-snowflake-variant" },
  { mode: "heating", label: "heating", icon: "mdi:fire", needs: CAN_HEAT },
  { mode: "cooling", label: "cooling", icon: "mdi:snowflake", needs: CAN_COOL },
  { mode: "off", label: "off", icon: "mdi:home-off-outline" },
];

// Attribute outdoor_temperature_mode -> name, and the message when there is no value.
export const OUTDOOR_MODES = {
  average_past_48h: { label: "hvacPast48", missing: "hvacNoPast48" },
  expected_average_48h: { label: "hvacNext48", missing: "hvacNoNext48" },
  current: { label: "current", missing: "hvacNoOutdoor" },
};

// Field of loxone.set_outdoor_temperature_limits -> attribute.
export const LIMITS = {
  maximum_heating: "maximum_outdoor_temperature_heating",
  minimum_cooling: "minimum_outdoor_temperature_cooling",
};
export const LIMIT_STEP = 0.5;
// Ranges of the Loxone app.
export const RANGE_CELSIUS = [-10, 40];
export const RANGE_FAHRENHEIT = [14, 104];
