import { CARD, DEVICE_TYPE, formatValue, outputTexts } from "./constants.js";
import { SCHEDULE_PLAN } from "./schedule-plan.js";
import { CONTENT, STYLE } from "./styles.js";
import { ActivityLog } from "../shared/activity-log.js";
import { LoxoneCard } from "../shared/card.js";
import { isNumber } from "../shared/format.js";
import { node } from "../shared/node.js";
import { ControlNotes } from "../shared/notes.js";
import { ScheduleView, modeName } from "../shared/schedule.js";
import { DAY, formatMinutes, isSchedule, nowIn, segmentAt, segmentsOf } from "../shared/schedule-data.js";
import { QUICK, toInput } from "../shared/time.js";

const fill = (text, values) => text.replace(/{(\w+)}/g, (_, key) => values[key]);

export class LoxoneDaytimer extends LoxoneCard {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("sensor.") && hass.states[id].attributes.device_type === DEVICE_TYPE
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("sensor.")) {
      throw new Error("Please set the sensor entity of a Loxone schedule");
    }
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) {
      this._pending = {};
      this._notes.reset();
      this._schedule.reset();
      this._el.form.hidden = true;
    }
    this._update();
  }

  _onDialogOpen() {
    this._notes.load(this._hass, this._config.entity);
    // Moves the line of the current time even if nothing changes in Home Assistant.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._update(), 30000);
    this._update();
  }

  _onDialogClose() {
    clearInterval(this._timer);
    this._el.form.hidden = true;
    this._log.reset();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    this._el = {
      name: $(".name"), symbol: $(".symbol"), badge: $(".badge"), badgeIcon: $(".badge ha-icon"), status: $(".status"),
      day: $(".day"), bar: $(".day-bar"), dayName: $(".day-name"), running: $(".timer-running"),
      activate: $(".activate"), startTimer: $(".start-timer"), stopTimer: $(".stop-timer"),
      form: $(".timer-form"), output: $(".output"), number: $(".number"), numberInput: $(".number input"),
      endTime: $(".end-time"), until: $(".until-input"),
      defaultRow: $(".default-value"), defaultNumber: $(".default-number"),
    };
    const el = this._el;
    el.activate.addEventListener("click", () => {
      this._act("daytimer_activate", {}, undefined, { needs_activation: false });
      this._update();
    });
    el.stopTimer.addEventListener("click", () => {
      this._act("daytimer_stop_override", {}, undefined, { override_active: false, override_until: null });
      this._update();
    });
    el.startTimer.addEventListener("click", () => this._toggleForm());
    for (const button of el.output.children) {
      button.addEventListener("click", () => this._chooseOutput(button.dataset.value));
    }
    for (const button of el.form.querySelectorAll("[data-quick]")) {
      button.addEventListener("click", () => {
        el.until.value = toInput(QUICK[button.dataset.quick]());
        el.endTime.classList.remove("invalid");
      });
    }
    $(".timer-form .start").addEventListener("click", () => this._startTimer());

    this._notes = new ControlNotes();
    el.status.after(this._notes.element);
    this._schedule = new ScheduleView(SCHEDULE_PLAN);
    el.stopTimer.after(this._schedule.element);
    this._log = new ActivityLog();
    el.defaultRow.after(this._log.element);
    this.shadowRoot.append(this._schedule.dialog, this._log.dialog);
  }

  // Suggestions as in Loxone: on or 0, for one hour.
  _toggleForm() {
    const el = this._el;
    el.form.hidden = !el.form.hidden;
    if (!el.form.hidden) {
      this._chooseOutput("1");
      el.numberInput.value = "0";
      el.numberInput.classList.remove("invalid");
      el.until.min = toInput(new Date());
      el.until.value = toInput(QUICK.in1h());
      el.endTime.classList.remove("invalid");
    }
    this._update();
  }

  _chooseOutput(value) {
    this._output = value;
    for (const button of this._el.output.children) {
      button.setAttribute("aria-pressed", String(button.dataset.value === value));
    }
  }

  _startTimer() {
    const el = this._el;
    const analog = this._attributes().analog === true;
    const value = analog ? el.numberInput.valueAsNumber : Number(this._output);
    const until = new Date(el.until.value);
    const seconds = Math.round((until - Date.now()) / 1000);
    el.numberInput.classList.toggle("invalid", !isNumber(value));
    // NaN if the field is empty.
    el.endTime.classList.toggle("invalid", !(seconds > 0));
    if (!isNumber(value) || !(seconds > 0)) return;
    el.form.hidden = true;
    this._act("daytimer_start_override", { value, duration: { seconds } }, undefined, {
      override_active: true, override_until: until.toISOString(), value,
    });
    this._update();
  }

  _reported(key, actual, expected) {
    // The value is the state of the entity, not an attribute.
    if (key === "value") return this._value() === expected;
    // PyLoxone calculates the end from the remaining seconds.
    if (key === "override_until" && actual && expected) return Math.abs(new Date(actual) - new Date(expected)) < 5000;
    return super._reported(key, actual, expected);
  }

  // The reported output as a number, or null.
  _value() {
    const state = this._hass.states[this._config.entity]?.state;
    if (state === "on") return 1;
    if (state === "off") return 0;
    const value = Number.parseFloat(state);
    return isNumber(value) ? value : null;
  }

  // The day of the schedule that applies, and its current entry.
  _today(attr) {
    if (!isSchedule(attr.schedule)) return null;
    const now = nowIn(this._hass.config?.time_zone);
    // Normally Loxone says which mode applies; the weekday is only the fallback.
    const mode = attr.schedule.active_mode ?? attr.mode_id ?? now.mode;
    return { schedule: attr.schedule, mode, minute: now.minute, current: segmentAt(attr.schedule, mode, now.minute) };
  }

  // The texts of the web interface of Loxone.
  _statusText(attr, value, today, format, t) {
    const language = this._hass.locale?.language;
    if (attr.override_active) {
      const until = new Date(attr.override_until ?? "");
      if (Number.isNaN(until.getTime())) return value;
      const to = `${until.toLocaleDateString(language, { day: "numeric", month: "long" })} ` +
        until.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
      return fill(t.daytimerUntil, { value, to });
    }
    const current = today?.current;
    if (attr.needs_activation) {
      return attr.analog && isNumber(current?.value)
        ? fill(t.daytimerOnActivation, { value: format(current.value) }) : t.daytimerNeedsActivation;
    }
    if (!current) return value;
    const [from, to] = [current.from, current.to].map((minutes) => formatMinutes(minutes, language));
    if (attr.analog) return fill(t.daytimerFromTo, { value, from, to });
    // An activated entry applies since its activation, which is not known.
    return fill(current.need_activate ? t.daytimerUntil : t.daytimerSince, { value, from, to });
  }

  _renderDay({ schedule, mode, minute, current }, attr, t) {
    const parts = segmentsOf(schedule, mode).filter((segment) => !segment.isDefault).map((segment) => {
      const isCurrent = segment === current;
      const waiting = segment.need_activate && !(isCurrent && !attr.needs_activation);
      const part = node("span", `part ${waiting ? "locked" : "on"}`);
      part.classList.toggle("current", Boolean(isCurrent && !waiting));
      part.style.left = `${(segment.from / DAY) * 100}%`;
      part.style.width = `${((segment.to - segment.from) / DAY) * 100}%`;
      if (segment.need_activate) {
        const lock = node("span", "lock");
        const icon = document.createElement("ha-icon");
        icon.setAttribute("icon", waiting ? "mdi:lock-outline" : "mdi:lock-open-variant-outline");
        lock.append(icon);
        part.append(lock);
      }
      return part;
    });
    const line = node("span", "now-line");
    line.style.left = `${(minute / DAY) * 100}%`;
    this._el.bar.replaceChildren(...parts, line);
    this._el.dayName.textContent = modeName(schedule, mode, this._hass.locale?.language, "long", t);
  }

  _update() {
    if (!this._hass || !this._config || !this._el) return;
    const t = this._translate();
    const el = this._el;
    const entity = this._hass.states[this._config.entity];
    const available = !!entity && entity.state !== "unavailable";
    const attr = available ? this._attributes() : {};
    const number = isNumber(attr.value) ? attr.value : available ? this._value() : null;
    const name = this._config.name || entity?.attributes.friendly_name || this._config.entity;
    const labels = outputTexts(attr, t);
    const context = {
      language: this._hass.locale?.language, attributes: attr,
      precision: this._hass.entities?.[this._config.entity]?.display_precision,
    };
    const format = (value) => formatValue(value, context);
    const value = number === null ? t.unknown : attr.analog ? format(number) : labels[number ? 1 : 0];

    const running = available && attr.override_active === true;
    const locked = available && !running && attr.needs_activation === true;
    const today = this._today(attr);
    let state = value;
    if (!entity) state = t.unknown;
    else if (!available) state = t.unavailable;
    else if (running) state = `${t.daytimerRunning} · ${value}`;
    else if (locked) state = t.daytimerNeedsActivation;
    // As in Loxone: orange if something holds the output back, green if it is on. An analog output has no "off",
    // there an entry of the schedule counts.
    const active = attr.analog ? (today && !running ? !today.current?.isDefault : Boolean(number)) : number === 1;
    const colour = !available ? "" : locked ? "attention" : active ? "on" : running ? "attention" : "";
    this._renderTile({ colour, icon: running ? "mdi:timer-outline" : "mdi:calendar-clock", title: name, state });

    el.name.textContent = name;
    el.symbol.className = `symbol ${colour}`;
    el.badge.hidden = !running && !locked;
    el.badgeIcon.setAttribute("icon", running ? "mdi:timer-outline" : "mdi:lock-outline");
    el.status.textContent = available ? this._statusText(attr, value, today, format, t) : state;

    const can = (service) => available && Boolean(this._hass.services?.loxone?.[service]);
    // While a timer runs, the schedule does not apply and Loxone hides it.
    el.day.hidden = !today || running;
    if (!el.day.hidden) this._renderDay(today, attr, t);
    el.running.hidden = !running;
    el.activate.hidden = !locked || !can("daytimer_activate");
    el.startTimer.hidden = running || !can("daytimer_start_override");
    el.stopTimer.hidden = !running || !can("daytimer_stop_override");
    if (el.startTimer.hidden) el.form.hidden = true;
    el.startTimer.setAttribute("aria-expanded", String(!el.form.hidden));
    el.output.hidden = attr.analog === true;
    el.number.hidden = !el.output.hidden;
    for (const button of el.output.children) button.textContent = labels[button.dataset.value];

    this._schedule.update(this._hass, this._config.entity, available ? { ...attr, precision: context.precision } : undefined, t);
    this._schedule.element.hidden = !today;
    // Shown only: PyLoxone has no action to change it.
    el.defaultRow.hidden = !(attr.analog && isNumber(attr.schedule?.default?.value));
    if (!el.defaultRow.hidden) el.defaultNumber.textContent = format(attr.schedule.default.value);
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = !available;
  }
}
