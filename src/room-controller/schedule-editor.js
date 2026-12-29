// The form for one entry of the schedule. As in Loxone, the days are chosen in the entry and saving sends
// it at once. Unlike Loxone, the form says beforehand which other entries get shorter: deleting the new
// entry later does not bring them back.
import { DAY, changeEntry, describe, formatRange, modesWith, toAction } from "./schedule-data.js";
import { format, isNumber } from "../shared/format.js";
import { node } from "../shared/node.js";

const FIXED = { temperature_mode: "fixed" };
// The choices of Loxone in its order.
const CHOICES = [
  { label: "eco", kind: "eco", value: { temperature_mode: "eco" } },
  { label: "comfort", kind: "comfort", value: { temperature_mode: "comfort" } },
  { label: "protection", kind: "protection", value: { temperature_mode: "building_protection" } },
  { label: "fixed", kind: "fixed", value: { ...FIXED, heating: true, cooling: true } },
  { label: "scheduleFixedCooling", kind: "fixed", value: { ...FIXED, heating: false, cooling: true } },
  { label: "scheduleFixedHeating", kind: "fixed", value: { ...FIXED, heating: true, cooling: false } },
];

const toInput = (minutes) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const fromInput = (value) => {
  const [hours, minutes] = value.split(":").map(Number);
  return value ? hours * 60 + minutes : NaN;
};

export class EntryEditor {
  // onDone is called when the form is finished.
  constructor(onDone) {
    this.element = node("div", "schedule-editor");
    this._onDone = onDone;
  }

  // context: { hass, entity, schedule, t, limits, modes: [{ id, short, long }] }
  open(context, entry, mode, isNew) {
    this._context = context;
    this._original = isNew ? null : entry;
    this._modes = new Set(isNew ? [mode] : modesWith(context.schedule, entry));
    this._originalModes = [...this._modes];
    this._draft = { ...entry };
    if (!isNumber(this._draft.temperature)) this._draft.temperature = 22;
    this._allDay = entry.from === 0 && entry.to === DAY;
    if (this._allDay) Object.assign(this._draft, { from: 360, to: 1320 });
    this._saving = false;
    this._error = "";
    // Tells an answer that belongs to a form closed in the meantime from one for this form.
    this._session = {};
    this._build();
    this._refresh();
  }

  update(context) {
    this._context = context;
    this._refresh();
  }

  _build() {
    const { t, modes } = this._context;
    const change = (action) => () => {
      action();
      this._error = "";
      this._refresh();
    };
    const button = (className, text, action) => {
      const element = node("button", className, text);
      element.addEventListener("click", action);
      return element;
    };
    const row = (label, input) => {
      const element = node("label", "row");
      element.append(node("span", "", label), input);
      return element;
    };
    const checkbox = (checked, action) => {
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked;
      input.addEventListener("change", change(() => action(input.checked)));
      return input;
    };
    const time = (key) => {
      const input = document.createElement("input");
      input.type = "time";
      input.required = true;
      input.value = toInput(this._draft[key]);
      input.addEventListener("input", change(() => {
        const minutes = fromInput(input.value);
        // Midnight as the end is the end of the day.
        this._draft[key] = key === "to" && minutes === 0 ? DAY : minutes;
      }));
      return input;
    };
    const step = (delta) => change(() => {
      const { min, max } = this._context.limits;
      this._draft.temperature = Math.min(max, Math.max(min, this._draft.temperature + delta));
    });

    this._kinds = CHOICES.map(({ label, kind, value }) => {
      const element = button("choice", "", change(() => Object.assign(this._draft, value)));
      element.append(node("span", `colour kind-${kind}`), node("span", "", t[label]));
      return { element, value };
    });
    const kinds = node("div", "choices");
    kinds.append(...this._kinds.map(({ element }) => element));

    this._setpoint = node("div", "setpoint");
    const colder = button("minus", "−", step(-0.5));
    const warmer = button("plus", "+", step(0.5));
    colder.setAttribute("aria-label", t.colder);
    warmer.setAttribute("aria-label", t.warmer);
    this._target = node("div", "target");
    this._setpoint.append(colder, this._target, warmer);

    this._days = modes.map(({ id, short, long }) => {
      const element = button(id >= 3 && id <= 9 ? "chip" : "chip special", short, change(() => {
        if (!this._modes.delete(id)) this._modes.add(id);
      }));
      element.setAttribute("aria-label", long);
      return { element, id };
    });
    const days = node("div", "chips");
    days.append(...this._days.map(({ element }) => element));

    this._times = [row(t.scheduleBegin, time("from")), row(t.end, time("to"))];
    this._notice = node("div", "schedule-notice");
    this._notice.setAttribute("role", "status");
    this._remove = button("delete", t.scheduleDelete, () => this._send(null));
    this._remove.hidden = !this._original;
    this._save = button("save", t.scheduleSave, () => this._send(this._entry()));
    const actions = node("div", "schedule-actions");
    actions.append(this._remove, this._save);

    this._fields = node("fieldset", "");
    this._fields.append(
      kinds, this._setpoint, node("div", "schedule-hint", t.scheduleDays), days,
      row(t.scheduleAllDay, checkbox(this._allDay, (checked) => (this._allDay = checked))), ...this._times,
      row(t.scheduleActivate, checkbox(Boolean(this._draft.need_activate), (checked) => (this._draft.need_activate = checked)))
    );
    this.element.replaceChildren(this._fields, this._notice, actions);
  }

