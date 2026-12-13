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
    apply: "Change", in1h: "1 h", in3h: "3 h", tomorrow: "Tomorrow 06:00", humidity: "Humidity",
    temperatures: "Temperatures", comfortHeat: "Comfort heating", comfortCool: "Comfort cooling",
    ecoHeat: "Eco heating", ecoCool: "Eco cooling", frost: "Frost protection", heatProtect: "Heat protection", offset: "Offset",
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
    apply: "Ändern", in1h: "1 Std", in3h: "3 Std", tomorrow: "Morgen 06:00", humidity: "Feuchte",
    temperatures: "Temperaturen", comfortHeat: "Komfort Heizen", comfortCool: "Komfort Kühlen",
    ecoHeat: "Eco Heizen", ecoCool: "Eco Kühlen", frost: "Frostschutz", heatProtect: "Hitzeschutz", offset: "Abweichung",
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

// Schnellwahl für das Feld "Ende".
const QUICK = {
  in1h: () => new Date(Date.now() + 3600000),
  in3h: () => new Date(Date.now() + 3 * 3600000),
  tomorrow: () => {
    const end = new Date();
    end.setDate(end.getDate() + 1);
    end.setHours(6, 0, 0, 0);
    return end;
  },
};

const toIso = (loxoneTime) => new Date(LOXONE_EPOCH + loxoneTime * 1000).toISOString();

// Einstellbare Temperaturen: Attribut der Entity und zugehöriger Befehl. Eco wird in Loxone als
// Abweichung von der Komforttemperatur ("base") gespeichert, angezeigt wird die Temperatur selbst.
// "line" und "column" sind der feste Platz neben der Skala, in derselben Reihenfolge wie in Loxone.
const TEMPERATURES = [
  { attribute: "comfort_temperature", label: "comfortHeat", name: "comfort", icon: "mdi:fire", line: 4, column: 1,
    command: "setComfortTemperature" },
  { attribute: "comfort_temperature_cool", label: "comfortCool", name: "comfort", icon: "mdi:snowflake", line: 3, column: 1,
    command: "setComfortTemperatureCool" },
  { attribute: "absent_min_offset", label: "ecoHeat", name: "eco", icon: "mdi:fire", line: 5, column: 1,
    command: "setAbsentMinTemperature", base: "comfort_temperature", sign: -1 },
  { attribute: "absent_max_offset", label: "ecoCool", name: "eco", icon: "mdi:snowflake", line: 2, column: 1,
    command: "setAbsentMaxTemperature", base: "comfort_temperature_cool", sign: 1 },
  { attribute: "frost_protect_temperature", label: "frost", name: "frost", line: 6, column: 3,
    command: "setecoplusmintemperature" },
  { attribute: "heat_protect_temperature", label: "heatProtect", name: "heatProtect", line: 1, column: 3,
    command: "setecoplusmaxtemperature" },
];

