// A weekly schedule in its own dialog: the week, one day in detail, and one entry to edit.
// Needs the attribute "schedule" of PyLoxone; without it the button stays hidden. Editing needs the
// action of the plan; without it the schedule is read only.
// Unlike in Loxone the days are rows instead of columns, so that the week fits on a phone.
import { DAY, WEEKDAYS, formatRange, isSchedule, nowIn, segmentsOf } from "./schedule-data.js";
import { EntryEditor } from "./schedule-editor.js";
import { textSpan } from "./format.js";
import { node } from "./node.js";

// Name of a weekday in the language of the user; 2024-01-01 was a Monday.
const weekdayName = (mode, language, weekday) =>
  new Date(Date.UTC(2024, 0, mode - 2)).toLocaleDateString(language, { weekday, timeZone: "UTC" });

export const modeName = (schedule, mode, language, style, t) => {
  if (WEEKDAYS.includes(mode)) return weekdayName(mode, language, style);
  const known = [...schedule.modes, ...(schedule.other_modes ?? [])].find(({ id }) => id === mode);
  return known?.name ?? `${t.operatingMode} ${mode}`;
};

// `plan` holds what differs between the controls. An entry is { mode, from, to, need_activate } plus the
// values of the control; `context` is what _context returns.
//   action                         PyLoxone action that saves whole days
//   activate                       text for need_activate in the form
//   sameValue(a, b)                do two entries set the same?
//   describe(entry, context)       in words
//   kind(entry)                    colour, a class "kind-..."
//   label(entry, context)          short text in the bar, or ""
//   legend(schedule, context)      [{ entry, label }], entry only for its colour
//   suggest(schedule)              values of a new entry
//   toAction(entry)                as the action expects it
//   fields(draft, change, context) input of the values: { elements, refresh(context), valid() }
export class ScheduleView {
  constructor(plan) {
    this._plan = plan;
    this.element = node("button", "schedule-toggle");
    this.element.append(textSpan("scheduleTitle"));
    this.element.setAttribute("aria-haspopup", "dialog");
    this.element.addEventListener("click", () => this.open());

    this.dialog = node("dialog", "schedule-dialog");
    const close = node("button", "close", "✕");
    close.dataset.aria = "close";
    close.addEventListener("click", () => this.dialog.close());
    this._back = node("button", "close back", "‹");
    this._back.dataset.aria = "back";
    this._back.addEventListener("click", () => (this._editing ? this._finish() : this._show(null)));
    this._name = node("div", "name");
    this._content = node("div", "schedule");
    this.dialog.append(close, this._back, this._name, this._content);
    // A click on the dimmed backdrop hits the dialog itself.
    this.dialog.addEventListener("click", (event) => {
      const box = this.dialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      // Not while editing: a tap beside the form would lose the input.
      if (event.target === this.dialog && outside && !this._editing) this.dialog.close();
    });
    // Escape leaves the form first, then the dialog.
    this.dialog.addEventListener("cancel", (event) => {
      if (!this._editing) return;
      event.preventDefault();
      this._finish();
    });
    this.dialog.addEventListener("close", () => {
      clearInterval(this._timer);
      this._editing = false;
      this._editor.close();
    });
    this._editor = new EntryEditor(plan, () => this._finish());
    this._editing = false;
    this._mode = null;
  }

  update(hass, entity, attributes, t) {
    const schedule = attributes?.schedule;
    this._hass = hass;
    this._entity = entity;
    this._attributes = attributes ?? {};
    this._texts = t;
    this._schedule = isSchedule(schedule) ? schedule : null;
    if (!this._schedule) this.reset();
    else if (this.dialog.open) this._render();
  }

  reset() {
    if (this.dialog.open) this.dialog.close();
  }

  open() {
    if (!this._schedule || this.dialog.open) return;
    this._mode = null;
    this._key = undefined;
    this.dialog.showModal();
    this._render();
    // Moves the line of the current time even if nothing changes in Home Assistant.
    clearInterval(this._timer);
    this._timer = setInterval(() => this._render(), 30000);
  }

  // `mode`: the operating mode to show in detail, or null for the week.
  _show(mode) {
    const previous = this._mode;
    this._mode = mode;
    this._render();
    this.dialog.scrollTop = 0;
    // The keyboard focus follows into the day and back to its row.
    if (mode !== null) this._back.focus();
    else this._content.querySelector(`[data-mode="${previous}"]`)?.focus();
  }

  // Drawn again only if something changed, so that the focus and the scroll position stay.
  _render() {
    const schedule = this._schedule;
    const language = this._hass.locale?.language;
    const now = nowIn(this._hass.config?.time_zone);
    // Normally Loxone says which mode applies; the weekday is only the fallback.
    const active = schedule.active_mode ?? now.mode;
    if (this._editing) {
      this._editor.update(this._context());
      return;
    }
    const special = this._special();
    if (this._mode !== null && ![...WEEKDAYS, ...special].includes(this._mode)) this._mode = null;

    const key = JSON.stringify([schedule, language, this._mode, active, this._texts.scheduleTitle, this._editable(),
      this._attributes.text_on, this._attributes.text_off, this._attributes.precision]);
    if (key !== this._key) {
      this._key = key;
      this._back.hidden = this._mode === null;
      this._name.textContent = this._mode === null ? this._texts.scheduleTitle : this._nameOf(this._mode, "long");
      this._content.replaceChildren(
        ...(this._mode === null ? this._week(special, active) : this._day(this._mode, active, language))
      );
    }
    for (const line of this._content.querySelectorAll(".now-line")) line.style.left = `${(now.minute / DAY) * 100}%`;
  }

