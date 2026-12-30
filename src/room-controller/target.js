// The temperature a room controller aims at.
export const isCoolingTarget = (attr) => {
  const operating = Number(attr.operating_mode);
  return [2, 5].includes(operating) || ([0, 3].includes(operating) && attr.hvac_action === "cooling");
};

// With heating and cooling at the same time the entity provides two limits instead of one setpoint.
export const targetTemperature = (attr) =>
  attr.temperature ?? (isCoolingTarget(attr) ? attr.target_temp_high : attr.target_temp_low);
