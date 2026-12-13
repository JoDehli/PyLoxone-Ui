// Loxone-Raumregelung (IRoomControllerV2) als Dashboard-Karte für PyLoxone.
//
//   type: custom:loxone-raumregelung
//   entity: climate.intelligente_raumregelung
//
// Die Befehle entsprechen denen des Loxone-Webinterface.

const CARD = "loxone-raumregelung";

// Texte der Oberfläche. Deutsch, wenn Home Assistant auf Deutsch steht, sonst Englisch.
const TEXTS = {
  en: {
    auto: "Auto", heating: "Heating", cooling: "Cooling", off: "Off",
    comfort: "Comfort", eco: "Eco", protection: "Building protection",
    fixed: "Fixed setpoint", manual: "Manual", overridden: "Overridden", schedule: "Schedule",
    heats: "Heating now", cools: "Cooling now", preheats: "Preheating", paused: "Paused, window open",
    current: "Current", end: "End", start: "Start", unlimited: "Unlimited", stop: "Stop",
    colder: "Colder", warmer: "Warmer", close: "Close", until: "until",
    unknown: "Unknown", unavailable: "Unavailable",
    editorEntity: "Room controller", editorName: "Name (optional)",
  },
  de: {
    auto: "Auto", heating: "Heizen", cooling: "Kühlen", off: "Aus",
    comfort: "Komfort", eco: "Eco", protection: "Gebäudeschutz",
    fixed: "Fixer Sollwert", manual: "Manuell", overridden: "Übersteuert", schedule: "Nach Zeitplan",
    heats: "Heizt", cools: "Kühlt", preheats: "Heizt vor", paused: "Pausiert, Fenster offen",
    current: "Aktuell", end: "Ende", start: "Start", unlimited: "Unbegrenzt", stop: "Beenden",
    colder: "Kälter", warmer: "Wärmer", close: "Schließen", until: "bis",
    unknown: "Unbekannt", unavailable: "Nicht verfügbar",
    editorEntity: "Raumregelung", editorName: "Name (optional)",
  },
};
const texts = (hass) => TEXTS[(hass?.locale?.language ?? hass?.language)?.startsWith("de") ? "de" : "en"];

// Wert des Attributs "operating_mode" (= setOperatingMode/<n>)
const MODES = {
  "-1": { label: "off", icon: "mdi:home-off-outline" },
  0: { label: "auto", icon: "mdi:sun-snowflake-variant" },
  1: { label: "heating", icon: "mdi:fire" },
  2: { label: "cooling", icon: "mdi:snowflake" },
  // 3–5 sind die manuellen Betriebsarten ("Unbegrenzt"); Loxone beschriftet sie wie 0–2.
  3: { label: "auto", icon: "mdi:sun-snowflake-variant" },
  4: { label: "heating", icon: "mdi:fire" },
  5: { label: "cooling", icon: "mdi:snowflake" },
};
const MENU = [0, 2, 1, -1]; // Reihenfolge wie in Loxone

// Temperaturmodi: Die Nummern sind in Loxone fest vergeben (override/<n>).
const PRESETS = [
  { id: 1, label: "comfort", icon: "mdi:thermometer" },
  { id: 0, label: "eco", icon: "mdi:leaf" },
  { id: 2, label: "protection", icon: "mdi:shield-outline" },
];

// Loxone zählt Zeit in Sekunden seit dem 01.01.2009 UTC.
const LOXONE_EPOCH = Date.UTC(2009, 0, 1);

const isManual = (operating) => operating >= 3;

