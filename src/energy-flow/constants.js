export const CARD = "loxone-energy-flow";

// Attribute device_type of the PyLoxone entity. Miniservers send "EFM"; the structure file also names the other one.
export const DEVICE_TYPES = ["EFM", "EnergyFlowMonitor"];

// The periods of the action loxone.get_energy_flow, with the key of their text.
export const LIVE = "actual";
export const PERIODS = { [LIVE]: "energyLive", day: "energyDay", week: "energyWeek", month: "energyMonth", year: "energyYear" };
// Totals are refreshed as often as the graphs in Loxone.
export const REFRESH_MS = { [LIVE]: 15000, day: 60000, week: 60000, month: 600000, year: 600000 };

// The circles around the house. `attribute` holds the power.
// `positive` and `negative` name the direction, `none` is the text without a flow.
// `totals` are the names of the energy in a period: first towards the house, then away from it.
export const SOURCES = {
  Production: {
    attribute: "production_power", positive: "energyProduction", negative: "energyProduction", none: "energyProduction",
    totals: [{ key: "Production", label: "energyProduction" }],
  },
  Grid: {
    attribute: "grid_power", positive: "energyGridImport", negative: "energyGridExport", none: "energyGrid",
    totals: [{ key: "Import", label: "energyGridImport", arrow: "→" }, { key: "Export", label: "energyGridExport", arrow: "←" }],
  },
  Storage: {
    attribute: "storage_power", positive: "energyDischarging", negative: "energyCharging", none: "energyStorage",
    totals: [{ key: "Discharge", label: "energyDischarged", arrow: "←" }, { key: "Charge", label: "energyCharged", arrow: "→" }],
  },
};

// Symbol per type of node.
export const ICONS = {
  Production: "mdi:solar-power-variant",
  Grid: "mdi:transmission-tower",
  Storage: "mdi:home-battery-outline",
  Wallbox: "mdi:ev-station",
  Group: "mdi:layers-outline",
  Load: "mdi:power-plug-outline",
};

// Words in the file name of a Loxone icon -> symbol. Only a hint: the file itself is not loaded.
export const ICON_HINTS = {
  car: "mdi:car-electric",
  wallbox: "mdi:ev-station",
  heat: "mdi:heat-pump-outline",
  heating: "mdi:heat-pump-outline",
  heatpump: "mdi:heat-pump-outline",
  boiler: "mdi:water-boiler",
  washing: "mdi:washing-machine",
  washer: "mdi:washing-machine",
  dryer: "mdi:tumble-dryer",
  dishwasher: "mdi:dishwasher",
  fridge: "mdi:fridge",
  oven: "mdi:stove",
  stove: "mdi:stove",
  light: "mdi:lightbulb",
  bulb: "mdi:lightbulb",
  pool: "mdi:pool",
  server: "mdi:server-network",
};