  // Operating modes in use beside the weekdays, by priority.
  _special() {
    const { modes, entries } = this._schedule;
    const used = [...modes.map(({ id }) => id), ...entries.map(({ mode }) => mode)];
    return [...new Set(used)].filter((mode) => !WEEKDAYS.includes(mode));
  }

  _nameOf(mode, style) {
    return modeName(this._schedule, mode, this._hass.locale?.language, style, this._texts);
  }

  _editable() {
    return Boolean(this._hass.services?.loxone?.[this._plan.action]);
  }

  _context() {
    const modes = [...WEEKDAYS, ...this._special()]
      .map((id) => ({ id, short: this._nameOf(id, "short"), long: this._nameOf(id, "long") }));
    return {
      hass: this._hass, entity: this._entity, attributes: this._attributes, schedule: this._schedule,
      t: this._texts, language: this._hass.locale?.language, modes,
    };
  }

  _edit(entry, isNew) {
    this._editing = true;
    this._from = entry.from;
    this._editor.open(this._context(), entry, this._mode, isNew);
    this._back.hidden = false;
    this._name.textContent = this._texts[isNew ? "scheduleNew" : "scheduleEdit"];
    this._content.replaceChildren(this._editor.element);
    this.dialog.scrollTop = 0;
    this._back.focus();
  }

  // From the form back to the day.
  _finish() {
    this._editing = false;
    this._editor.close();
    this._key = undefined;
    this._render();
    (this._content.querySelector(`[data-from="${this._from}"]`) ?? this._back).focus();
  }

  // Suggestion for a new entry: an hour from now on, rounded to 5 minutes.
  _add() {
    const { minute } = nowIn(this._hass.config?.time_zone);
    const from = Math.min(DAY - 60, Math.ceil(minute / 5) * 5);
    this._edit(this._suggest({ from, to: from + 60 }), true);
  }

  _suggest({ from, to }) {
    return { from, to, ...this._plan.suggest(this._schedule) };
  }

  _week(special, active) {
    const row = (mode) => {
      const button = node("button", "schedule-row");
      button.dataset.mode = mode;
      button.classList.toggle("active", mode === active);
      if (mode === active) button.setAttribute("aria-current", "true");
      const name = node("span", "schedule-name", this._nameOf(mode, "short"));
      name.title = this._nameOf(mode, "long");
      button.append(name, this._bar(mode, active), node("span", "chevron", "›"));
      button.setAttribute("aria-label", this._nameOf(mode, "long"));
      button.addEventListener("click", () => this._show(mode));
      return button;
    };
    const axis = node("div", "schedule-row axis-row");
    axis.append(node("span", "schedule-name"), this._axis(), node("span", "chevron"));
    const nodes = [axis, ...WEEKDAYS.map(row)];
    if (special.length) nodes.push(node("div", "schedule-hint", this._texts.scheduleSpecial), ...special.map(row));
    nodes.push(this._legend());
    return nodes;
  }

  _day(mode, active, language) {
    const nodes = [this._bar(mode, active), this._axis()];
    const editable = this._editable();
    const context = this._context();
    for (const segment of segmentsOf(this._schedule, mode)) {
      const row = node(editable ? "button" : "div", "schedule-entry");
      row.classList.toggle("default", Boolean(segment.isDefault));
      const text = node("span", "schedule-text");
      text.append(
        node("span", "schedule-kind", this._plan.describe(segment, context)),
        node("span", "schedule-time", formatRange(segment, language, this._texts))
      );
      row.append(this._colour("span", segment), text);
      if (editable) {
        row.dataset.from = segment.from;
        row.append(node("span", "chevron", "›"));
        // A tap on a gap adds an entry that fills it.
        row.addEventListener("click", () =>
          segment.isDefault ? this._edit(this._suggest(segment), true) : this._edit(segment, false));
      }
      nodes.push(row);
    }
    if (editable) {
      const add = node("button", "schedule-add", `+ ${this._texts.scheduleNew}`);
      add.addEventListener("click", () => this._add());
      nodes.push(add);
    }
    return nodes;
  }

  _colour(tag, segment) {
    return node(tag, `colour kind-${this._plan.kind(segment)}`);
  }

  _bar(mode, active) {
    const track = node("span", "schedule-track");
    const bar = node("span", "schedule-bar");
    const context = this._context();
    for (const segment of segmentsOf(this._schedule, mode)) {
      const part = this._colour("span", segment);
      part.style.left = `${(segment.from / DAY) * 100}%`;
      part.style.width = `${((segment.to - segment.from) / DAY) * 100}%`;
      // Below three hours the text would not fit.
      if (segment.to - segment.from >= 180) part.textContent = this._plan.label(segment, context);
      bar.append(part);
    }
    track.append(bar);
    if (mode === active) track.append(node("span", "now-line"));
    return track;
  }

  _axis() {
    const axis = node("span", "schedule-axis");
    axis.append(...[0, 6, 12, 18, 24].map((hour) => node("span", "", hour)));
    return axis;
  }

  _legend() {
    const legend = node("div", "schedule-legend");
    for (const { entry, label } of this._plan.legend(this._schedule, this._context())) {
      const item = node("span", "");
      item.append(this._colour("span", entry), label);
      legend.append(item);
    }
    return legend;
  }
}