// Hat der Miniserver den erwarteten Wert gemeldet?
const reported = (key, actual, expected) => {
  if (expected === null) return actual == null || (key === "active_mode" && Number(actual) < 3);
  if (key === "override_until") return Math.abs(new Date(actual) - new Date(expected)) <= 90000;
  return actual != null && Number(actual) === Number(expected);
};
// So lange zeigt die Karte höchstens den erwarteten Wert, ohne dass er bestätigt wurde.
const PENDING_MS = 8000;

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
  .end-time { display: grid; gap: 6px; }
  .quick { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .menu .quick button { padding: 8px; font-size: 13px; }
  .sensors { text-align: center; font-size: 13px; margin-top: 4px; color: var(--secondary-text-color); }
  .comfort-toggle { width: 100%; margin-top: 8px; padding: 10px; }
  .comfort { display: grid; grid-template-columns: 1fr 10px 1fr; gap: 6px 10px; margin-top: 12px; }
  .scale {
    grid-column: 2; grid-row: 1 / 7; border-radius: 5px;
    background: linear-gradient(
      color-mix(in srgb, var(--lox-cool) 15%, transparent), var(--lox-cool) 47%,
      transparent 47%, transparent 53%,
      var(--lox-heat) 53%, color-mix(in srgb, var(--lox-heat) 15%, transparent));
  }
  .comfort-row { align-self: center; border-radius: 10px; background: var(--lox-tile); }
  /* Die Schutzwerte stehen wie in Loxone deutlich abgesetzt oben und unten. */
  .comfort-row.outer-top { margin-bottom: 40px; }
  .comfort-row.outer-bottom { margin-top: 40px; }
  .comfort-row.open { outline: 2px solid var(--primary-color, #03a9f4); }
  .comfort-row .head { display: grid; gap: 4px; width: 100%; padding: 10px; text-align: left; background: none; }
  .comfort-row .line { display: flex; align-items: center; gap: 6px; font-size: 18px; }
  .comfort-row .line ha-icon { --mdc-icon-size: 18px; }
  .comfort-row .kind { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--secondary-text-color); }
  .comfort-row .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success-color, #43a047); }
  .comfort-row .dot-eco { background: var(--secondary-text-color, #9e9e9e); }
  .comfort-row .offset { font-size: 12px; color: var(--secondary-text-color); }
  .comfort-row .controls { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 0 8px 8px; }
  .comfort-row .controls button {
    height: 44px; font-size: 24px; background: var(--ha-card-background, var(--card-background-color, #fff));
  }
  .history { margin-top: 12px; --ha-card-box-shadow: none; --ha-card-border-width: 0; --ha-card-background: transparent; }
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
    <div class="sensors" hidden></div>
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
    <button class="comfort-toggle" data-t="temperatures" hidden></button>
    <div class="comfort" hidden></div>
    <div class="history"></div>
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
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) {
      this._pending = {};
      this._history?.remove();
      this._history = undefined;
    }
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._history) this._history.hass = hass;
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
      sensors: $(".sensors"), comfortToggle: $(".comfort-toggle"), comfort: $(".comfort"), historyBox: $(".history"),
    };
    this._pending = {};
    this._changed = {};

    const dialog = this._el.dialog;
    $(".tile").addEventListener("click", () => {
      dialog.showModal();
      this._loadHistory();
    });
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
      this._sendTemperatures();
      this._tile = null;
      this._el.comfort.hidden = true;
      this._el.menu.hidden = true;
      this._el.presets.hidden = true;
      this._closePanels();
      this._update();
    });

    // Immer nur eine Liste offen.
    this._el.mode.addEventListener("click", () => {
      this._el.presets.hidden = true;
      this._sendTemperatures();
      this._tile = null;
      this._el.comfort.hidden = true;
      this._el.menu.hidden = !this._el.menu.hidden;
      this._update();
    });
    this._el.preset.addEventListener("click", () => {
      this._el.menu.hidden = true;
      this._sendTemperatures();
      this._tile = null;
      this._el.comfort.hidden = true;
      this._closePanels();
      this._el.presets.hidden = !this._el.presets.hidden;
      this._update();
    });
    this._el.minus.addEventListener("click", () => this._step(-0.5));
    this._el.plus.addEventListener("click", () => this._step(0.5));

    this._el.comfortToggle.addEventListener("click", () => {
      this._sendTemperatures();
      this._tile = null;
      this._el.menu.hidden = true;
      this._el.presets.hidden = true;
      this._closePanels();
      this._el.comfort.hidden = !this._el.comfort.hidden;
      this._update();
    });
    this._addTemperatureRows();

    for (const mode of MENU) {
      const { icon, label } = MODES[mode];
      const button = this._addEntry(this._el.menu, icon, label, () => [
        `setOperatingMode/${mode}`,
        // Beim Verlassen einer manuellen Betriebsart endet auch deren Sollwert.
        isManual(Number(this._attributes().operating_mode))
          ? { operating_mode: mode, active_mode: null, override_until: null }
          : { operating_mode: mode },
      ]);
      button.dataset.mode = mode;
    }

    // Aus einer manuellen Betriebsart führt wie in Loxone "Auto" zurück, sonst stopOverride.
    const schedule = () => {
      const ended = { active_mode: null, override_until: null };
      return isManual(Number(this._attributes().operating_mode))
        ? ["setOperatingMode/0", { operating_mode: 0, ...ended }]
        : ["stopOverride", ended];
    };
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
    const quick = Object.keys(QUICK)
      .map((key) => `<button data-quick="${key}" data-t="${key}"></button>`)
      .join("");
    panel.innerHTML = `<div class="extras" ${content ? "" : "hidden"}>${content}</div>
      <div class="end-time">
        <label class="row"><span data-t="end"></span><input type="datetime-local" class="until-input"></label>
        <div class="quick">${quick}</div>
      </div>
      <button class="start" data-t="start"></button>`;
    const input = panel.querySelector(".until-input");
    const endTime = panel.querySelector(".end-time");
    for (const button of panel.querySelectorAll("[data-quick]")) {
      button.addEventListener("click", () => {
        input.value = toInput(QUICK[button.dataset.quick]());
        endTime.classList.remove("invalid");
      });
    }

    entry.addEventListener("click", () => {
      // Beim laufenden Modus lässt sich nur das Ende ändern (nicht bei "Unbegrenzt").
      const change = entry.classList.contains("current");
      const until = this._attributes().override_until;
      if (change && !until) return;
      const open = panel.hidden;
      this._closePanels();
      if (!open) return;
      input.value = change ? toInput(new Date(until)) : endOfToday();
      input.min = toInput(new Date());
      endTime.classList.remove("invalid");
      endTime.hidden = false;
      panel.dataset.change = change ? "1" : "";
      panel.querySelector(".extras").hidden = change || !content;
      panel.querySelector(".start").dataset.t = change ? "apply" : "start";
      if (!change) onOpen(panel);
      panel.hidden = false;
      this._update();
    });
    panel.querySelector(".start").addEventListener("click", () => {
      const ok = panel.dataset.change ? this._changeEnd(input.value) : onStart(panel, input.value);
      if (!ok) {
        endTime.classList.add("invalid");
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

  // Wie im Loxone-Webinterface: dieselbe Übersteuerung mit neuem Ende erneut starten.
  _changeEnd(input) {
    const until = toLoxoneTime(input);
    if (until === null) return false;
    const active = Number(this._attributes().active_mode);
    // Beim fixen Sollwert steckt die Temperatur in der Kennung.
    const temperature = active >= 256 ? (Math.floor(active / 256) / 10).toFixed(6) : "NaN";
    this._send(`override/${active}/${until}/${temperature}`, { override_until: toIso(until) });
    return true;
  }

  _closePanels() {
    for (const panel of this._panels) panel.hidden = true;
  }

  _addPreset({ id, label, icon }) {
    this._addExpandable(id, icon, label, "", () => {}, (panel, value) => {
      const until = toLoxoneTime(value);
      // Das abschließende NaN (= keine eigene Temperatur) sendet auch Loxone.
      if (until !== null) {
        this._send(`override/${id}/${until}/NaN`, { active_mode: id, override_until: toIso(until) });
      }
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
        const manual = (operating % 3) + 3;
        const expected = { operating_mode: manual, active_mode: 3, temperature: value, override_until: null };
        this._send(`setOperatingMode/${manual}`, expected)?.then(() =>
          this._send(`setManualTemperature/${temperature}`)
        );
        return true;
      }
      const until = toLoxoneTime(input);
      if (until !== null) {
        const code = fixedSetpoint(value, operating);
        const expected = { active_mode: code, temperature: value, override_until: toIso(until) };
        this._send(`override/${code}/${until}/${value.toFixed(6)}`, expected);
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
    const operating = Number(attr.operating_mode);
    // Bei Heizen und Kühlen zugleich gibt es zwei Grenzen statt eines Sollwerts.
    let key = "temperature";
    if (!isNumber(attr.temperature)) {
      const cooling = [2, 5].includes(operating) || ([0, 3].includes(operating) && attr.hvac_action === "cooling");
      key = cooling ? "target_temp_high" : "target_temp_low";
    }
    const next = isNumber(attr[key]) ? attr[key] + delta : null;
    const expected = next === null ? undefined : { [key]: next };
    // Wie Loxone immer als Schritt, auch bei "Unbegrenzt". Im Zeitplanbetrieb speichert der
    // Miniserver damit die Komforttemperatur.
    this._send(`${delta > 0 ? "increase" : "decrease"}temperature/${Math.abs(delta).toFixed(6)}`, expected);
    this._update();
  }

  // Attribute der Entity, ergänzt um gesendete, aber noch nicht bestätigte Werte.
  _attributes() {
    const attr = { ...(this._hass.states[this._config.entity]?.attributes ?? {}) };
    for (const [key, { value, expires }] of Object.entries(this._pending)) {
      if (Date.now() >= expires || reported(key, attr[key], value)) delete this._pending[key];
      else attr[key] = value;
    }
    return attr;
  }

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
  }

  // Wie in Loxone ist nur eine Kachel offen; gesendet wird beim Schließen.
  _toggleTile(attribute) {
    const next = this._tile === attribute ? null : attribute;
    this._sendTemperatures();
    this._tile = next;
    this._update();
  }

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
  }

  // Angezeigte Temperatur.
  _temperature({ attribute, base, sign }) {
    const value = this._setting(attribute);
    return base ? this._setting(base) + sign * value : value;
  }

  // Nur anzeigen; der Befehl geht erst beim Schließen der Kachel raus.
  _stepTemperature({ attribute, command, sign }, delta) {
    const current = this._setting(attribute);
    if (!isNumber(current)) return;
    // Wie in Loxone liegt Eco mindestens 0,5° von der Komforttemperatur entfernt.
    const value = sign ? Math.max(0.5, current + sign * delta) : current + delta;
    if (value === current) return;
    // "from" ist der Stand vor dem ersten Tippen, auch wenn er noch nicht bestätigt war.
    const pending = this._changed[attribute];
    const from = pending?.unsent ? pending.from : current;
    this._changed[attribute] = { value, from, command, unsent: true };
    this._update();
  }

  _sendTemperatures() {
    for (const [attribute, pending] of Object.entries(this._changed)) {
      if (!pending.unsent) continue;
      pending.unsent = false;
      pending.expires = Date.now() + PENDING_MS;
      // Hin und zurück getippt: nichts zu senden.
      if (pending.value === pending.from) continue;
      this._send(`${pending.command}/${pending.value.toFixed(6)}`)?.catch(() => {
        delete this._changed[attribute];
        this._update();
      });
      setTimeout(() => this._update(), PENDING_MS + 100);
    }
  }

  // Die Verlaufskarte von Home Assistant, erst beim ersten Öffnen erzeugt.
  async _loadHistory() {
    if (this._history || this._loadingHistory || !window.loadCardHelpers) return;
    this._loadingHistory = true;
    try {
      const helpers = await window.loadCardHelpers();
      const entity = this._config.entity;
      const card = helpers.createCardElement({ type: "history-graph", entities: [{ entity }], hours_to_show: 24 });
      card.hass = this._hass;
      this._el.historyBox.append(card);
      this._history = card;
    } finally {
      this._loadingHistory = false;
    }
  }

  _addEndButton() {
    const button = document.createElement("button");
    button.className = "end";
    button.dataset.t = "stop";
    button.hidden = true;
    button.addEventListener("click", () => {
      this._el.presets.hidden = true;
      this._closePanels();
      this._send("stopOverride", { active_mode: null, override_until: null });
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
      const [value, expected] = command();
      this._send(value, expected);
      this._update();
    });
    menu.append(button);
    return button;
  }

  // expected: Attribute, die der Befehl ändern wird; sie werden sofort angezeigt.
  _send(value, expected) {
    const uuid = this._attributes().uuid;
    if (!uuid) return;
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + PENDING_MS };
    }
    const call = this._hass.callService("loxone", "event_websocket_command", { uuid, value });
    if (expected) {
      call?.catch(() => {
        for (const key of Object.keys(expected)) delete this._pending[key];
        this._update();
      });
      setTimeout(() => this._update(), PENDING_MS + 100);
    }
    return call;
  }

  _update() {
    if (!this._hass || !this._config) return;
    const el = this._el;
    const t = texts(this._hass);
    for (const node of this.shadowRoot.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
    for (const node of this.shadowRoot.querySelectorAll("[data-aria]")) node.setAttribute("aria-label", t[node.dataset.aria]);
    for (const node of this.shadowRoot.querySelectorAll(".menu button")) node.dataset.badge = t.current;
    const state = this._hass.states[this._config.entity];
    const attr = this._attributes();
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

    // Nur vorhanden, wenn ein passender Sensor an der Regelung hängt.
    const sensors = [];
    if (isNumber(attr.current_humidity)) sensors.push(`${t.humidity} ${Math.round(attr.current_humidity)} %`);
    if (isNumber(attr.co2)) sensors.push(`CO₂ ${Math.round(attr.co2)} ppm`);
    el.sensors.textContent = sensors.join(" · ");
    el.sensors.hidden = !available || !sensors.length;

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
    // Endet die Übersteuerung, während ihr Ende geändert wird, schließt sich der Bereich.
    for (const panel of this._panels) if (panel.dataset.change && !attr.override_until) panel.hidden = true;
    // Ein fixer Sollwert braucht eine Betriebsart: bei "Aus" nicht wählbar.
    el.fixedEntry.disabled = operating === -1;
    if (operating === -1) this._closePanels();
    // "Beenden" steht wie in Loxone direkt unter dem laufenden Modus.
    const running = overridden ? el.presets.querySelector(".current") : null;
    // Der Bereich zum Ändern des Endes bleibt direkt am Eintrag, "Beenden" folgt darunter.
    const anchor = running?.nextElementSibling?.classList.contains("panel") ? running.nextElementSibling : running;
    if (anchor && anchor.nextElementSibling !== el.end) anchor.after(el.end);
    // Unbegrenzt hat wie in Loxone kein "Beenden", zurück geht es über "Nach Zeitplan".
    el.end.hidden = !overridden || manual;
    // "Manuell" hat keinen eigenen Eintrag: Knopf ans Ende.
    if (overridden && !running) el.presets.append(el.end);
    const until = overridden && !manual ? formatUntil(attr.override_until, language, t.until) : "";
    el.until.textContent = until;
    el.until.hidden = !until || !el.menu.hidden || !el.presets.hidden || !el.comfort.hidden;

    // Wie in Loxone: bei "Aus" keine Solltemperatur.
    // Bei offener Liste ebenfalls ausblenden, damit nie zwei Temperaturen zugleich zu sehen sind.
    // Zeilen ohne Attribut (ältere PyLoxone-Version) bleiben ausgeblendet.
    let shown = 0;
    for (const setting of this._temperatureRows) {
      const value = this._temperature(setting);
      setting.row.hidden = !isNumber(value);
      if (!setting.row.hidden) shown += 1;
      setting.row.querySelector(".value").textContent = `${format(value, language)}°`;
      const open = this._tile === setting.attribute;
      setting.row.classList.toggle("open", open);
      setting.row.querySelector(".head").setAttribute("aria-expanded", String(open));
      setting.row.querySelector(".controls").hidden = !open;
      const offset = setting.row.querySelector(".offset");
      offset.hidden = !open || !setting.sign;
      if (!offset.hidden) {
        const sign = setting.sign > 0 ? "+" : "−";
        offset.textContent = `${t.offset}: ${sign}${format(this._setting(setting.attribute), language)}°`;
      }
    }
    el.comfortToggle.hidden = !available || !shown;
    if (el.comfortToggle.hidden) el.comfort.hidden = true;
    const listOpen = !el.menu.hidden || !el.presets.hidden || !el.comfort.hidden;
    el.historyBox.hidden = listOpen;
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
