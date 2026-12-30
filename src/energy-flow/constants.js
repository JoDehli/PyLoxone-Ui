export const CARD = "loxone-energy-flow";

// Attribute device_type of the PyLoxone entity. Miniservers send "EFM"; the structure file also names the other one.
export const DEVICE_TYPES = ["EFM", "EnergyFlowMonitor"];

// The circles around the house. `attribute` holds the power; for the grid it is the state of the entity.
// `positive` and `negative` name the direction, `none` is the text without a flow.
export const SOURCES = {
  Production: { attribute: "production_power", positive: "energyProduction", negative: "energyProduction", none: "energyProduction" },
  Grid: { positive: "energyGridImport", negative: "energyGridExport", none: "energyGrid" },
  Storage: { attribute: "storage_power", positive: "energyDischarging", negative: "energyCharging", none: "energyStorage" },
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
