// What the controller does and why, by the same rules as the Loxone app.
import { isNumber } from "../shared/format.js";

export const readStatus = (attr) => {
  const flags = attr.current_status_flags ?? [];
  const has = (...names) => names.some((name) => flags.includes(name));
  const isHeating = has("heating_stage_1", "heating_stage_2", "emergency_heating");
  const isCooling = has("cooling_stage_1", "cooling_stage_2");
  const mode = attr.operating_mode;
  const current = isHeating ? "heating" : isCooling ? "cooling" : mode;

  const outdoor = attr.outdoor_temperature;
  const maximum = attr.maximum_outdoor_temperature_heating;
  const minimum = attr.minimum_outdoor_temperature_cooling;
  // Without an outdoor temperature nothing is blocked by it.
  const tooWarm = isNumber(outdoor) && isNumber(maximum) && outdoor > maximum;
  const tooCold = isNumber(outdoor) && isNumber(minimum) && outdoor < minimum;
  // Too little demand means that no room asks for it, not that the percentage is below the threshold.
  const noHeatDemand = !attr.heat_demand && attr.threshold > 0;
  const noCoolDemand = !attr.cool_demand && attr.threshold > 0;

  return {
    mode, current, isHeating, isCooling, tooWarm, tooCold, noHeatDemand, noCoolDemand,
    // With reversed limits neither is allowed in between.
    reversed: isNumber(minimum) && isNumber(maximum) && minimum > maximum,
    zone: tooWarm === tooCold ? "center" : tooWarm ? "top" : "bottom",
    showHeating: mode !== "cooling",
    showCooling: mode !== "heating",
    heatingOff: tooWarm || current === "cooling" || noHeatDemand || mode === "off",
    coolingOff: tooCold || current === "heating" || noCoolDemand || mode === "off",
  };
};

// Text of the box at the top: [what, why] as translation keys, or undefined.
export const readHint = (s) => {
  if (!s.mode || s.mode === "off") return undefined;
  const heatingRelevant = s.mode !== "cooling";
  const coolingRelevant = s.mode !== "heating";
  const heatingDisabled = !s.isHeating && heatingRelevant && (s.tooWarm || s.noHeatDemand);
  const coolingDisabled = !s.isCooling && coolingRelevant && (s.tooCold || s.noCoolDemand);

  let what;
  if (s.isHeating && s.isCooling) what = ["hvacBothActive"];
  else if (heatingDisabled && coolingDisabled) what = ["hvacBothInactive"];
  else {
    what = [
      s.isHeating && "hvacHeatingActive", s.isCooling && "hvacCoolingActive",
      heatingDisabled && "hvacHeatingDisabled", coolingDisabled && "hvacCoolingDisabled",
    ].filter(Boolean);
  }
  if (!what.length) return undefined;

  const tooWarm = heatingDisabled && s.tooWarm;
  const tooCold = coolingDisabled && s.tooCold;
  let why;
  if (tooWarm && tooCold) why = "hvacBothBlocked";
  else if (tooWarm) why = "hvacTooWarm";
  else if (tooCold) why = "hvacTooCold";
  else if ((!heatingRelevant || (!s.isHeating && s.noHeatDemand)) && (!coolingRelevant || (!s.isCooling && s.noCoolDemand))) {
    why = "hvacLittleDemand";
  }
  return { what, why };
};
