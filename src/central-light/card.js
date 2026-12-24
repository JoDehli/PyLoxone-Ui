import { CARD, DEVICE_TYPE } from "./constants.js";
import { CONTENT, STYLE } from "./styles.js";
import { CARD as LIGHT_CARD } from "../light-controller/constants.js";
import { ActivityLog } from "../shared/activity-log.js";
import { LoxoneCard, PENDING_MS } from "../shared/card.js";
import { ControlNotes } from "../shared/notes.js";

const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export class LoxoneZentrallicht extends LoxoneCard {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("light.") && hass.states[id].attributes.device_type === DEVICE_TYPE
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("light.")) {
      throw new Error("Please set the light entity of a Loxone central light controller");
    }
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) {
      this._expected.clear();
      this._notes.reset();
    }
    this._update();
  }

  _onHass(hass) {
    if (this._child) this._child.hass = hass;
  }

  _onDialogOpen() {
    this._notes.load(this._hass, this._config.entity);
    this._update();
  }

  _onDialogClose() {
    this._log.reset();
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    this._el = {
      name: $(".name"), status: $(".status"), members: $(".members"), allOn: $(".all-on"), allOff: $(".all-off"),
    };
    // Gesendete, noch nicht gemeldete Zustände je Mitglied.
    this._expected = new Map();
    this._rows = new Map();
    this._el.allOn.addEventListener("click", () => this._switch(this._config.entity, this._members(), true));
    this._el.allOff.addEventListener("click", () => this._switch(this._config.entity, this._members(), false));
    this._notes = new ControlNotes();
    this._el.status.after(this._notes.element);
    this._log = new ActivityLog();
    this._el.members.after(this._log.element);
    this.shadowRoot.append(this._log.dialog);
  }

  _members() {
    const members = this._hass.states[this._config.entity]?.attributes.members;
    return Array.isArray(members) ? members : [];
  }

  // Gemeldeter Zustand, bis zur Bestätigung der erwartete.
  _isOn(member) {
    const expected = this._expected.get(member.uuid);
    if (!expected) return member.on;
    if (Date.now() >= expected.expires || member.on === expected.on) {
      this._expected.delete(member.uuid);
      return member.on;
    }
    return expected.on;
  }

  _switch(entity, members, on) {
    for (const member of members) this._expected.set(member.uuid, { on, expires: Date.now() + PENDING_MS });
    const call = this._hass.callService("light", on ? "turn_on" : "turn_off", {}, { entity_id: entity });
    call?.catch((error) => {
      for (const member of members) this._expected.delete(member.uuid);
      this._update();
      // Home Assistant zeigt die Meldung unten im Fenster.
      this.dispatchEvent(new CustomEvent("hass-notification", {
        detail: { message: error?.message ?? String(error) }, bubbles: true, composed: true,
      }));
    });
    setTimeout(() => this._update(), PENDING_MS + 100);
    this._update();
  }

  // Licht-Entity je Mitglied; deaktivierte Entities stehen nicht in den Zuständen.
  _entities() {
    const found = new Map();
    for (const [id, state] of Object.entries(this._hass.states)) {
      if (id.startsWith("light.") && id !== this._config.entity && state.attributes.uuid) {
        // Ein Regler meldet seine Stimmungen; Lichtkreise haben eine eigene uuid.
        found.set(state.attributes.uuid, { id, state });
      }
    }
    return found;
  }

  // Die Lichtregler-Karte ohne Kachel; für jedes Öffnen neu, damit nichts vom vorigen Raum bleibt.
  _openMember(entity, name) {
    this._child?.remove();
    const child = document.createElement(LIGHT_CARD);
    child.setAttribute("embedded", "");
    child.setConfig({ entity, name });
    child.hass = this._hass;
    this.shadowRoot.append(child);
    this._child = child;
    child.shadowRoot.querySelector("dialog").addEventListener("close", () => {
      child.remove();
      if (this._child === child) this._child = undefined;
    });
    child.openDialog();
  }

  _row(member) {
    const element = node("div", "member");
    const open = node("button", "member-name");
    open.setAttribute("aria-haspopup", "dialog");
    const text = node("div", "member-text");
    const label = node("span");
    const detail = node("span", "member-mood");
    text.append(label, detail);
    const icon = document.createElement("ha-icon");
    icon.setAttribute("icon", "mdi:chevron-right");
    open.append(text, icon);
    const toggle = node("button", "member-switch");
    toggle.setAttribute("role", "switch");
    element.append(open, toggle);
    const row = { element, open, label, detail, toggle };
    open.addEventListener("click", () => this._openMember(row.entity, row.member.name));
    // Unbekannt zählt als aus: der erste Tipp schaltet ein.
    toggle.addEventListener("click", () => this._switch(row.entity, [row.member], this._isOn(row.member) !== true));
    return row;
  }

  _renderMembers(members, available, t) {
    // Wie in Loxone alphabetisch.
    members = [...members].sort((a, b) => String(a.name).localeCompare(String(b.name), this._hass.locale?.language));
    const ids = members.map((member) => member.uuid).join();
    if (ids !== this._ids) {
      this._ids = ids;
      this._rows = new Map(members.map((member) => [member.uuid, this._row(member)]));
      this._el.members.replaceChildren(...[...this._rows.values()].map((row) => row.element));
    }
    const entities = this._entities();
    for (const member of members) {
      const row = this._rows.get(member.uuid);
      const entity = entities.get(member.uuid);
      const on = this._isOn(member);
      row.member = member;
      row.entity = entity?.id;
      // Unter dem Namen wie in Loxone Raum und Stimmung.
      const room = entity?.state.attributes.room;
      row.label.textContent = member.name;
      const attr = entity?.state.attributes ?? {};
      const moods = (attr.moods ?? []).filter((mood) => attr.active_moods?.includes(mood.id)).map((mood) => mood.name);
      // Solange der neue Zustand erwartet wird, passt die alte Stimmung nicht dazu.
      const mood = on !== member.on ? "" : moods.join(", ") || (on && attr.moods ? t.lightManual : "");
      row.detail.textContent = [room, mood].filter(Boolean).join(" · ");
      row.detail.hidden = !row.detail.textContent;
      const usable = !!entity && entity.state.state !== "unavailable";
      row.open.disabled = !usable;
      row.toggle.disabled = !usable || !available;
      row.toggle.setAttribute("aria-checked", String(on === true));
      row.toggle.setAttribute("aria-label", member.name);
      row.toggle.textContent = on === true ? t.lightOn : on === false ? t.off : t.unknown;
    }
  }

  _update() {
    if (!this._hass || !this._config || !this._el) return;
    const t = this._translate();
    const entity = this._hass.states[this._config.entity];
    const available = !!entity && entity.state !== "unavailable";
    const attr = available ? entity.attributes : {};
    const name = this._config.name || attr.friendly_name || this._config.entity;
    const members = available ? this._members() : [];

    const states = members.map((member) => this._isOn(member));
    const lit = states.filter((on) => on === true).length;
    const unknown = states.filter((on) => on !== true && on !== false).length;
    let state;
    if (!entity) state = t.unknown;
    else if (!available) state = t.unavailable;
    else if (unknown === members.length) state = t.unknown;
    else if (!lit && !unknown) state = t.centralAllAreOff;
    else {
      state = t.centralOn.replace("{on}", lit).replace("{all}", members.length);
      if (unknown) state += `, ${t.centralUnknown.replace("{}", unknown)}`;
    }
    const on = available && (lit > 0 || entity.state === "on");
    this._renderTile({ colour: on ? "on" : "", icon: on ? "mdi:lightbulb-group" : "mdi:lightbulb-group-outline", title: name, state });

    const el = this._el;
    el.name.textContent = name;
    el.status.textContent = state;
    el.allOn.disabled = el.allOff.disabled = !available;
    // Die Zeilen nur bei offenem Fenster: hass ändert sich laufend.
    if (this._dialog.open) this._renderMembers(members, available, t);
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = !available;
  }
}
