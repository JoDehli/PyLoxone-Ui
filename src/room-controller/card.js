import { CARD, MENU, MODES, OPERATING_NAMES, PRESETS, isManual, presetLabel, reported, statusKey } from "./constants.js";
import { endTimeMethods } from "./end-time.js";
import { CONTENT, STYLE } from "./styles.js";
import { temperatureMethods } from "./temperatures.js";
import { formatUntil } from "./time.js";
import { ActivityLog } from "../shared/activity-log.js";
import { ControlNotes } from "../shared/notes.js";
import { LoxoneCard } from "../shared/card.js";
import { format, isNumber } from "../shared/format.js";

export class LoxoneRaumregelung extends LoxoneCard {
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
      this._notes.reset();
    }
    this._update();
  }

  _onHass(hass) {
    if (this._history) this._history.hass = hass;
  }

  _onDialogOpen() {
    this._loadHistory();
    this._notes.load(this._hass, this._config.entity);
  }

  // Beim nächsten Öffnen beginnt die Ansicht wieder ohne aufgeklappte Listen.
  _onDialogClose() {
    this._sendTemperatures();
    this._tile = null;
    this._el.comfort.hidden = true;
    this._el.menu.hidden = true;
    this._el.presets.hidden = true;
    this._closePanels();
    this._log.reset();
    this._update();
  }

  _reported(key, actual, expected) {
    return reported(key, actual, expected);
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    this._el = {
      name: $(".name"), status: $(".status"), actual: $(".actual"), int: $(".int"), dec: $(".dec"),
      mode: $(".mode"), modeIcon: $(".mode ha-icon"), modeLabel: $(".mode span"),
      menu: $(".modes"), preset: $(".preset"), presetIcon: $(".preset ha-icon"),
      presetLabel: $(".preset span"), presets: $(".presets"), until: $(".until"), setpoint: $(".setpoint"), target: $(".target"),
      minus: $(".minus"), plus: $(".plus"), 
      sensors: $(".sensors"), comfortToggle: $(".comfort-toggle"), comfort: $(".comfort"), historyBox: $(".history"),
    };
    this._changed = {};
    this._log = new ActivityLog();
    // Wie in Loxone steht der Hinweis direkt unter dem Raumnamen.
    this._notes = new ControlNotes();
    $(".name").after(this._notes.element);
    this._el.historyBox.after(this._log.element);
    this.shadowRoot.append(this._log.dialog);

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
        ["set_operating_mode", { mode: OPERATING_NAMES[mode] }],
      ]);
      button.dataset.mode = mode;
    }

    // Aus einer manuellen Betriebsart führt wie in Loxone "Auto" zurück, sonst stopOverride.
    const schedule = () => {
      const ended = { active_mode: null, override_until: null };
      return isManual(Number(this._attributes().operating_mode))
        ? ["setOperatingMode/0", { operating_mode: 0, ...ended }, ["return_to_schedule", {}]]
        : ["stopOverride", ended, ["return_to_schedule", {}]];
    };
    this._addEntry(this._el.presets, "mdi:calendar", "schedule", schedule).dataset.preset = "schedule";
    this._panels = [];
    for (const preset of PRESETS) this._addPreset(preset);
    this._addFixedSetpoint();
    this._el.end = this._addEndButton();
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
    this._act(
      "step_temperature",
      { step: delta },
      `${delta > 0 ? "increase" : "decrease"}temperature/${Math.abs(delta).toFixed(6)}`,
      expected
    );
    this._update();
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

  _update() {
    if (!this._hass || !this._config) return;
    const el = this._el;
    const t = this._translate();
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
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = listOpen || !available;
    el.setpoint.hidden = !available || operating === -1 || listOpen;
    // Bei Heizen und Kühlen zugleich liefert die Entity zwei Grenzen statt eines Sollwerts.
    const target = attr.temperature ?? (cooling ? attr.target_temp_high : attr.target_temp_low);
    el.target.textContent = `${format(target, language)}°`;

    // In der Kachel ersetzt der Status (falls vorhanden) den Temperaturmodus, damit er nicht abgeschnitten wird.
    this._renderTile({
      colour,
      icon: mode.icon,
      title: el.name.textContent,
      state: available ? `${actual}° · ${t[mode.label]} · ${status || el.presetLabel.textContent}` : t[mode.label],
    });
  }
}

Object.assign(LoxoneRaumregelung.prototype, endTimeMethods, temperatureMethods);
