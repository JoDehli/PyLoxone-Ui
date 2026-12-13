// Das Aktivitätsprotokoll eines Bausteins wie in Loxone, für jede Karte verwendbar.
// Braucht die Aktion loxone.get_control_history; ohne sie bleibt der Knopf ausgeblendet.
import { textSpan } from "./format.js";

const node = (tag, className, text) => {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text ?? "";
  return element;
};

export class ActivityLog {
  constructor() {
    this.element = node("div", "log");
    this._toggle = node("button", "log-toggle");
    this._toggle.append(textSpan("activityLog"));
    this._toggle.setAttribute("aria-expanded", "false");
    this._list = node("div", "log-list");
    this._list.hidden = true;
    this._toggle.addEventListener("click", () => (this._list.hidden ? this._open() : this.reset()));
    this.element.append(this._toggle, this._list);
    this._request = 0;
  }

  update(hass, entity, t) {
    if (entity !== this._entity) this.reset();
    this._hass = hass;
    this._entity = entity;
    this._texts = t;
    this.element.toggleAttribute("data-unsupported", !hass.services?.loxone?.get_control_history);
  }

  // Zugeklappt; eine noch laufende Abfrage wird verworfen.
  reset() {
    this._request += 1;
    this._list.hidden = true;
    this._list.replaceChildren();
    this._toggle.setAttribute("aria-expanded", "false");
  }

  // Bei jedem Öffnen neu geholt.
  async _open() {
    const request = ++this._request;
    this._list.hidden = false;
    this._toggle.setAttribute("aria-expanded", "true");
    this._message("loading");
    try {
      const result = await this._hass.callService(
        "loxone", "get_control_history", { device: this._entity }, undefined, false, true
      );
      if (request === this._request) this._render(result.response.entries);
    } catch {
      if (request === this._request) this._message("activityLogError");
    }
  }

  _message(key) {
    this._list.replaceChildren(node("div", "log-message", this._texts[key]));
  }

  // Neueste zuerst, nach Tagen gruppiert. Die Texte kommen in der Sprache des Miniservers.
  _render(entries) {
    if (!entries?.length) return this._message("activityLogEmpty");
    const language = this._hass.locale?.language;
    let day;
    const nodes = [];
    for (const entry of [...entries].reverse()) {
      const date = new Date(entry.ts * 1000); // Unixzeit
      const heading = date.toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" });
      if (heading !== day) nodes.push(node("div", "log-day", (day = heading)));
      const body = node("div", "log-body");
      body.append(node("div", "log-what", entry.trigger ? `${entry.what} · ${entry.trigger}` : entry.what));
      for (const impact of entry.impacts ?? []) body.append(node("div", "log-impact", impact));
      const row = node("div", "log-entry");
      row.append(node("time", "log-time", date.toLocaleTimeString(language)), body);
      nodes.push(row);
    }
    this._list.replaceChildren(...nodes);
  }
}
