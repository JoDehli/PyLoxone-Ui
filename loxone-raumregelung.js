// Loxone-Raumregelung (IRoomControllerV2) als Dashboard-Karte für PyLoxone.
//
//   type: custom:loxone-raumregelung
//   entity: climate.intelligente_raumregelung
//
// Die Befehle entsprechen denen des Loxone-Webinterface, siehe docs/raumregelung-loxone.md.

const CARD = "loxone-raumregelung";

// Wert des Attributs "operating_mode" (= setOperatingMode/<n>)
const MODES = {
  "-1": { label: "Aus", icon: "mdi:home-off-outline" },
  0: { label: "Auto", icon: "mdi:sun-snowflake-variant" },
  1: { label: "Heizen", icon: "mdi:fire" },
  2: { label: "Kühlen", icon: "mdi:snowflake" },
  3: { label: "Manuell Heizen/Kühlen", icon: "mdi:sun-snowflake-variant" },
  4: { label: "Manuell Heizen", icon: "mdi:fire" },
  5: { label: "Manuell Kühlen", icon: "mdi:snowflake" },
};
const MENU = [0, 2, 1, -1]; // Reihenfolge wie in Loxone

// Alle Farben kommen aus dem aktiven Home-Assistant-Theme; der Wert nach dem Komma ist nur der Ersatz.
const STYLE = `
  :host {
    --lox-heat: var(--state-climate-heat-color, #ff7d32);
    --lox-cool: var(--state-climate-cool-color, #3ba7ff);
    --lox-tile: var(--secondary-background-color, #e8e8e8);
  }
  ha-card { display: block; padding: 16px; color: var(--primary-text-color); }
  .name { text-align: center; color: var(--secondary-text-color); font-size: 14px; }
  .actual { display: flex; line-height: 1; margin: 12px 0 20px; }
  .actual .int { font-size: 88px; }
  .actual .rest { display: flex; flex-direction: column; justify-content: space-between; padding: 6px 0 8px; }
  .actual .deg { font-size: 56px; line-height: .8; }
  .actual .dec { font-size: 36px; opacity: .55; }
  .heat { color: var(--lox-heat); }
  .cool { color: var(--lox-cool); }
  button {
    font: inherit; color: inherit; border: 0; border-radius: 10px;
    background: var(--lox-tile); cursor: pointer;
  }
  button:hover { filter: brightness(.95); }
  button:disabled { opacity: .4; cursor: default; }
  .mode { display: flex; align-items: center; gap: 8px; padding: 10px 14px; text-transform: uppercase; font-weight: 600; }
  .mode.heat { background: color-mix(in srgb, var(--lox-heat) 18%, transparent); }
  .mode.cool { background: color-mix(in srgb, var(--lox-cool) 18%, transparent); }
  .menu { display: grid; gap: 6px; margin-top: 8px; }
  .menu button { display: flex; align-items: center; gap: 10px; padding: 14px; text-align: left; }
  .menu button.current { outline: 2px solid var(--primary-color, #6fd34f); }
  .setpoint { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; margin-top: 8px; }
  .setpoint button { height: 64px; font-size: 30px; }
  .target { font-size: 32px; min-width: 80px; text-align: center; }
  [hidden] { display: none !important; }
`;

const TEMPLATE = `
  <style>${STYLE}</style>
  <ha-card>
    <div class="name"></div>
    <div class="actual">
      <span class="int"></span>
      <span class="rest"><span class="deg">°</span><span class="dec"></span></span>
    </div>
    <button class="mode"><ha-icon></ha-icon><span></span><ha-icon icon="mdi:chevron-right"></ha-icon></button>
    <div class="menu" hidden></div>
    <div class="setpoint">
      <button class="minus" aria-label="Kälter">−</button>
      <div class="target"></div>
      <button class="plus" aria-label="Wärmer">+</button>
    </div>
  </ha-card>
`;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const format = (value) => (isNumber(value) ? value.toFixed(1) : "–");

