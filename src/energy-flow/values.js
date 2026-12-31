// Values that the Miniserver only sends on request: totals per period, values inside groups and the storage level.
// Needs the action loxone.get_energy_flow.
import { LIVE, REFRESH_MS } from "./constants.js";

export const canRequest = (hass) => Boolean(hass?.services?.loxone?.get_energy_flow);

export class EnergyValues {
  // onChange is called when an answer or an error has arrived.
  constructor(onChange) {
    this._onChange = onChange;
    this._request = 0;
    this.stop();
  }

  // Ends the refresh; an answer still on its way is discarded.
  stop() {
    this._request += 1;
    clearTimeout(this._timer);
    this.period = LIVE;
    this.reply = undefined;
    this.failed = false;
  }

  // Asks for `nodes` in `period` and again from time to time until the next call. `source` returns the current hass
  // and the entity, or undefined while there is nothing to ask.
  // After an error only the user starts the next request: a refused sign-in must not be repeated, because the
  // Miniserver locks out clients that fail too often.
  start(period, nodes, source) {
    // The values of another view of the same period stay until the new ones are there, those of another period do not.
    const previous = this.period === period ? this.reply : undefined;
    this.stop();
    this.period = period;
    this.reply = previous;
    if (period === LIVE && !nodes.length) return;
    const request = this._request;
    const ask = async () => {
      const { hass, entity } = (!document.hidden && source()) || {};
      if (hass) {
        try {
          const { response } = await hass.callService(
            "loxone", "get_energy_flow", { device: entity, period, nodes }, undefined, false, true
          );
          if (request !== this._request) return;
          this.reply = { ...response, nodes: { ...this.reply?.nodes, ...response.nodes } };
        } catch {
          if (request !== this._request) return;
          this.failed = true;
        }
        this._onChange();
        if (this.failed) return;
      }
      this._timer = setTimeout(ask, REFRESH_MS[period]);
    };
    ask();
  }
}
