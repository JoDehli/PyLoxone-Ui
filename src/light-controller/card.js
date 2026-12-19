import { CARD, DIMMER_TYPES, SWITCH_TYPES, canColour, canWhite, cssColour, parseColour, sameIds } from "./constants.js";
import { CONTENT, STYLE } from "./styles.js";
import { ActivityLog } from "../shared/activity-log.js";
import { LoxoneCard } from "../shared/card.js";

const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export class LoxoneLichtsteuerung extends LoxoneCard {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("light.") && "circuits" in hass.states[id].attributes
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("light.")) {
      throw new Error("Please set a light entity of a Loxone light controller");
    }
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) this._pending = {};
    this._update();
  }

  _reported(key, actual, expected) {
    return key === "active_moods" ? sameIds(actual, expected) : actual === expected;
  }

  _onDialogClose() {
    this._log.reset();
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    this._el = {
      name: $(".name"), status: $(".status"), notice: $(".notice"),
      masterBox: $(".master-box"), masterColour: $(".master-colour"), masterValue: $(".master-box .value"), masterSlider: $(".master-box input"),
      moodsBox: $(".moods-box"), moods: $(".moods"),
      circuitsBox: $(".circuits-box"), circuits: $(".circuits"),
    };
    const slider = this._el.masterSlider;
    slider.addEventListener("input", () => (this._el.masterValue.textContent = `${slider.value} %`));
    // Gesendet wird erst beim Loslassen.
    slider.addEventListener("change", () => this._action("set_master_brightness", { brightness: Number(slider.value) }));
    this._moodButtons = new Map();
    this._rows = new Map();
    this._log = new ActivityLog();
    this._el.circuitsBox.after(this._log.element);
    this.shadowRoot.append(this._log.dialog);
  }

  // Eine Aktion von PyLoxone an diese Lichtsteuerung.
  _action(service, data, expected) {
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + 8000 };
    }
    const call = this._hass.callService("loxone", service, data, { entity_id: this._config.entity });
    call?.catch(() => {
      for (const key of Object.keys(expected ?? {})) delete this._pending[key];
      this._update();
    });
    this._update();
    return call;
  }

  _update() {
    if (!this._hass || !this._config || !this._el) return;
    const t = this._translate();
    const entity = this._hass.states[this._config.entity];
    const available = !!entity && entity.state !== "unavailable";
    const attr = available ? this._attributes() : {};
    const name = this._config.name || attr.friendly_name || this._config.entity;
    const on = entity?.state === "on";
    const active = new Set(attr.active_moods ?? []);
    const moods = Array.isArray(attr.moods) ? attr.moods : null;

    const activeNames = (moods ?? []).filter((m) => active.has(m.id)).map((m) => m.name);
    const state = !entity ? t.unknown : !available ? t.unavailable : on ? activeNames.join(", ") || t.lightOn : t.off;
    this._renderTile({ colour: on ? "on" : "", icon: on ? "mdi:lightbulb-group" : "mdi:lightbulb-group-outline", title: name, state });

    const el = this._el;
    el.name.textContent = name;
    el.status.textContent = state;
    // Ohne die neuen Attribute von PyLoxone gibt es nur Kachel und Zustand.
    el.notice.hidden = !available || moods !== null;
    // Wie in Loxone gibt es den Master erst bei mehreren Lichtkreisen.
    const master = attr.master_brightness;
    const masterColour = attr.master_color;
    const several = (attr.circuits?.length ?? 0) >= 2;
    el.masterBox.hidden = !(master || masterColour) || !several;
    el.masterBox.querySelector(".circuit").hidden = !master;
    if (master) this._renderMaster(master, available);
    if (masterColour && several) this._renderMasterColour(masterColour, available, t);
    el.moodsBox.hidden = !moods?.length;
    el.circuitsBox.hidden = !attr.circuits?.length;
    if (moods) this._renderMoods(moods, active, t);
    if (attr.circuits) this._renderCircuits(attr.circuits, available);
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = !available;
  }

  // Die Master-Farbe ist ein Farbkreis wie die anderen, nur für alle Kreise zusammen.
  _renderMasterColour(master, available, t) {
    const circuit = { ...master, key: "masterColor", name: t.masterColour, type: "ColorPickerV2" };
    if (!this._masterRow) {
      this._el.masterColour.append(this._buildRow(circuit));
      this._masterRow = this._rows.get("masterColor");
    }
    this._fillRow(this._masterRow, circuit, available);
  }

  _renderMaster(master, available) {
    const slider = this._el.masterSlider;
    slider.min = master.min ?? 0;
    slider.max = master.max ?? 100;
    slider.disabled = !available;
    // Während des Ziehens bleibt der Regler beim Finger.
    if (this.shadowRoot.activeElement !== slider && typeof master.position === "number") {
      slider.value = master.position;
      this._el.masterValue.textContent = `${Math.round(master.position)} %`;
    }
  }

  _renderMoods(moods, active, t) {
    const ids = moods.map((m) => m.id).join();
    if (ids !== this._moodIds) {
      this._moodIds = ids;
      this._moodButtons.clear();
      this._el.moods.replaceChildren(
        ...moods.map((mood) => {
          const button = node("button", "mood", mood.name);
          button.addEventListener("click", () =>
            this._action("select_mood", { mood_id: mood.id }, { active_moods: [mood.id] })
          );
          this._moodButtons.set(mood.id, button);
          return button;
        })
      );
    }
    for (const mood of moods) {
      const button = this._moodButtons.get(mood.id);
      button.textContent = mood.name;
      button.dataset.badge = t.current;
      button.classList.toggle("current", active.has(mood.id));
    }
  }

  _renderCircuits(circuits, available) {
    const keys = circuits.map((c) => c.key).join();
    if (keys !== this._circuitKeys) {
      this._circuitKeys = keys;
      this._rows.clear();
      this._el.circuits.replaceChildren(...circuits.map((circuit) => this._buildRow(circuit)));
    }
    for (const circuit of circuits) this._fillRow(this._rows.get(circuit.key), circuit, available);
  }

  _buildRow(circuit) {
    const row = { box: node("div", "circuit"), label: node("span"), swatch: node("span", "swatch"), value: node("span", "value") };
    const label = node("div", "label");
    label.append(row.swatch, row.label);
    row.box.append(label);
    if (SWITCH_TYPES.includes(circuit.type)) {
      row.button = node("button", "switch");
      row.button.addEventListener("click", () => {
        const next = !row.on;
        this._action("set_circuit", { circuit: circuit.key, on: next });
      });
      row.box.append(row.button);
    } else {
      row.box.append(row.value);
    }
    if (DIMMER_TYPES.includes(circuit.type)) {
      row.slider = node("input");
      row.slider.type = "range";
      row.slider.min = circuit.min ?? 0;
      row.slider.max = circuit.max ?? 100;
      row.slider.addEventListener("input", () => (row.value.textContent = `${row.slider.value} %`));
      // Gesendet wird erst beim Loslassen.
      row.slider.addEventListener("change", () =>
        this._action("set_circuit", { circuit: circuit.key, brightness: Number(row.slider.value) })
      );
      row.box.append(row.slider);
    }
    if (circuit.type === "ColorPickerV2") this._buildColourPanel(row, circuit);
    this._rows.set(circuit.key, row);
    return row.box;
  }

  // Tippen auf den Namen klappt Farbe, Weißton und Helligkeit auf.
  _buildColourPanel(row, circuit) {
    const t = this._translate();
    const panel = node("div", "colour-panel");
    panel.hidden = true;
    const field = (label, min, max, className) => {
      const wrap = node("label", "field");
      const text = node("span", "", label);
      const input = node("input", className);
      input.type = "range";
      input.min = min;
      input.max = max;
      wrap.append(text, input);
      return { wrap, input, text };
    };
    const hue = field(t.lightHue, 0, 360, "hue");
    const saturation = field(t.lightSaturation, 0, 100, "saturation");
    const kelvin = field(t.lightWhite, circuit.tw_min ?? 2200, circuit.tw_max ?? 6500, "kelvin");
    const brightness = field(t.lightBrightness, 0, 100, "");
    const tabs = node("div", "tabs");
    const colourTab = node("button", "", t.lightColour);
    const whiteTab = node("button", "", t.lightWhite);
    tabs.append(colourTab, whiteTab);
    tabs.hidden = !(canColour(circuit.picker) && canWhite(circuit.picker));
    panel.append(tabs, hue.wrap, saturation.wrap, kelvin.wrap, brightness.wrap);
    row.box.append(panel);
    Object.assign(row, { panel, fields: { hue, saturation, kelvin, brightness }, colourTab, whiteTab });
    row.mode = canColour(circuit.picker) ? "color" : "white";

    const showMode = () => {
      const color = row.mode === "color";
      hue.wrap.hidden = saturation.wrap.hidden = !color;
      kelvin.wrap.hidden = color;
      colourTab.classList.toggle("on", color);
      whiteTab.classList.toggle("on", !color);
    };
    row.showMode = showMode;
    showMode();
    const send = () => {
      const common = { circuit: circuit.key, brightness: Number(brightness.input.value) };
      if (row.mode === "color") {
        this._action("set_color", { ...common, hue: Number(hue.input.value), saturation: Number(saturation.input.value) });
      } else {
        this._action("set_color", { ...common, color_temp_kelvin: Number(kelvin.input.value) });
      }
    };
    for (const { input } of [hue, saturation, kelvin, brightness]) input.addEventListener("change", send);
    colourTab.addEventListener("click", () => { row.mode = "color"; showMode(); send(); });
    whiteTab.addEventListener("click", () => { row.mode = "white"; showMode(); send(); });
    row.label.parentElement.classList.add("tappable");
    row.label.parentElement.addEventListener("click", () => (panel.hidden = !panel.hidden));
  }

  _fillColourPanel(row, circuit, available) {
    const { hue, saturation, kelvin, brightness } = row.fields;
    const colour = parseColour(circuit.color);
    if (colour && !row.panel.contains(this.shadowRoot.activeElement)) {
      row.mode = colour.mode;
      row.showMode();
      brightness.input.value = colour.brightness;
      if (colour.mode === "color") {
        hue.input.value = colour.hue;
        saturation.input.value = colour.saturation;
      } else {
        kelvin.input.value = colour.kelvin;
      }
    }
    for (const { input } of [hue, saturation, kelvin, brightness]) input.disabled = !available;
    row.colourTab.disabled = row.whiteTab.disabled = !available;
  }

  _fillRow(row, circuit, available) {
    const t = this._translate();
    row.label.textContent = circuit.name;
    row.on = !!circuit.on;
    if (row.button) {
      row.button.textContent = row.on ? t.lightOn : t.off;
      row.button.classList.toggle("on", row.on);
      row.button.disabled = !available;
    }
    if (row.slider) {
      row.slider.disabled = !available;
      // Während des Ziehens bleibt der Regler beim Finger.
      if (this.shadowRoot.activeElement !== row.slider && typeof circuit.position === "number") {
        row.slider.value = circuit.position;
        row.value.textContent = `${Math.round(circuit.position)} %`;
      }
    }
    if (row.panel) this._fillColourPanel(row, circuit, available);
    const colour = cssColour(circuit.color);
    row.swatch.hidden = !colour;
    if (colour) row.swatch.style.background = colour;
    if (circuit.color && !row.slider && !row.button) row.value.textContent = "";
  }
}