  _entry() {
    return { ...this._draft, ...(this._allDay ? { from: 0, to: DAY } : {}) };
  }

  _refresh() {
    const { t, hass, schedule } = this._context;
    const language = hass.locale?.language;
    const draft = this._draft;
    for (const { element, value } of this._kinds) {
      const chosen = Object.entries(value).every(([key, expected]) => draft[key] === expected);
      element.setAttribute("aria-pressed", String(chosen));
    }
    // A temperature mode this card does not know can be replaced, but not sent.
    const known = CHOICES.some(({ value }) => value.temperature_mode === draft.temperature_mode);
    this._setpoint.hidden = draft.temperature_mode !== "fixed";
    this._target.textContent = `${format(draft.temperature, language)}°`;
    for (const { element, id } of this._days) element.setAttribute("aria-pressed", String(this._modes.has(id)));
    for (const row of this._times) row.hidden = this._allDay;

    const entry = this._entry();
    // Somebody else changed this entry: saving would bring back what is gone.
    const current = this._original ? modesWith(schedule, this._original) : [];
    const gone = this._originalModes.some((mode) => this._original && !current.includes(mode));
    let problem = "";
    if (gone) problem = t.scheduleChanged;
    else if (!this._modes.size) problem = t.scheduleNoDay;
    else if (!(entry.to > entry.from)) problem = t.scheduleOrder;
    // While saving, the new schedule can arrive before the answer.
    if (!this._saving) {
      this._notice.classList.toggle("error", Boolean(this._error || problem));
      const cuts = problem ? [] : this._cuts(entry, language);
      const lines = this._error ? [this._error] : problem ? [problem] : cuts.length ? [t.scheduleOverlap, ...cuts] : [];
      this._notice.replaceChildren(...lines.map((line) => node("div", "", line)));
      this._notice.hidden = !lines.length;
    }
    this._fields.disabled = this._saving;
    this._save.textContent = this._saving ? t.scheduleSaving : t.scheduleSave;
    this._save.disabled = this._saving || Boolean(problem) || !known;
    this._remove.disabled = this._saving || gone;
  }

  // "Mo, Di: Comfort 06:00 – 22:00 → 06:00 – 19:00", the same change of several days in one line.
  _cuts(entry, language) {
    const { t, schedule, modes } = this._context;
    const days = new Map();
    for (const { mode, cuts } of changeEntry(schedule, this._original, entry, [...this._modes])) {
      for (const { entry: other, parts } of cuts) {
        const rest = parts.length ? parts.map((part) => formatRange(part, language, t)).join(", ") : t.scheduleRemoved;
        const text = `${describe(other, language, t)} ${formatRange(other, language, t)} → ${rest}`;
        days.set(text, [...(days.get(text) ?? []), mode]);
      }
    }
    return [...days].map(([text, ids]) =>
      `${modes.filter(({ id }) => ids.includes(id)).map(({ short }) => short).join(", ")}: ${text}`);
  }

  // Sends all changed days in one action; entry is null to delete.
  async _send(entry) {
    const { hass, entity, schedule } = this._context;
    const session = this._session;
    const days = changeEntry(schedule, this._original, entry, [...this._modes])
      .map(({ mode, entries }) => ({ mode, entries: entries.map(toAction) }));
    this._saving = true;
    this._error = "";
    this._refresh();
    try {
      // Returns once the Miniserver has confirmed the new schedule.
      await hass.callService("loxone", "set_schedule", { days }, { entity_id: entity });
      if (session === this._session) this._onDone();
    } catch (error) {
      if (session !== this._session) return;
      this._saving = false;
      this._error = `${this._context.t.scheduleNotSaved}: ${error?.message ?? error}`;
      this._refresh();
    }
  }

  // The form is no longer shown; a late answer must not touch the next one.
  close() {
    this._session = null;
  }
}