class LoxoneRaumregelung extends HTMLElement {
  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("climate.") && "operating_mode" in hass.states[id].attributes
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("climate.")) {
      throw new Error("Bitte eine climate-Entity der Loxone-Raumregelung angeben");
    }
    this._config = config;
    if (!this.shadowRoot) this._build();
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  getCardSize() {
    return 5;
  }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = TEMPLATE;
    const $ = (selector) => root.querySelector(selector);
    this._el = {
      name: $(".name"), actual: $(".actual"), int: $(".int"), dec: $(".dec"),
      mode: $(".mode"), modeIcon: $(".mode ha-icon"), modeLabel: $(".mode span"),
      menu: $(".menu"), setpoint: $(".setpoint"), target: $(".target"),
      minus: $(".minus"), plus: $(".plus"),
    };

    this._el.mode.addEventListener("click", () => {
      this._el.menu.hidden = !this._el.menu.hidden;
    });
    // Im Zeitplanbetrieb speichert der Miniserver damit die Komforttemperatur.
    this._el.minus.addEventListener("click", () => this._send("decreasetemperature/0.500000"));
    this._el.plus.addEventListener("click", () => this._send("increasetemperature/0.500000"));

    for (const mode of MENU) {
      const button = document.createElement("button");
      button.dataset.mode = mode;
      const icon = document.createElement("ha-icon");
      icon.setAttribute("icon", MODES[mode].icon);
      button.append(icon, MODES[mode].label);
      button.addEventListener("click", () => {
        this._el.menu.hidden = true;
        this._send(`setOperatingMode/${mode}`);
      });
      this._el.menu.append(button);
    }
  }

  _send(value) {
    const uuid = this._hass.states[this._config.entity]?.attributes.uuid;
    if (!uuid) return;
    this._hass.callService("loxone", "event_websocket_command", { uuid, value });
  }

  _update() {
    if (!this._hass || !this._config) return;
    const el = this._el;
    const state = this._hass.states[this._config.entity];
    const attr = state?.attributes ?? {};
    const available = Boolean(state) && state.state !== "unavailable" && Boolean(attr.uuid);
    const operating = isNumber(Number(attr.operating_mode ?? NaN)) ? Number(attr.operating_mode) : null;

    el.name.textContent = this._config.name ?? attr.friendly_name ?? this._config.entity;
    const [int, dec] = format(attr.current_temperature).split(".");
    el.int.textContent = int;
    el.dec.textContent = dec === undefined ? "" : `.${dec}`;

    const cooling = [2, 5].includes(operating) || ([0, 3].includes(operating) && attr.hvac_action === "cooling");
    const colour = !available || operating === null || operating === -1 ? "" : cooling ? "cool" : "heat";
    el.actual.className = `actual ${colour}`;
    el.mode.className = `mode ${colour}`;

    const mode = MODES[operating] ?? { label: available ? "Unbekannt" : "Nicht verfügbar", icon: "mdi:help" };
    el.modeIcon.setAttribute("icon", mode.icon);
    el.modeLabel.textContent = mode.label;
    el.mode.disabled = !available;
    if (!available) el.menu.hidden = true;
    for (const button of el.menu.children) {
      button.classList.toggle("current", Number(button.dataset.mode) === operating);
    }

    // Wie in Loxone: bei "Aus" keine Solltemperatur.
    el.setpoint.hidden = !available || operating === -1;
    // Bei Heizen und Kühlen zugleich liefert die Entity zwei Grenzen statt eines Sollwerts.
    const target = attr.temperature ?? (cooling ? attr.target_temp_high : attr.target_temp_low);
    el.target.textContent = `${format(target)}°`;
  }
}

customElements.define(CARD, LoxoneRaumregelung);
window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD,
  name: "Loxone Raumregelung",
  description: "Intelligente Raumregelung von PyLoxone im Loxone-Stil",
  preview: true,
});
