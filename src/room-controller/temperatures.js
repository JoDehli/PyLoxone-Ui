// Die Temperatur-Skala wie in Loxone.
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
    // Ein Tipp neben die Kacheln schließt die offene Kachel.
    this._el.comfort.addEventListener("click", (event) => {
      if (event.target === this._el.comfort || event.target === scale) this._toggleTile(null);
    });
  },

  // Wie in Loxone ist nur eine Kachel offen; gesendet wird beim Schließen.
  _toggleTile(attribute) {
    const next = this._tile === attribute ? null : attribute;
    this._sendTemperatures();
    this._tile = next;
    this._update();
  },

  // Gespeicherter Wert (bei Eco die Abweichung), oder NaN, wenn PyLoxone ihn nicht liefert.
  _setting(attribute) {
    const actual = this._attributes()[attribute];
    const pending = this._changed[attribute];
    if (!isNumber(actual)) return NaN;
    if (!pending) return actual;
    // Solange der Befehl noch nicht gesendet ist, gilt immer der eingestellte Wert.
    if (!pending.unsent && (actual === pending.value || Date.now() >= pending.expires)) {
      delete this._changed[attribute];
      return actual;
    }
    return pending.value;
  },

  // Angezeigte Temperatur.
  _temperature({ attribute, base, sign }) {
    const value = this._setting(attribute);
    return base ? this._setting(base) + sign * value : value;
  },

  // Nur anzeigen; der Befehl geht erst beim Schließen der Kachel raus.
  _stepTemperature({ attribute, command, setting, sign }, delta) {
    const current = this._setting(attribute);
    if (!isNumber(current)) return;
    // Wie in Loxone liegt Eco mindestens 0,5° von der Komforttemperatur entfernt.
    const value = sign ? Math.max(0.5, current + sign * delta) : current + delta;
    if (value === current) return;
    // "from" ist der Stand vor dem ersten Tippen, auch wenn er noch nicht bestätigt war.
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
      // Hin und zurück getippt: nichts zu senden.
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
