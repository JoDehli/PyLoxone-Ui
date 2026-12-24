import { CARD, DIMMER_TYPES, SWITCH_TYPES, MAX_INTERVAL, MAX_SEQUENCE_COLOURS, MIN_INTERVAL, canColour, canWhite, cssColour, hexToHsv, hsvToHex, parseColour, sameIds } from "./constants.js";
import { CONTENT, STYLE } from "./styles.js";
import { ActivityLog } from "../shared/activity-log.js";
import { LoxoneCard } from "../shared/card.js";
import { ControlNotes } from "../shared/notes.js";

const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

// Sekunden zwischen zwei Farben, ganzzahlig und im erlaubten Bereich.
const clampInterval = (value) => Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, Math.round(Number(value)) || MIN_INTERVAL));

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
    if (previous && previous !== config.entity) {
      this._pending = {};
      this._notes.reset();
    }
    this._update();
  }

  _reported(key, actual, expected) {
    if (key === "active_moods") return sameIds(actual, expected);
    // presence ist eine Bitmaske; nur Bit 2 sagt, ob die Erkennung eingeschaltet ist.
    if (key === "presence") return actual != null && (actual & 2) === (expected & 2);
    return actual === expected;
  }

  _circuitsAreOpen() {
    return this._circuitsOpen ?? (this._circuitCount ?? 0) <= 3;
  }

  _onDialogOpen() {
    this._notes.load(this._hass, this._config.entity);
  }

  _onDialogClose() {
    this._circuitsOpen = undefined;
    this._moodDialog.close();
    this._saveDialog.close();
    this._dirty = false;
    this._moodSignature = null;
    // Beim nächsten Öffnen sind die Farbbereiche wieder eingeklappt.
    for (const panel of this.shadowRoot.querySelectorAll(".colour-panel")) panel.hidden = true;
    for (const row of [...this._rows.values(), this._masterRow]) row?.showSection?.("color");
    this._log.reset();
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    this._el = {
      name: $(".name"), status: $(".status"), notice: $(".notice"),
      masterBox: $(".master-box"), masterColour: $(".master-colour"), masterValue: $(".master-box .value"), masterSlider: $(".master-box input"),
      moodsBox: $(".moods-box"), moods: $(".moods"), editToggle: $(".edit-toggle"), saveAs: $(".save-as"),
      circuitsBox: $(".circuits-box"), presence: $(".presence"), circuits: $(".circuits"), circuitsToggle: $(".circuits-toggle"), circuitsTitle: $(".circuits-title"),
    };
    const slider = this._el.masterSlider;
    slider.addEventListener("input", () => (this._el.masterValue.textContent = `${slider.value} %`));
    // Gesendet wird erst beim Loslassen.
    slider.addEventListener("change", () => this._action("set_master_brightness", { brightness: Number(slider.value) }));
    // Die Stimmungen werden in einem eigenen Fenster bearbeitet.
    const dialog = node("dialog", "mood-dialog");
    const close = node("button", "close", "✕");
    close.dataset.aria = "close";
    const title = node("div", "name");
    title.dataset.t = "lightEditMoods";
    this._el.moodEdit = node("div", "mood-edit");
    dialog.append(close, title, this._el.moodEdit);
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      const box = dialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === dialog && outside) dialog.close();
    });
    dialog.addEventListener("close", () => (this._moodSignature = null));
    this._moodDialog = dialog;
    this.shadowRoot.append(dialog);
    // "Als Stimmung speichern": das aktuelle Licht in eine Stimmung schreiben.
    const saveDialog = node("dialog", "save-dialog");
    const saveClose = node("button", "close", "✕");
    saveClose.dataset.aria = "close";
    const saveTitle = node("div", "name");
    saveTitle.dataset.t = "lightSaveAs";
    const saveHint = node("div", "hint");
    saveHint.dataset.t = "lightSaveAsHint";
    this._el.saveList = node("div", "save-list");
    saveDialog.append(saveClose, saveTitle, saveHint, this._el.saveList);
    saveClose.addEventListener("click", () => saveDialog.close());
    saveDialog.addEventListener("click", (event) => {
      const box = saveDialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === saveDialog && outside) saveDialog.close();
    });
    this._saveDialog = saveDialog;
    this.shadowRoot.append(saveDialog);
    this._el.saveAs.addEventListener("click", () => {
      this._fillSaveDialog();
      saveDialog.showModal();
      this._translate();
    });
    this._el.editToggle.addEventListener("click", () => {
      this._moodSignature = null;
      dialog.showModal();
      this._update();
    });
    // Die Liste der Lichtkreise kann lang sein: bei mehr als drei ist sie zugeklappt.
    this._el.circuitsToggle.addEventListener("click", () => {
      this._circuitsOpen = !this._circuitsAreOpen();
      this._update();
    });
    this._moodButtons = new Map();
    this._rows = new Map();
    this._log = new ActivityLog();
    // Wie in Loxone steht der Hinweis direkt unter dem Zustand.
    this._notes = new ControlNotes();
    $(".status").after(this._notes.element);
    this._el.presence.addEventListener("click", () => {
      const value = this._attributes().presence;
      const enabled = !(value & 2);
      this._action("set_presence_detection", { enabled }, { presence: enabled ? value | 2 : value & ~2 });
    });
    this._el.presence.after(this._log.element);
    this.shadowRoot.append(this._log.dialog);
  }

  // Eine Aktion von PyLoxone an diese Lichtsteuerung.
  _action(service, data, expected) {
    // Was am Licht geändert wurde, lässt sich als Stimmung speichern.
    if (["set_circuit", "set_color", "set_master_brightness", "start_daylight"].includes(service)) this._dirty = true;
    else if (["select_mood", "add_mood", "remove_mood", "save_mood", "create_mood"].includes(service)) this._dirty = false;
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + 8000 };
    }
    const call = this._hass.callService("loxone", service, data, { entity_id: this._config.entity });
    call?.catch((error) => {
      for (const key of Object.keys(expected ?? {})) delete this._pending[key];
      this._update();
      // Home Assistant zeigt die Meldung unten im Fenster.
      this.dispatchEvent(new CustomEvent("hass-notification", {
        detail: { message: error?.message ?? String(error) }, bubbles: true, composed: true,
      }));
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
    this._daylight = attr.daylight_config;
    const active = new Set(attr.active_moods ?? []);
    const moods = Array.isArray(attr.moods) ? attr.moods : null;

    const activeNames = (moods ?? []).filter((m) => active.has(m.id)).map((m) => m.name);
    const state = !entity ? t.unknown : !available ? t.unavailable : on ? activeNames.join(", ") || (moods ? t.lightManual : t.lightOn) : t.off;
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
    this._circuitCount = attr.circuits?.length ?? 0;
    const open = this._circuitsAreOpen();
    el.circuits.hidden = !open;
    el.circuitsToggle.setAttribute("aria-expanded", String(open));
    el.circuitsTitle.textContent = `${t.lightCircuits} (${this._circuitCount})`;
    if (moods) this._renderMoods(moods, active, t);
    if (attr.circuits) this._renderCircuits(attr.circuits, available);
    this._renderPresence(attr.presence, available, t);
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = !available;
  }

  // Der Schalter steht auch ohne Melder da; ohne die Aktion von PyLoxone fehlt er.
  _renderPresence(value, available, t) {
    const button = this._el.presence;
    button.hidden = !this._hass.services?.loxone?.set_presence_detection;
    const known = available && value != null;
    const on = known && (value & 2) !== 0;
    button.disabled = !known;
    button.setAttribute("aria-checked", String(on));
    button.querySelector(".knob").textContent = known ? (on ? t.lightOn : t.off) : t.unknown;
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
    // Bearbeiten braucht die Aktionen von PyLoxone.
    const canEdit = !!this._hass.services?.loxone?.create_mood;
    this._lastMoods = moods;
    if (!canEdit && this._moodDialog.open) this._moodDialog.close();
    this._el.saveAs.hidden = !(canEdit && this._dirty);
    this._el.saveAs.textContent = t.lightSaveAs;
    this._el.editToggle.hidden = !canEdit;
    this._el.editToggle.textContent = t.lightEdit;
    if (this._moodDialog.open) this._renderMoodEdit(moods, active, t);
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

  _fillSaveDialog() {
    const t = this._translate();
    const save = (action, data) => {
      this._saveDialog.close();
      this._action(action, data);
    };
    const list = (this._lastMoods ?? []).filter((mood) => !mood.static).map((mood) => {
      const button = node("button", "", `${t.lightOverwrite}: ${mood.name}`);
      button.addEventListener("click", () => save("save_mood", { mood_id: mood.id }));
      return button;
    });
    const create = node("div", "mood-row");
    const name = node("input");
    name.type = "text";
    name.maxLength = 64;
    name.placeholder = t.lightNewMoodName;
    const make = node("button", "", t.lightCreateMood);
    make.addEventListener("click", () => {
      const value = name.value.trim();
      if (value) save("create_mood", { name: value });
    });
    create.append(name, make);
    this._el.saveList.replaceChildren(...list, create);
  }

  // Stimmungen bearbeiten: umbenennen, Zustand speichern, verschieben, löschen, neu anlegen.
  _renderMoodEdit(moods, active, t) {
    const signature = JSON.stringify([moods, [...active]]);
    // Ein Textfeld, in dem gerade getippt wird, bleibt unberührt (ein Knopf, auf den man eben
    // getippt hat, darf neu gezeichnet werden).
    const typing = this.shadowRoot.activeElement;
    if (signature === this._moodSignature || (typing?.tagName === "INPUT" && this._el.moodEdit.contains(typing))) return;
    this._moodSignature = signature;
    const icon = (name) => {
      const element = document.createElement("ha-icon");
      element.setAttribute("icon", name);
      return element;
    };
    const tool = (name, label, onClick, className = "") => {
      const button = node("button", className);
      button.append(icon(name));
      button.setAttribute("aria-label", label);
      button.title = label;
      button.addEventListener("click", onClick);
      return button;
    };
    const rows = moods.map((mood, index) => {
      const row = node("div", `mood-row${active.has(mood.id) ? " current" : ""}`);
      // Nur was der Miniserver als statisch meldet ("Aus"), ist nicht änderbar.
      const fixed = mood.static;
      if (fixed) {
        row.append(node("div", "name-static", mood.name), node("div", "hint", t.lightFixedMood));
        return row;
      }
      const input = node("input");
      input.type = "text";
      input.maxLength = 64;
      input.value = mood.name;
      const rename = () => {
        const name = input.value.trim();
        if (name && name !== mood.name) this._action("rename_mood", { mood_id: mood.id, name });
        else input.value = mood.name;
      };
      input.addEventListener("change", rename);
      input.addEventListener("keydown", (event) => event.key === "Enter" && input.blur());
      const tools = node("div", "mood-tools");
      tools.append(
        tool("mdi:arrow-up", t.lightMoveUp, () => this._action("move_mood", { mood_id: mood.id, position: index - 1 })),
        tool("mdi:arrow-down", t.lightMoveDown, () => this._action("move_mood", { mood_id: mood.id, position: index + 1 })),
      );
      // Speichern überschreibt die Stimmung und verlangt wie Löschen einen zweiten Tipp.
      const saveButton = tool("mdi:content-save-outline", t.lightSaveMood, () => {
        if (!saveButton.classList.contains("confirm")) {
          saveButton.classList.add("confirm");
          saveButton.textContent = t.lightConfirmOverwrite;
          setTimeout(() => (this._moodSignature = null), 4000);
          return;
        }
        this._action("save_mood", { mood_id: mood.id });
      }, "danger");
      tools.append(saveButton);
      tools.children[0].disabled = index === 0;
      tools.children[1].disabled = index === moods.length - 1;
      // Löschen verlangt einen zweiten Tipp.
      const del = tool("mdi:delete-outline", t.lightDeleteMood, () => {
        if (!del.classList.contains("confirm")) {
          del.classList.add("confirm");
          del.textContent = t.lightConfirmDelete;
          setTimeout(() => (this._moodSignature = null), 4000);
          return;
        }
        this._action("delete_mood", { mood_id: mood.id });
      }, "danger");
      tools.append(del);
      row.append(input, tools);
      return row;
    });

    const create = node("div", "mood-row");
    const name = node("input");
    name.type = "text";
    name.maxLength = 64;
    name.placeholder = t.lightNewMoodName;
    const make = node("button", "", t.lightCreateMood);
    make.addEventListener("click", () => {
      const value = name.value.trim();
      if (value) this._action("create_mood", { name: value });
    });
    create.append(node("div", "hint", t.lightNewMoodHint), name, make);
    this._el.moodEdit.replaceChildren(...rows, create);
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
    } else if (circuit.type === "ColorPickerV2" && circuit.key !== "masterColor") {
      // Aus heißt Helligkeit 0 bei gleicher Farbe; Ein bringt die letzte Helligkeit zurück.
      row.button = node("button", "switch");
      row.button.addEventListener("click", () => this._toggleColour(row, circuit));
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

  _toggleColour(row, circuit) {
    const brightness = row.on ? 0 : row.lastBrightness || 100;
    const colour = row.colour;
    const data = { circuit: circuit.key, brightness };
    if (colour?.mode === "white") data.color_temp_kelvin = colour.kelvin;
    else if (colour) Object.assign(data, { hue: colour.hue, saturation: colour.saturation });
    else if (canWhite(circuit.picker) && !canColour(circuit.picker)) {
      data.color_temp_kelvin = Math.round(((circuit.tw_min ?? 2700) + (circuit.tw_max ?? 6500)) / 2);
    } else Object.assign(data, { hue: 0, saturation: 0 });
    this._action("set_color", data);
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
    // Farbe, Tageslicht und Farbwechsler sind getrennte Reiter wie in Loxone.
    const colourSection = node("div", "section");
    colourSection.append(tabs, hue.wrap, saturation.wrap, kelvin.wrap, brightness.wrap);
    const sectionTabs = node("div", "section-tabs");
    sectionTabs.hidden = true;
    panel.append(sectionTabs, colourSection);
    row.colourSection = colourSection;
    const sections = new Map([["color", { element: colourSection, button: null }]]);
    row.showSection = (name) => {
      for (const [key, { element, button }] of sections) {
        element.hidden = key !== name;
        button?.classList.toggle("on", key === name);
      }
    };
    row.addSection = (name, label, element) => {
      if (!sections.get("color").button) {
        const first = node("button", "", t.lightColour);
        first.addEventListener("click", () => row.showSection("color"));
        sections.get("color").button = first;
        sectionTabs.append(first);
      }
      const button = node("button", "", label);
      button.addEventListener("click", () => row.showSection(name));
      sections.set(name, { element, button });
      sectionTabs.append(button);
      sectionTabs.hidden = false;
      panel.append(element);
      row.showSection("color");
    };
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
    if (circuit.key === "masterColor") this._buildMasterExtras(row, panel, circuit);
    else if (canWhite(circuit.picker)) this._buildDaylight(row, panel, circuit);
    row.label.parentElement.classList.add("tappable");
    row.label.parentElement.addEventListener("click", () => (panel.hidden = !panel.hidden));
  }

  // Gesendet wird die Farbe, die ein Eintrag der Favoriten oder des Farbwechslers beschreibt.
  _sendColour(key, value, brightness) {
    const colour = parseColour(value);
    if (!colour) return;
    const data = { circuit: key, brightness: brightness ?? colour.brightness };
    if (colour.mode === "color") Object.assign(data, { hue: colour.hue, saturation: colour.saturation });
    else data.color_temp_kelvin = colour.kelvin;
    this._action("set_color", data);
  }

  // Favoritenfarben und Farbwechsler der Master-Farbe.
  _buildMasterExtras(row, panel, circuit) {
    const t = this._translate();
    const favKey = `loxone-light-favourites:${this._config.entity}`;
    const load = () => { try { return JSON.parse(localStorage.getItem(favKey)) ?? []; } catch { return []; } };
    const store = (list) => { try { localStorage.setItem(favKey, JSON.stringify(list)); } catch { /* privat */ } };

    // Favoriten: Der Miniserver lässt sie nicht auslesen, sie liegen deshalb in diesem Browser.
    const favBox = node("div", "favourites");
    favBox.append(node("h4", "", t.lightFavourites));
    const favList = node("div", "fav-list");
    const save = node("button", "fav-save", t.lightSaveFavourite);
    favBox.append(favList, save);
    const drawFavourites = () => {
      favList.replaceChildren(
        ...load().map((value, index) => {
          const chip = node("span", "fav");
          const pick = node("button", "fav-pick");
          pick.style.background = cssColour(value);
          pick.setAttribute("aria-label", value);
          pick.addEventListener("click", () => this._sendColour("masterColor", value));
          const remove = node("button", "fav-remove", "×");
          remove.setAttribute("aria-label", t.lightRemoveFavourite);
          remove.addEventListener("click", () => {
            const list = load();
            list.splice(index, 1);
            store(list);
            drawFavourites();
          });
          chip.append(pick, remove);
          return chip;
        })
      );
    };
    save.addEventListener("click", () => {
      const { hue, saturation, kelvin, brightness } = row.fields;
      const b = Number(brightness.input.value);
      const value = row.mode === "color"
        ? `hsv(${Math.round(hue.input.value)},${Math.round(saturation.input.value)},${Math.round(b)})`
        : `temp(${Math.round(b)},${Math.round(kelvin.input.value)})`;
      const list = load().filter((item) => item !== value);
      store([...list, value].slice(-12));
      drawFavourites();
    });
    drawFavourites();

    // Farbwechsler: alle paar Sekunden die nächste Farbe.
    const seqBox = node("div", "sequence");
    const colours = node("div", "seq-colours");
    const interval = document.createElement("input");
    interval.type = "number";
    interval.inputMode = "numeric";
    interval.min = MIN_INTERVAL;
    interval.max = MAX_INTERVAL;
    interval.step = 1;
    interval.value = 60;
    interval.className = "seq-seconds";
    const intervalText = node("span", "seq-interval");
    const showInterval = () => {
      const s = clampInterval(interval.value);
      intervalText.textContent = `${s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`}`;
    };
    interval.addEventListener("input", showInterval);
    interval.addEventListener("change", () => { interval.value = clampInterval(interval.value); showInterval(); });
    showInterval();
    const start = node("button", "seq-start", t.lightStartChanger);
    const add = node("button", "seq-add", "+");
    add.setAttribute("aria-label", t.lightAddColour);
    const picks = [];
    const addColour = (value = "hsv(0,100,100)") => {
      if (picks.length >= MAX_SEQUENCE_COLOURS) return;
      const input = document.createElement("input");
      input.type = "color";
      input.value = hsvToHex(value);
      picks.push(input);
      const remove = node("button", "seq-remove", "×");
      const item = node("span", "seq-colour");
      remove.addEventListener("click", () => {
        picks.splice(picks.indexOf(input), 1);
        item.remove();
        start.disabled = picks.length < 2;
      });
      item.append(input, remove);
      colours.insertBefore(item, add);
      start.disabled = picks.length < 2;
    };
    colours.append(add);
    add.addEventListener("click", () => addColour());
    addColour("hsv(0,100,100)");
    addColour("hsv(240,100,100)");
    start.addEventListener("click", () =>
      this._action("set_color_sequence", {
        circuit: "masterColor",
        interval: clampInterval(interval.value),
        colors: picks.map((input) => hexToHsv(input.value)),
      })
    );
    const intervalRow = node("label", "seq-row");
    intervalRow.append(node("span", "", `${t.lightInterval} (s)`), interval);
    seqBox.append(colours, intervalRow, intervalText, start);
    row.colourSection.append(favBox);
    row.addSection("sequence", t.lightColourChanger, seqBox);
    row.sequenceFill = (sequence) => {
      // Der laufende Farbwechsler wird einmal übernommen, danach gilt die Eingabe des Nutzers.
      if (row.sequenceLoaded || !sequence || !Array.isArray(sequence.colors)) return;
      const list = sequence.colors.filter((value) => parseColour(value));
      if (list.length < 2) return;
      row.sequenceLoaded = true;
      for (const item of [...colours.querySelectorAll(".seq-colour")]) item.remove();
      picks.length = 0;
      list.slice(0, MAX_SEQUENCE_COLOURS).forEach((value) => addColour(value));
      if (Number.isFinite(sequence.interval)) {
        interval.value = clampInterval(sequence.interval);
        showInterval();
      }
    };
  }

  // Tageslicht: der Weißton folgt der Sonne; die Zeiten gelten für die ganze Lichtsteuerung.
  _buildDaylight(row, panel, circuit) {
    const t = this._translate();
    const box = node("div", "daylight");
    const level = document.createElement("input");
    level.type = "range";
    level.min = 0;
    level.max = 100;
    level.value = 100;
    const levelRow = node("label", "field");
    levelRow.append(node("span", "", t.lightBrightness), level);
    const start = node("button", "daylight-start", t.lightStartDaylight);
    start.addEventListener("click", () =>
      this._action("start_daylight", { circuit: circuit.key, brightness: Number(level.value) })
    );
    const mode = document.createElement("select");
    for (const [value, label] of [["sun", t.lightSunMode], ["custom", t.lightCustomMode]]) {
      const option = node("option", "", label);
      option.value = value;
      mode.append(option);
    }
    const time = () => {
      const input = document.createElement("input");
      input.type = "time";
      return input;
    };
    const from = time(), until = time();
    const toMinutes = (value) => { const [h, m] = value.split(":").map(Number); return h * 60 + m; };
    const send = () => {
      if (!from.value || !until.value) return;
      this._action("set_daylight_config", {
        mode: mode.value, from_minutes: toMinutes(from.value), until_minutes: toMinutes(until.value),
      });
    };
    mode.addEventListener("change", send);
    from.addEventListener("change", send);
    until.addEventListener("change", send);
    const line = (label, input) => {
      const wrap = node("label", "seq-row");
      wrap.append(node("span", "", label), input);
      return wrap;
    };
    box.append(levelRow, start, line(t.lightDaylightMode, mode), line(t.lightFrom, from), line(t.lightUntil, until));
    row.addSection("daylight", t.lightDaylight, box);
    const pad = (n) => String(n).padStart(2, "0");
    const clock = (minutes) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
    row.daylightFill = (config, available) => {
      for (const input of [mode, from, until, start]) input.disabled = !available;
      if (!config || panel.contains(this.shadowRoot.activeElement)) return;
      mode.value = config.mode === 1 ? "custom" : "sun";
      if (Number.isFinite(config.from)) from.value = clock(config.from);
      if (Number.isFinite(config.until)) until.value = clock(config.until);
      // Bei Sonnenauf- und -untergang berechnet der Miniserver die Zeiten.
      from.disabled = until.disabled = !available || mode.value === "sun";
    };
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
    row.sequenceFill?.(circuit.sequence);
    row.daylightFill?.(this._daylight, available);
    for (const { input } of [hue, saturation, kelvin, brightness]) input.disabled = !available;
    row.colourTab.disabled = row.whiteTab.disabled = !available;
  }

  _fillRow(row, circuit, available) {
    const t = this._translate();
    row.label.textContent = circuit.name;
    row.on = !!circuit.on;
    if (circuit.type === "ColorPickerV2") {
      row.colour = parseColour(circuit.color);
      row.on = (row.colour?.brightness ?? 0) > 0;
      if (row.on) row.lastBrightness = row.colour.brightness;
    }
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
