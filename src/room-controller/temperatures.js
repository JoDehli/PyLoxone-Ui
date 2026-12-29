// The temperature scale as in Loxone.
import { TEMPERATURES } from "./constants.js";
import { PENDING_MS } from "../shared/card.js";
import { isNumber } from "../shared/format.js";

export const temperatureMethods = {
  _addTemperatureRows() {
    const scale = document.createElement("div");
    scale.className = "scale";
    this._el.comfort.append(scale);
    this._temperatureRows = TEMPERATURES.map((setting) => {
      const row = document.createElement("div");
      row.className = "comfort-row";
      if (setting.line === 1) row.classList.add("outer-top");
      if (setting.line === 6) row.classList.add("outer-bottom");
      row.style.gridColumn = setting.column;
      row.style.gridRow = setting.line;
      const mode = setting.icon ? `<span class="dot dot-${setting.name}"></span>` : "";
      const colour = setting.icon === "mdi:fire" ? "heat" : "cool";
      const icon = setting.icon ? `<ha-icon class="${colour}" icon="${setting.icon}"></ha-icon>` : "";
      row.innerHTML = `<button class="head" data-aria="${setting.label}" aria-expanded="false">
          <span class="line">${icon}<span class="value"></span></span>
          <span class="kind">${mode}<span data-t="${setting.name}"></span></span>
          <span class="offset" hidden></span>
        </button>
        <div class="controls" hidden>
          <button class="down" data-aria="colder">−</button>
          <button class="up" data-aria="warmer">+</button>
        </div>`;
      row.querySelector(".head").addEventListener("click", () => this._toggleTile(setting.attribute));
      row.querySelector(".down").addEventListener("click", () => this._stepTemperature(setting, -0.5));
      row.querySelector(".up").addEventListener("click", () => this._stepTemperature(setting, 0.5));
      this._el.comfort.append(row);
      return { ...setting, row };
    });
    // A tap beside the tiles closes the open tile.
    this._el.comfort.addEventListener("click", (event) => {
      if (event.target === this._el.comfort || event.target === scale) this._toggleTile(null);
    });
  },

  // As in Loxone only one tile is open at a time; the value is sent on closing.
  _toggleTile(attribute) {
    const next = this._tile === attribute ? null : attribute;
    this._sendTemperatures();
    this._tile = next;
    this._update();
  },

  // Stored value (for Eco the offset), or NaN if PyLoxone does not provide it.
  _setting(attribute) {
    const actual = this._attributes()[attribute];
    const pending = this._changed[attribute];
    if (!isNumber(actual)) return NaN;
    if (!pending) return actual;
    // As long as the command has not been sent, the value set here always applies.
    if (!pending.unsent && (actual === pending.value || Date.now() >= pending.expires)) {
      delete this._changed[attribute];
      return actual;
    }
    return pending.value;
  },

  // Displayed temperature.
  _temperature({ attribute, base, sign }) {
    const value = this._setting(attribute);
    return base ? this._setting(base) + sign * value : value;
  },

  // Display only; the command is not sent until the tile closes.
  _stepTemperature({ attribute, command, setting, sign }, delta) {
    const current = this._setting(attribute);
    if (!isNumber(current)) return;
    // As in Loxone, Eco is at least 0.5° away from the comfort temperature.
    const value = sign ? Math.max(0.5, current + sign * delta) : current + delta;
    if (value === current) return;
    // "from" is the value before the first tap, even if it was not confirmed yet.
    const pending = this._changed[attribute];
    const from = pending?.unsent ? pending.from : current;
    this._changed[attribute] = { value, from, command, setting, unsent: true };
    this._update();
  },

  _sendTemperatures() {
    for (const [attribute, pending] of Object.entries(this._changed)) {
      if (!pending.unsent) continue;
      pending.unsent = false;
      pending.expires = Date.now() + PENDING_MS;
      // Tapped back and forth: nothing to send.
      if (pending.value === pending.from) continue;
      this._act(
        "set_temperature_setting",
        { setting: pending.setting, value: pending.value },
        `${pending.command}/${pending.value.toFixed(6)}`
      )?.catch(() => {
        delete this._changed[attribute];
        this._update();
      });
      setTimeout(() => this._update(), PENDING_MS + 100);
    }
  },
};
