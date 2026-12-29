import { CARD, MENU, MODES, OPERATING_NAMES, PRESETS, isManual, presetLabel, reported, statusKey } from "./constants.js";
import { endTimeMethods } from "./end-time.js";
import { isSchedule } from "./schedule-data.js";
import { ScheduleView } from "./schedule.js";
import { CONTENT, STYLE } from "./styles.js";
import { temperatureMethods } from "./temperatures.js";
import { formatUntil } from "./time.js";
import { ActivityLog } from "../shared/activity-log.js";
import { ControlNotes } from "../shared/notes.js";
import { LoxoneCard } from "../shared/card.js";
import { format, isNumber, textSpan } from "../shared/format.js";
import { node } from "../shared/node.js";

export class LoxoneRoomController extends LoxoneCard {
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

  // The next time it opens, the view starts without expanded lists again.
  _onDialogClose() {
    this._sendTemperatures();
    this._tile = null;
    this._el.comfort.hidden = true;
    this._el.menu.hidden = true;
    this._el.presets.hidden = true;
    this._closePanels();
    this._log.reset();
    this._schedule.reset();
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
    this._schedule = new ScheduleView();
    this._el.comfortToggle.after(this._schedule.element);
    this.shadowRoot.append(this._schedule.dialog);
    this._log = new ActivityLog();
    // As in Loxone, the note is directly below the room name.
    this._notes = new ControlNotes();
    $(".name").after(this._notes.element);
    this._el.historyBox.after(this._log.element);
    this.shadowRoot.append(this._log.dialog);

    // Only one list open at a time.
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
        // Leaving a manual operating mode also ends its setpoint.
        isManual(Number(this._attributes().operating_mode))
          ? { operating_mode: mode, active_mode: null, override_until: null }
          : { operating_mode: mode },
        ["set_operating_mode", { mode: OPERATING_NAMES[mode] }],
      ]);
      button.dataset.mode = mode;
    }

    // As in Loxone, "Auto" leads back from a manual operating mode, otherwise stopOverride.
    const schedule = () => {
      const ended = { active_mode: null, override_until: null };
      return isManual(Number(this._attributes().operating_mode))
        ? ["setOperatingMode/0", { operating_mode: 0, ...ended }, ["return_to_schedule", {}]]
        : ["stopOverride", ended, ["return_to_schedule", {}]];
    };
    this._addEntry(this._el.presets, "mdi:calendar", "schedule", schedule).dataset.preset = "schedule";
    // "By schedule" is easily mistaken for the schedule itself, so it is offered here too. Switches nothing.
    this._el.viewSchedule = node("button", "view-schedule");
    this._el.viewSchedule.append(textSpan("scheduleView"), node("span", "chevron", "›"));
    this._el.viewSchedule.addEventListener("click", () => this._schedule.open());
    this._el.presets.append(this._el.viewSchedule);
    this._panels = [];
    for (const preset of PRESETS) this._addPreset(preset);
    this._addFixedSetpoint();
    this._el.end = this._addEndButton();
  }

  _step(delta) {
    const attr = this._attributes();
    const operating = Number(attr.operating_mode);
    // With heating and cooling at the same time there are two limits instead of one setpoint.
    let key = "temperature";
    if (!isNumber(attr.temperature)) {
      const cooling = [2, 5].includes(operating) || ([0, 3].includes(operating) && attr.hvac_action === "cooling");
      key = cooling ? "target_temp_high" : "target_temp_low";
    }
    const next = isNumber(attr[key]) ? attr[key] + delta : null;
    const expected = next === null ? undefined : { [key]: next };
    // Like Loxone always as a step, even for "Unlimited". In schedule mode the
    // Miniserver stores the comfort temperature with it.
    this._act(
      "step_temperature",
      { step: delta },
      `${delta > 0 ? "increase" : "decrease"}temperature/${Math.abs(delta).toFixed(6)}`,
      expected
    );
    this._update();
  }

  // The history card of Home Assistant, only created on first opening.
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
    // Whole degrees large, separator and decimal place small.
    const actual = format(attr.current_temperature, language);
    const split = actual.search(/[.,]/);
    el.int.textContent = split < 0 ? actual : actual.slice(0, split);
    el.dec.textContent = split < 0 ? "" : actual.slice(split);

    const status = available ? t[statusKey(attr)] ?? "" : "";
    el.status.textContent = status;
    el.status.hidden = !status;

    // Only present if a matching sensor is attached to the controller.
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
    // is_overridden is true for every overrideReason, for example also for "no heating available".
    // A mode is only chosen by the user with a running timer or as an (unlimited) fixed setpoint.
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
      // Time-limited modes do not exist in the manual operating modes.
      if (preset !== undefined && preset !== "schedule") button.disabled = manual && preset !== "fixed";
    }
    // If the override ends while its end is being changed, the area closes.
    for (const panel of this._panels) if (panel.dataset.change && !attr.override_until) panel.hidden = true;
    // A fixed setpoint needs an operating mode: not selectable when "Off".
    el.fixedEntry.disabled = operating === -1;
    if (operating === -1) this._closePanels();
    // As in Loxone, "End" is directly below the running mode.
    const running = overridden ? el.presets.querySelector(".current") : null;
    // The area for changing the end stays directly at the entry, "End" follows below.
    const anchor = running?.nextElementSibling?.classList.contains("panel") ? running.nextElementSibling : running;
    if (anchor && anchor.nextElementSibling !== el.end) anchor.after(el.end);
    // As in Loxone, unlimited has no "End"; "By schedule" leads back.
    el.end.hidden = !overridden || manual;
    // "Manual" has no entry of its own: button at the end.
    if (overridden && !running) el.presets.append(el.end);
    const until = overridden && !manual ? formatUntil(attr.override_until, language, t.until) : "";
    el.until.textContent = until;
    el.until.hidden = !until || !el.menu.hidden || !el.presets.hidden || !el.comfort.hidden;

    // As in Loxone: no target temperature when "Off".
    // Also hide it while a list is open, so that two temperatures are never visible at once.
    // Rows without an attribute (older PyLoxone version) stay hidden.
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
    this._schedule.update(this._hass, this._config.entity, available ? attr : undefined, t);
    const hasSchedule = available && isSchedule(attr.schedule);
    this._schedule.element.hidden = listOpen || !hasSchedule;
    el.viewSchedule.hidden = !hasSchedule;
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = listOpen || !available;
    el.setpoint.hidden = !available || operating === -1 || listOpen;
    // With heating and cooling at the same time the entity provides two limits instead of one setpoint.
    const target = attr.temperature ?? (cooling ? attr.target_temp_high : attr.target_temp_low);
    el.target.textContent = `${format(target, language)}°`;

    // In the tile the status (if present) replaces the temperature mode so that it is not cut off.
    this._renderTile({
      colour,
      icon: mode.icon,
      title: el.name.textContent,
      state: available ? `${actual}° · ${t[mode.label]} · ${status || el.presetLabel.textContent}` : t[mode.label],
    });
  }
}

Object.assign(LoxoneRoomController.prototype, endTimeMethods, temperatureMethods);
