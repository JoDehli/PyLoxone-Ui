import { CARD, DEVICE_TYPES, KINDS, kindOf, loxonePercent, stateText } from "./constants.js";
import { CONTENT, STYLE } from "./styles.js";
import { ActivityLog } from "../shared/activity-log.js";
import { LoxoneCard } from "../shared/card.js";
import { isNumber } from "../shared/format.js";
import { ControlNotes } from "../shared/notes.js";

// So lange gedrückt, gilt es als Halten.
const HOLD_MS = 300;

export class LoxoneBeschattung extends LoxoneCard {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("cover.") && DEVICE_TYPES.includes(hass.states[id].attributes.device_type)
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("cover.")) {
      throw new Error("Please set a cover entity of a Loxone blind or window");
    }
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) {
      this._pending = {};
      this._notes.reset();
    }
    this._update();
  }

  _onDialogOpen() {
    this._notes.load(this._hass, this._config.entity);
  }

  connectedCallback() {
    window.addEventListener("blur", this._onBlur ??= () => this._release?.());
  }

  disconnectedCallback() {
    window.removeEventListener("blur", this._onBlur);
    this._release?.();
  }

  _onDialogClose() {
    this._endHold();
    this._log.reset();
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    // Vier Griffe direkt auf der Kachel, damit man nicht erst das Fenster öffnen muss.
    // Eigene Klassennamen: die Kachel steht vor dem Fenster, $(".stop") fände sonst ihren Knopf.
    const actions = document.createElement("div");
    actions.className = "tile-actions";
    actions.innerHTML = `
      <button class="tile-shade" data-aria="coverShade"><ha-icon icon="mdi:blinds-horizontal"></ha-icon></button>
      <button class="tile-up"><ha-icon icon="mdi:arrow-up"></ha-icon></button>
      <button class="tile-stop" data-aria="coverStop"><ha-icon icon="mdi:stop"></ha-icon></button>
      <button class="tile-down"><ha-icon icon="mdi:arrow-down"></ha-icon></button>`;
    this.shadowRoot.querySelector("ha-card").append(actions);
    this._el = {
      name: $(".name"), autoLine: $(".auto-line"), info: $(".info"), locked: $(".locked"), status: $(".status"),
      steps: $(".steps"), stepUp: $(".step-up"), stepDown: $(".step-down"),
      fullUp: $(".full-up"), fullDown: $(".full-down"), stop: $(".stop"), shade: $(".shade"),
      auto: $(".auto"), position: $(".position"), tilt: $(".tilt"),
      tileActions: actions,
      tileShade: $(".tile-shade"), tileUp: $(".tile-up"),
      tileStop: $(".tile-stop"), tileDown: $(".tile-down"),
    };
    const el = this._el;
    // Die Griffe auf der Kachel machen dieselbe Fahrt wie die Knöpfe im Fenster.
    el.tileUp.addEventListener("click", () => this._cover("open_cover"));
    el.tileStop.addEventListener("click", () => this._cover("stop_cover"));
    el.tileDown.addEventListener("click", () => this._cover("close_cover"));
    el.tileShade.addEventListener("click", () => this._loxone("quick_shade"));
    this._holdable(el.stepUp, "open");
    this._holdable(el.stepDown, "close");
    // Wird die Seite verlassen, während jemand hält, wird angehalten.
    this._release = () => this._endHold();
    el.fullUp.addEventListener("click", () => this._cover("open_cover"));
    el.fullDown.addEventListener("click", () => this._cover("close_cover"));
    el.stop.addEventListener("click", () => this._cover("stop_cover"));
    el.shade.addEventListener("click", () => this._loxone("quick_shade"));
    el.auto.addEventListener("click", () => {
      const on = this._attributes().auto_state === "on";
      this._loxone(on ? "disable_sun_automation" : "enable_sun_automation", {}, { auto_state: on ? "off" : "on" });
      this._update();
    });
    // Gesendet wird erst beim Loslassen, umgerechnet in die Zählweise von Home Assistant.
    for (const [box, service, key] of [
      [el.position, "set_cover_position", "position"],
      [el.tilt, "set_cover_tilt_position", "tilt_position"],
    ]) {
      const slider = box.querySelector("input");
      slider.addEventListener("input", () => (box.querySelector(".value").textContent = `${slider.value} %`));
      slider.addEventListener("change", () => {
        const kind = box === el.tilt ? "blind" : this._kind;
        this._cover(service, { [key]: loxonePercent(kind, Number(slider.value)) });
      });
    }
    // Wie in Loxone steht der Hinweis zwischen Automatik und Stand.
    this._notes = new ControlNotes();
    el.info.after(this._notes.element);
    this._log = new ActivityLog();
    el.auto.after(this._log.element);
    this.shadowRoot.append(this._log.dialog);
  }

  // Wie in Loxone: ein Tipp sendet einen Impuls, gehalten fährt der Behang bis zum Loslassen.
  _holdable(button, direction) {
    const step = (action, entity) => this._call("loxone", "step_cover", { direction, action }, undefined, entity);
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || this._hold) return;
      button.setPointerCapture?.(event.pointerId);
      const hold = { entity: this._config.entity, step, started: false };
      hold.timer = setTimeout(() => {
        hold.started = true;
        step("start", hold.entity);
      }, HOLD_MS);
      this._hold = hold;
    });
    button.addEventListener("pointerup", () => this._endHold(true));
    for (const type of ["pointercancel", "lostpointercapture"]) button.addEventListener(type, () => this._endHold());
    button.addEventListener("contextmenu", (event) => event.preventDefault());
    // Über die Tastatur gibt es nur den Impuls.
    button.addEventListener("click", (event) => event.detail === 0 && step("pulse"));
  }

  // `tapped`: losgelassen (nicht abgebrochen), dann zählt ein kurzes Drücken als Tipp.
  _endHold(tapped = false) {
    const hold = this._hold;
    if (!hold) return;
    this._hold = undefined;
    clearTimeout(hold.timer);
    if (hold.started) hold.step("stop", hold.entity);
    else if (tapped) hold.step("pulse", hold.entity);
  }

  // Aktion von PyLoxone an diese Entity.
  _loxone(service, data = {}, expected) {
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + 8000 };
    }
    this._call("loxone", service, data, expected);
  }

  // Aktion von Home Assistant für Abdeckungen.
  _cover(service, data = {}) {
    this._call("cover", service, data);
  }

  _call(domain, service, data, expected, entity = this._config.entity) {
    const call = this._hass.callService(domain, service, data, { entity_id: entity });
    call?.catch((error) => {
      for (const key of Object.keys(expected ?? {})) delete this._pending[key];
      this._update();
      // Home Assistant zeigt die Meldung unten im Fenster.
      this.dispatchEvent(new CustomEvent("hass-notification", {
        detail: { message: error?.message ?? String(error) }, bubbles: true, composed: true,
      }));
    });
  }

  _renderSlider(box, value, available) {
    const slider = box.querySelector("input");
    slider.disabled = !available;
    // Während des Ziehens bleibt der Regler beim Finger.
    if (this.shadowRoot.activeElement === slider) return;
    slider.value = value;
    box.querySelector(".value").textContent = `${value} %`;
  }

  _update() {
    if (!this._hass || !this._config || !this._el) return;
    const t = this._translate();
    const entity = this._hass.states[this._config.entity];
    const available = !!entity && entity.state !== "unavailable";
    const attr = available ? this._attributes() : {};
    const name = this._config.name || attr.friendly_name || this._config.entity;
    const kind = kindOf(attr);
    const texts = KINDS[kind];
    this._kind = kind;
    const el = this._el;

    const position = isNumber(attr.current_position) ? loxonePercent(kind, attr.current_position) : null;
    const moving = ["opening", "closing"].includes(entity?.state) ? entity.state : null;
    let state = !entity ? t.unknown : !available ? t.unavailable : position === null ? t.unknown : stateText(t, kind, position, moving);
    // Bei Lamellen nennt Loxone die waagrechte Stellung mit.
    const tilt = kind === "blind" && isNumber(attr.current_tilt_position) ? loxonePercent(kind, attr.current_tilt_position) : null;
    if (available && !moving && tilt === 0) state += `, ${t.coverSlatsLevel}`;

    // Die Automatik gibt es nur bei Automatik-Jalousien; PyLoxone meldet sie als "on"/"off".
    const automatic = attr.auto_state !== undefined;
    const autoOn = attr.auto_state === "on";
    el.autoLine.textContent = automatic ? (autoOn ? t.coverAutoActive : t.coverAutoInactive) : "";
    el.autoLine.hidden = !automatic;
    el.info.textContent = attr.automatic_text || "";
    el.info.hidden = !attr.automatic_text;
    el.locked.textContent = attr.locked ? `${t.coverLocked}: ${attr.locked_reason}` : "";
    el.locked.hidden = !attr.locked;

    el.name.textContent = name;
    el.status.textContent = state;

    el.stepUp.textContent = t[texts.up];
    el.stepDown.textContent = t[texts.down];
    el.fullUp.textContent = t[texts.fullUp];
    el.fullDown.textContent = t[texts.fullDown];
    for (const row of [el.stepUp.parentElement, el.fullUp.parentElement]) row.style.direction = texts.closeFirst ? "rtl" : "";
    // Einen kurzen Schritt gibt es erst mit der Aktion von PyLoxone.
    el.steps.hidden = !this._hass.services?.loxone?.step_cover;
    for (const button of [el.stepUp, el.stepDown, el.stop, el.shade, el.auto, el.tileStop, el.tileShade]) button.disabled = !available;
    // Eine volle Fahrt, die nichts mehr bewirkt, wird ausgegraut: ganz oben kein Hoch, ganz unten kein Runter.
    // `position` zählt wie in Loxone, beim Fenster ist es der offene Anteil – dort also umgekehrt.
    // Unten schließt Runter noch offene Lamellen. Die kurzen Schritte bleiben frei, sie stellen die Lamellen.
    const slatsOpen = tilt !== null && tilt < 100;
    const canUp = position === null || (kind === "window" ? position < 100 : position > 0);
    const canDown = position === null || (kind === "window" ? position > 0 : position < 100 || slatsOpen);
    for (const button of [el.fullUp, el.tileUp]) button.disabled = !available || !canUp;
    for (const button of [el.fullDown, el.tileDown]) button.disabled = !available || !canDown;
    // Griffe auf der Kachel: abschaltbar über `actions: false`, Beschatten gibt es nur bei Jalousien.
    el.tileActions.hidden = this._config.actions === false;
    el.tileShade.hidden = attr.device_type !== "Jalousie";
    el.tileUp.setAttribute("aria-label", t[texts.up]);
    el.tileDown.setAttribute("aria-label", t[texts.down]);
    el.steps.title = t.coverHoldHint;
    el.shade.hidden = attr.device_type !== "Jalousie";
    el.auto.hidden = !automatic;
    el.auto.setAttribute("aria-checked", String(autoOn));
    el.auto.querySelector(".knob").textContent = autoOn ? t.lightOn : t.off;

    el.position.querySelector("[data-t]").textContent =
      t[kind === "window" ? "coverOpened" : kind === "awning" ? "coverExtendedLabel" : "coverClosed"];
    el.position.hidden = position === null;
    if (position !== null) this._renderSlider(el.position, position, available);
    el.tilt.hidden = tilt === null;
    if (tilt !== null) this._renderSlider(el.tilt, tilt, available);

    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = !available;

    const open = available && (kind === "awning" ? position > 0 : attr.current_position > 0);
    this._renderTile({
      colour: open ? "on" : "",
      icon: texts.icons[open ? 1 : 0],
      title: name,
      state: autoOn ? `${state} · ${t.coverAutoShort}` : state,
    });
  }
}