// Wert für <input type="datetime-local"> in Ortszeit.
const toInput = (date) => {
  const pad = (number) => String(number).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Vorschlag wie im Loxone-Webinterface: heute 23:59.
const endOfToday = () => {
  const end = new Date();
  end.setHours(23, 59, 0, 0);
  return toInput(end);
};

// Endzeit aus dem Eingabefeld in Loxone-Sekunden, oder null, wenn leer oder vergangen.
const toLoxoneTime = (input) => {
  let time = new Date(input).getTime();
  // "23:59" meint wie in Loxone das Tagesende einschließlich der letzten Minute.
  if (input.endsWith("23:59")) time += 59000;
  return time > Date.now() ? Math.floor((time - LOXONE_EPOCH) / 1000) : null;
};

// Name des laufenden Modus aus dem Attribut "active_mode".
const presetLabel = (active) => {
  // Fixe Sollwerte stecken als Temperatur * 2560 + Kennung im selben Wert.
  if (active >= 256 || active === 14 || active === 112) return "fixed";
  if (active === 3) return "manual";
  return PRESETS.find((preset) => preset.id === active)?.label ?? "overridden";
};

// Kennung eines fixen Sollwerts wie im Loxone-Webinterface:
// Temperatur * 10 * 256 + 16 (fixer Sollwert) + 32 (Heizen) + 64 (Kühlen).
const fixedSetpoint = (temperature, operating) => {
  const heat = ![2, 5].includes(operating);
  const cool = ![1, 4].includes(operating);
  return Math.round(temperature * 10) * 256 + 16 + (heat ? 32 : 0) + (cool ? 64 : 0);
};

const formatUntil = (iso, locale, prefix) => {
  const until = new Date(iso ?? "");
  if (Number.isNaN(until.getTime())) return "";
  const time = until.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (until.toDateString() === new Date().toDateString()) return `${prefix} ${time}`;
  return `${prefix} ${until.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })} ${time}`;
};

// Alle Farben kommen aus dem aktiven Home-Assistant-Theme; der Wert nach dem Komma ist nur der Ersatz.
const STYLE = `
  :host {
    --lox-heat: var(--state-climate-heat-color, #ff7d32);
    --lox-cool: var(--state-climate-cool-color, #3ba7ff);
    --lox-tile: var(--secondary-background-color, #e8e8e8);
  }
  ha-card { display: block; height: 100%; color: var(--primary-text-color); }
  .tile {
    display: flex; align-items: center; gap: 10px; width: 100%; height: 100%; min-height: 56px;
    padding: 10px; text-align: left; background: none; border-radius: inherit;
  }
  .tile .icon {
    display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 50%;
    color: var(--secondary-text-color); background: color-mix(in srgb, currentColor 18%, transparent);
  }
  .tile .icon.heat { color: var(--lox-heat); }
  .tile .icon.cool { color: var(--lox-cool); }
  .tile .text { display: grid; min-width: 0; line-height: 1.35; }
  .tile .text span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .title { font-size: 14px; font-weight: 500; }
  .status { text-align: center; font-size: 13px; margin-top: 4px; }
  .state { font-size: 12px; color: var(--secondary-text-color); }
  dialog {
    box-sizing: border-box; width: min(420px, calc(100vw - 24px)); max-height: 90vh; overflow: auto;
    padding: 16px; border: 0; border-radius: var(--ha-card-border-radius, 12px);
    color: var(--primary-text-color);
    background: var(--ha-card-background, var(--card-background-color, #fff));
  }
  dialog::backdrop { background: rgba(0, 0, 0, .55); }
  .close { float: right; width: 36px; height: 36px; font-size: 20px; border-radius: 50%; }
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
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
  .mode, .preset { display: flex; align-items: center; gap: 8px; padding: 10px 14px; }
  .mode { text-transform: uppercase; font-weight: 600; }
  .until { margin-top: 8px; font-size: 14px; color: var(--secondary-text-color); }
  .mode.heat { background: color-mix(in srgb, var(--lox-heat) 18%, transparent); }
  .mode.cool { background: color-mix(in srgb, var(--lox-cool) 18%, transparent); }
  .menu { display: grid; gap: 6px; margin-top: 8px; }
  .menu button { display: flex; align-items: center; gap: 10px; padding: 14px; text-align: left; }
  .menu button.current { outline: 2px solid var(--primary-color, #6fd34f); }
  .menu button.current::after {
    content: attr(data-badge); margin-left: auto; padding: 4px 8px; border-radius: 6px;
    font-size: 12px; font-weight: 600; text-transform: uppercase;
    background: color-mix(in srgb, var(--success-color, #43a047) 18%, transparent);
    color: var(--success-color, #43a047);
  }
  .menu button.end { justify-content: center; }
  .panel { display: grid; gap: 6px; }
  .panel .setpoint { margin-top: 0; }
  .menu .panel button { justify-content: center; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 6px; }
  .row input[type="datetime-local"] {
    font: inherit; color: inherit; background: var(--lox-tile); color-scheme: light dark;
    border: 0; border-radius: 8px; padding: 8px;
  }
  .row input[type="checkbox"] { width: 22px; height: 22px; accent-color: var(--primary-color, #03a9f4); }
  .invalid input[type="datetime-local"] { outline: 2px solid var(--error-color, #db4437); }
  .setpoint { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; margin-top: 8px; }
  .setpoint button { height: 64px; font-size: 30px; }
  .target { font-size: 32px; min-width: 80px; text-align: center; }
  [hidden] { display: none !important; }
`;

const TEMPLATE = `
  <style>${STYLE}</style>
  <ha-card>
    <button class="tile" aria-haspopup="dialog">
      <span class="icon"><ha-icon></ha-icon></span>
      <span class="text"><span class="title"></span><span class="state"></span></span>
    </button>
  </ha-card>
  <dialog>
    <button class="close" data-aria="close">✕</button>
    <div class="name"></div>
    <div class="status" hidden></div>
    <div class="actual">
      <span class="int"></span>
      <span class="rest"><span class="deg">°</span><span class="dec"></span></span>
    </div>
    <div class="buttons">
      <button class="mode"><ha-icon></ha-icon><span></span><ha-icon icon="mdi:chevron-right"></ha-icon></button>
      <button class="preset"><ha-icon></ha-icon><span></span><ha-icon icon="mdi:chevron-right"></ha-icon></button>
    </div>
    <div class="menu modes" hidden></div>
    <div class="menu presets" hidden></div>
    <div class="until" hidden></div>
    <div class="setpoint">
      <button class="minus" data-aria="colder">−</button>
      <div class="target"></div>
      <button class="plus" data-aria="warmer">+</button>
    </div>
  </dialog>
`;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
// Eine Nachkommastelle in der Schreibweise der eingestellten Sprache.
const format = (value, language) =>
  isNumber(value)
    ? value.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : "–";

// Was die Regelung gerade tut; bei "idle" wird nichts angezeigt.
const ACTIONS = { heating: "heats", cooling: "cools", preheating: "preheats" };
const statusKey = (attr) =>
  attr.preset_mode === "paused_door_window" ? "paused" : ACTIONS[attr.hvac_action];

const textSpan = (key) => {
  const span = document.createElement("span");
  span.dataset.t = key;
  return span;
};

class LoxoneRaumregelung extends HTMLElement {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("climate.") && "operating_mode" in hass.states[id].attributes
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("climate.")) {
      throw new Error("Please set a climate entity of a Loxone room controller");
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
    return 1;
  }

  // Größe in der Abschnitts-Ansicht, wie die Kachelkarte von Home Assistant.
  getGridOptions() {
    return { rows: 1, columns: 6, min_rows: 1, min_columns: 4 };
  }

  _build() {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = TEMPLATE;
    const $ = (selector) => root.querySelector(selector);
    this._el = {
      name: $(".name"), status: $(".status"), actual: $(".actual"), int: $(".int"), dec: $(".dec"),
      mode: $(".mode"), modeIcon: $(".mode ha-icon"), modeLabel: $(".mode span"),
      menu: $(".modes"), preset: $(".preset"), presetIcon: $(".preset ha-icon"),
      presetLabel: $(".preset span"), presets: $(".presets"), until: $(".until"), setpoint: $(".setpoint"), target: $(".target"),
      minus: $(".minus"), plus: $(".plus"), dialog: $("dialog"),
      tileIcon: $(".tile .icon"), tileSymbol: $(".tile ha-icon"), title: $(".title"), state: $(".state"),
    };

    const dialog = this._el.dialog;
    $(".tile").addEventListener("click", () => dialog.showModal());
    $(".close").addEventListener("click", () => dialog.close());
    // Ein Klick auf den abgedunkelten Hintergrund trifft den Dialog selbst.
    dialog.addEventListener("click", (event) => {
      const box = dialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === dialog && outside) dialog.close();
    });
    // Beim nächsten Öffnen beginnt die Ansicht wieder ohne aufgeklappte Listen.
    dialog.addEventListener("close", () => {
      this._el.menu.hidden = true;
      this._el.presets.hidden = true;
      this._closePanels();
      this._update();
    });

    // Immer nur eine Liste offen.
    this._el.mode.addEventListener("click", () => {
      this._el.presets.hidden = true;
      this._el.menu.hidden = !this._el.menu.hidden;
      this._update();
    });
    this._el.preset.addEventListener("click", () => {
      this._el.menu.hidden = true;
      this._closePanels();
      this._el.presets.hidden = !this._el.presets.hidden;
      this._update();
    });
    this._el.minus.addEventListener("click", () => this._step(-0.5));
    this._el.plus.addEventListener("click", () => this._step(0.5));

    for (const mode of MENU) {
      const { icon, label } = MODES[mode];
      const button = this._addEntry(this._el.menu, icon, label, () => `setOperatingMode/${mode}`);
      button.dataset.mode = mode;
    }

    // Aus einer manuellen Betriebsart führt wie in Loxone "Auto" zurück, sonst stopOverride.
    const schedule = () =>
      isManual(Number(this._attributes().operating_mode)) ? "setOperatingMode/0" : "stopOverride";
    this._addEntry(this._el.presets, "mdi:calendar", "schedule", schedule).dataset.preset = "schedule";
    this._panels = [];
    for (const preset of PRESETS) this._addPreset(preset);
    this._addFixedSetpoint();
    this._el.end = this._addEndButton();
  }

  // Eintrag mit aufklappbarem Bereich; content steht über "Ende" und "Start".
  _addExpandable(preset, iconName, label, content, onOpen, onStart) {
    const entry = document.createElement("button");
    entry.dataset.preset = preset;
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", iconName);
    entry.append(icon, textSpan(label));

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = true;
    panel.innerHTML = `${content}
      <label class="row end-time"><span data-t="end"></span><input type="datetime-local" class="until-input"></label>
      <button class="start" data-t="start"></button>`;
    const input = panel.querySelector(".until-input");

    entry.addEventListener("click", () => {
      // Der laufende Modus bietet wie in Loxone nur "Beenden".
      if (entry.classList.contains("current")) return;
      const open = panel.hidden;
      this._closePanels();
      if (!open) return;
      input.value = endOfToday();
      input.min = toInput(new Date());
      panel.querySelector(".end-time").classList.remove("invalid");
      onOpen(panel);
      panel.hidden = false;
    });
    panel.querySelector(".start").addEventListener("click", () => {
      if (!onStart(panel, input.value)) {
        panel.querySelector(".end-time").classList.add("invalid");
        return;
      }
      this._el.presets.hidden = true;
      this._closePanels();
      this._update();
    });

    this._el.presets.append(entry, panel);
    this._panels.push(panel);
    return { entry, panel };
  }

  _closePanels() {
    for (const panel of this._panels) panel.hidden = true;
  }

  _addPreset({ id, label, icon }) {
    this._addExpandable(id, icon, label, "", () => {}, (panel, value) => {
      const until = toLoxoneTime(value);
      // Das abschließende NaN (= keine eigene Temperatur) sendet auch Loxone.
      if (until !== null) this._send(`override/${id}/${until}/NaN`);
      return until !== null;
    });
  }

  _addFixedSetpoint() {
    let value;
    const show = (panel) =>
      (panel.querySelector(".target").textContent = `${format(value, this._hass.locale?.language)}°`);
    const content = `
      <div class="setpoint">
        <button class="minus" data-aria="colder">−</button>
        <div class="target"></div>
        <button class="plus" data-aria="warmer">+</button>
      </div>
      <label class="row"><span data-t="unlimited"></span><input type="checkbox" class="unlimited"></label>`;

    const onOpen = (panel) => {
      const attr = this._attributes();
      // Vorschlag: aktueller Sollwert, auf 0,5° gerundet.
      const start = attr.temperature ?? attr.target_temp_low ?? attr.current_temperature ?? 22;
      value = Math.round(start * 2) / 2;
      show(panel);
      panel.querySelector(".unlimited").checked = false;
      panel.querySelector(".end-time").hidden = false;
    };

    const onStart = (panel, input) => {
      const operating = Number(this._attributes().operating_mode);
      if (panel.querySelector(".unlimited").checked) {
        // Unbegrenzt ist keine Übersteuerung, sondern die manuelle Betriebsart (0–2 wird 3–5).
        const temperature = value.toFixed(6);
        this._send(`setOperatingMode/${(operating % 3) + 3}`)?.then(() =>
          this._send(`setManualTemperature/${temperature}`)
        );
        return true;
      }
      const until = toLoxoneTime(input);
      if (until !== null) {
        this._send(`override/${fixedSetpoint(value, operating)}/${until}/${value.toFixed(6)}`);
      }
      return until !== null;
    };

    const { entry, panel } = this._addExpandable(
      "fixed", "mdi:record-circle-outline", "fixed", content, onOpen, onStart
    );
    const change = (delta) => {
      const attr = this._attributes();
      value = Math.min(attr.max_temp ?? 40, Math.max(attr.min_temp ?? 5, value + delta));
      show(panel);
    };
    panel.querySelector(".minus").addEventListener("click", () => change(-0.5));
    panel.querySelector(".plus").addEventListener("click", () => change(0.5));
    panel.querySelector(".unlimited").addEventListener("change", (event) => {
      panel.querySelector(".end-time").hidden = event.target.checked;
    });
    this._el.fixedEntry = entry;
  }

  _step(delta) {
    const attr = this._attributes();
    if (isManual(Number(attr.operating_mode))) {
      if (isNumber(attr.temperature)) this._send(`setManualTemperature/${(attr.temperature + delta).toFixed(6)}`);
      return;
    }
    // Im Zeitplanbetrieb speichert der Miniserver damit die Komforttemperatur.
    this._send(`${delta > 0 ? "increase" : "decrease"}temperature/${Math.abs(delta).toFixed(6)}`);
  }

  _attributes() {
    return this._hass.states[this._config.entity]?.attributes ?? {};
  }

  _addEndButton() {
    const button = document.createElement("button");
    button.className = "end";
    button.dataset.t = "stop";
    button.hidden = true;
    button.addEventListener("click", () => {
      this._el.presets.hidden = true;
      this._send("stopOverride");
      this._update();
    });
    this._el.presets.append(button);
    return button;
  }

  _addEntry(menu, iconName, label, command) {
    const button = document.createElement("button");
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", iconName);
    button.append(icon, textSpan(label));
    button.addEventListener("click", () => {
      menu.hidden = true;
      this._send(command());
      this._update();
    });
    menu.append(button);
    return button;
  }

  _send(value) {
    const uuid = this._attributes().uuid;
    if (!uuid) return;
    return this._hass.callService("loxone", "event_websocket_command", { uuid, value });
  }

  _update() {
    if (!this._hass || !this._config) return;
    const el = this._el;
    const t = texts(this._hass);
    for (const node of this.shadowRoot.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
    for (const node of this.shadowRoot.querySelectorAll("[data-aria]")) node.setAttribute("aria-label", t[node.dataset.aria]);
    for (const node of this.shadowRoot.querySelectorAll(".menu button")) node.dataset.badge = t.current;
    const state = this._hass.states[this._config.entity];
    const attr = state?.attributes ?? {};
    const available = Boolean(state) && state.state !== "unavailable" && Boolean(attr.uuid);
    const operating = isNumber(Number(attr.operating_mode ?? NaN)) ? Number(attr.operating_mode) : null;

    el.name.textContent = this._config.name ?? attr.friendly_name ?? this._config.entity;
    const language = this._hass.locale?.language;
    // Ganze Grad groß, Trennzeichen und Nachkommastelle klein.
    const actual = format(attr.current_temperature, language);
    const split = actual.search(/[.,]/);
    el.int.textContent = split < 0 ? actual : actual.slice(0, split);
    el.dec.textContent = split < 0 ? "" : actual.slice(split);

    const status = available ? t[statusKey(attr)] ?? "" : "";
    el.status.textContent = status;
    el.status.hidden = !status;

    const cooling = [2, 5].includes(operating) || ([0, 3].includes(operating) && attr.hvac_action === "cooling");
    const colour = !available || operating === null || operating === -1 ? "" : cooling ? "cool" : "heat";
    el.actual.className = `actual ${colour}`;
    el.mode.className = `mode ${colour}`;

    const mode = MODES[operating] ?? { label: available ? "unknown" : "unavailable", icon: "mdi:help" };
    el.modeIcon.setAttribute("icon", mode.icon);
    el.modeLabel.textContent = t[mode.label];
    el.mode.disabled = !available;
    if (!available) el.menu.hidden = true;
    for (const button of el.menu.children) {
      const current = operating === -1 ? -1 : operating % 3;
      button.classList.toggle("current", Number(button.dataset.mode) === current);
    }

    const active = Number(attr.active_mode);
    // is_overridden ist bei jedem overrideReason wahr, etwa auch bei "kein Heizen verfügbar".
    // Selbst gewählt ist ein Modus nur mit laufendem Timer oder als (unbegrenzter) fixer Sollwert.
    const manual = available && isManual(operating);
    const overridden = manual || (available && (Boolean(attr.override_until) || active === 3 || active >= 256));
    el.presetIcon.setAttribute("icon", overridden ? "mdi:calendar-remove-outline" : "mdi:calendar");
    el.presetLabel.textContent = t[manual ? "fixed" : overridden ? presetLabel(active) : "schedule"];
    el.preset.disabled = !available;
    if (!available) el.presets.hidden = true;
    for (const button of el.presets.children) {
      const { preset } = button.dataset;
      let current = preset === "schedule";
      if (manual) current = preset === "fixed";
      else if (overridden) current = preset === "fixed" ? active >= 256 : Number(preset) === active;
      button.classList.toggle("current", current);
      // Zeitlich begrenzte Modi gibt es in den manuellen Betriebsarten nicht.
      if (preset !== undefined && preset !== "schedule") button.disabled = manual && preset !== "fixed";
    }
    // Ein fixer Sollwert braucht eine Betriebsart: bei "Aus" nicht wählbar.
    el.fixedEntry.disabled = operating === -1;
    if (operating === -1) this._closePanels();
    // "Beenden" steht wie in Loxone direkt unter dem laufenden Modus.
    const running = overridden ? el.presets.querySelector(".current") : null;
    if (running && running.nextElementSibling !== el.end) running.after(el.end);
    // Unbegrenzt hat wie in Loxone kein "Beenden", zurück geht es über "Nach Zeitplan".
    el.end.hidden = !overridden || manual;
    // "Manuell" hat keinen eigenen Eintrag: Knopf ans Ende.
    if (overridden && !running) el.presets.append(el.end);
    const until = overridden && !manual ? formatUntil(attr.override_until, language, t.until) : "";
    el.until.textContent = until;
    el.until.hidden = !until || !el.menu.hidden || !el.presets.hidden;

    // Wie in Loxone: bei "Aus" keine Solltemperatur.
    // Bei offener Liste ebenfalls ausblenden, damit nie zwei Temperaturen zugleich zu sehen sind.
    const listOpen = !el.menu.hidden || !el.presets.hidden;
    el.setpoint.hidden = !available || operating === -1 || listOpen;
    // Bei Heizen und Kühlen zugleich liefert die Entity zwei Grenzen statt eines Sollwerts.
    const target = attr.temperature ?? (cooling ? attr.target_temp_high : attr.target_temp_low);
    el.target.textContent = `${format(target, language)}°`;

    el.tileIcon.className = `icon ${colour}`;
    el.tileSymbol.setAttribute("icon", mode.icon);
    el.title.textContent = el.name.textContent;
    // In der Kachel ersetzt der Status (falls vorhanden) den Temperaturmodus, damit er nicht abgeschnitten wird.
    el.state.textContent = available
      ? `${actual}° · ${t[mode.label]} · ${status || el.presetLabel.textContent}`
      : t[mode.label];
  }
}

// Grafischer Editor: Home Assistant baut das Formular aus dem Schema.
const SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: "climate", integration: "loxone" } } },
  { name: "name", selector: { text: {} } },
];
const LABELS = { entity: "editorEntity", name: "editorName" };

class LoxoneRaumregelungEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (field) => texts(this._hass)[LABELS[field.name]];
      this._form.addEventListener("value-changed", (event) => {
        const config = event.detail.value;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.append(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = SCHEMA;
    this._form.data = this._config;
  }
}

customElements.define(`${CARD}-editor`, LoxoneRaumregelungEditor);
customElements.define(CARD, LoxoneRaumregelung);
window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD,
  name: "Loxone Room Controller",
  description: "Intelligent room controller of PyLoxone in Loxone style",
  preview: true,
});
