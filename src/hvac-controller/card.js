import {
  CAN_COOL, CAN_HEAT, CARD, DEVICE_TYPE, HAS_THRESHOLD, LIMITS, LIMIT_STEP, MODES, OUTDOOR_MODES, RANGE_CELSIUS,
  RANGE_FAHRENHEIT,
} from "./constants.js";
import { readHint, readStatus } from "./status.js";
import { CONTENT, STYLE } from "./styles.js";
import { CARD as ROOM_CARD } from "../room-controller/constants.js";
import { targetTemperature } from "../room-controller/target.js";
import { formatUntil } from "../room-controller/time.js";
import { ActivityLog } from "../shared/activity-log.js";
import { LoxoneCard } from "../shared/card.js";
import { format, isNumber, textSpan } from "../shared/format.js";
import { node } from "../shared/node.js";
import { ControlNotes } from "../shared/notes.js";

const TITLES = { limits: "hvacLimitsTitle", rooms: "hvacRooms", modes: "hvacMode" };

const setIcon = (element, icon, className) => {
  element.setAttribute("icon", icon);
  if (className !== undefined) element.className = className;
};

// As in Loxone, a demand below one percent still counts as one.
const percent = (value) => (value > 0 && value < 1 ? 1 : Math.round(value));

export class LoxoneHvacController extends LoxoneCard {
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
      throw new Error("Please set the sensor entity of a Loxone HVAC or heating and cooling controller");
    }
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) {
      this._pending = {};
      this._notes.reset();
      this._show("main");
    }
    this._update();
  }

  _onHass(hass) {
    if (this._child) this._child.hass = hass;
  }

  _onDialogOpen() {
    this._show("main");
    this._notes.load(this._hass, this._config.entity);
  }

  _onDialogClose() {
    this._log.reset();
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    const all = (selector) => [...this.shadowRoot.querySelectorAll(selector)];
    const bar = (name) => ({
      element: $(`.bar.${name}`), fill: $(`.bar.${name} .fill`), icon: $(`.bar.${name} ha-icon`),
      limit: $(`.bar.${name} .limit`), value: $(`.bar.${name} .value`),
    });
    this._el = {
      back: $(".back"), name: $("dialog > .name"),
      views: { main: $(".view-main"), limits: $(".view-limits"), rooms: $(".view-rooms"), modes: $(".view-modes") },
      hint: $(".status"), hintIcon: $(".status ha-icon"), hintText: $(".status div"),
      columns: $(".columns"), outdoorColumn: $(".outdoor-column"), roomsColumn: $(".rooms-column"),
      outdoorMode: $(".outdoor-mode"), marker: $(".marker"),
      heatingTick: $(".tick.heating"), coolingTick: $(".tick.cooling"),
      openLimits: $(".open-limits"), limitsWarning: $(".open-limits ha-icon"),
      info: $(".info"), explanation: $(".explanation"),
      cooling: bar("cooling"), heating: bar("heating"), threshold: $(".threshold"), openRooms: $(".open-rooms"),
      openModes: $(".open-modes"), modeLabel: $(".mode-label"), modeValue: $(".mode-value"),
      noOutdoor: $(".no-outdoor"), noOutdoorText: $(".no-outdoor div"),
      between: $(".between"), betweenIcons: all(".zone.second ha-icon"),
      edits: all(".edit"), here: $(".here"), hereValue: $(".here b"), hereMode: $(".here span"),
      picker: $(".picker"), pickerTitle: $(".picker-title"), slider: $(".picker input"), output: $(".picker output"),
    };
    const el = this._el;
    el.back.addEventListener("click", () => this._show("main"));
    el.openLimits.addEventListener("click", () => this._show("limits"));
    el.openRooms.addEventListener("click", () => this._show("rooms"));
    el.openModes.addEventListener("click", () => this._show("modes"));
    el.info.addEventListener("click", () => {
      el.explanation.hidden = !el.explanation.hidden;
      el.info.setAttribute("aria-expanded", String(!el.explanation.hidden));
    });
    for (const edit of el.edits) edit.addEventListener("click", () => this._pick(edit.dataset.field));
    el.slider.step = LIMIT_STEP;
    el.slider.addEventListener("input", () => this._setPicked(Number(el.slider.value)));
    $(".less").addEventListener("click", () => this._setPicked(this._picked.value - LIMIT_STEP));
    $(".more").addEventListener("click", () => this._setPicked(this._picked.value + LIMIT_STEP));
    $(".save").addEventListener("click", () => this._saveLimit());

    this._modeButtons = MODES.map(({ mode, label, icon, needs }) => {
      const button = node("button", "row mode");
      const symbol = document.createElement("ha-icon");
      setIcon(symbol, icon);
      button.append(symbol, textSpan(label));
      button.setAttribute("role", "radio");
      button.addEventListener("click", () => {
        this._act("set_climate_controller_mode", { mode }, undefined, { operating_mode: mode });
        this._show("main");
      });
      el.views.modes.append(button);
      return { mode, needs, button };
    });

    this._notes = new ControlNotes();
    el.hint.after(this._notes.element);
    this._log = new ActivityLog();
    el.views.main.append(this._log.element);
    this.shadowRoot.append(this._log.dialog);
    this._view = "main";
  }

  _show(view) {
    this._view = view;
    this._picked = undefined;
    this._roomsKey = undefined;
    for (const [name, element] of Object.entries(this._el.views)) element.hidden = name !== view;
    this._el.back.hidden = view === "main";
    this._dialog.scrollTop = 0;
    this._update();
  }

  // The action exists and logic in Loxone Config does not set the value.
  _canSet(attr, service, attribute) {
    return Boolean(this._hass.services?.loxone?.[service]) && !attr.controlled_by_logic?.includes(attribute);
  }

  // A limit is edited in a copy and only sent with the button, as in Loxone.
  _pick(field) {
    if (this._picked?.field === field) this._picked = undefined;
    else {
      const attr = this._attributes();
      const value = attr[LIMITS[field]];
      // The Miniserver does not report its unit; a limit above 40 can only be Fahrenheit.
      const fahrenheit = Object.values(LIMITS).some((name) => attr[name] > RANGE_CELSIUS[1]);
      let [min, max] = fahrenheit ? RANGE_FAHRENHEIT : RANGE_CELSIUS;
      if (field === "minimum_cooling" && isNumber(attr.protection_temperature)) min = Math.max(min, attr.protection_temperature);
      this._picked = { field, value, min: Math.min(min, value), max: Math.max(max, value) };
      const { slider } = this._el;
      slider.min = this._picked.min;
      slider.max = this._picked.max;
    }
    this._update();
    if (this._picked) this._el.picker.scrollIntoView({ block: "nearest" });
  }

  _setPicked(value) {
    this._picked.value = Math.min(this._picked.max, Math.max(this._picked.min, value));
    this._update();
  }

  _saveLimit() {
    const { field, value } = this._picked;
    this._picked = undefined;
    if (value !== this._attributes()[LIMITS[field]]) {
      this._act("set_outdoor_temperature_limits", { [field]: value }, undefined, { [LIMITS[field]]: value });
    }
    this._update();
  }

  // The room controller card without its tile; new for each opening so nothing of the previous room remains.
  _openRoom(entity, name) {
    this._child?.remove();
    const child = document.createElement(ROOM_CARD);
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

  _degrees(value) {
    return `${format(value, this._hass.locale?.language)}°`;
  }

  _renderHint(status, t) {
    const el = this._el;
    const hint = readHint(status);
    el.hint.hidden = !hint;
    if (!hint) return;
    const lines = [hint.what.map((key) => t[key]).join(" – ")];
    if (hint.why) lines.push(t[hint.why]);
    el.hintText.replaceChildren(...lines.map((line) => node("div", "", line)));
    const only = status.isHeating !== status.isCooling;
    if (only && status.isHeating) setIcon(el.hintIcon, "mdi:fire", "heat");
    else if (only && status.isCooling) setIcon(el.hintIcon, "mdi:snowflake", "cool");
    else setIcon(el.hintIcon, "mdi:information-outline", "");
  }

  _renderBar(bar, value, { shown, active, off, icon, threshold }) {
    const share = Math.min(100, percent(value ?? 0));
    bar.element.hidden = !shown;
    bar.element.classList.toggle("active", active && !off);
    bar.element.classList.toggle("blocked", off);
    // The filled bar reaches the icon.
    bar.element.classList.toggle("high", share > 85);
    bar.fill.style.height = `${share}%`;
    bar.value.textContent = `${share} %`;
    bar.limit.hidden = threshold === undefined;
    bar.limit.style.bottom = `${threshold ?? 0}%`;
    setIcon(bar.icon, `mdi:${icon}${off ? "-off" : ""}`);
  }

  _renderMain(attr, status, t) {
    const el = this._el;
    this._renderHint(status, t);

    const maximum = attr[LIMITS.maximum_heating];
    const minimum = attr[LIMITS.minimum_cooling];
    const outdoor = attr.outdoor_temperature;
    el.outdoorColumn.hidden = attr.outdoor_temperature_mode === "not_used" || !isNumber(maximum) || !isNumber(minimum);
    el.outdoorMode.textContent = t[OUTDOOR_MODES[attr.outdoor_temperature_mode]?.label] ?? "";
    el.heatingTick.textContent = `– ${this._degrees(maximum)}`;
    el.coolingTick.textContent = `– ${this._degrees(minimum)}`;
    el.marker.hidden = !isNumber(outdoor);
    el.marker.className = `marker ${status.zone}`;
    el.marker.textContent = this._degrees(outdoor);
    el.limitsWarning.style.display = isNumber(outdoor) ? "none" : "";

    const hasDemand = isNumber(attr.heat_demand_percent) || isNumber(attr.cool_demand_percent);
    const rooms = attr.room_controllers ?? [];
    el.roomsColumn.hidden = !hasDemand && !rooms.length;
    el.columns.hidden = el.roomsColumn.hidden && el.outdoorColumn.hidden;
    const hasThreshold = attr.capabilities === undefined || Boolean(attr.capabilities & HAS_THRESHOLD);
    const threshold = hasThreshold && isNumber(attr.threshold) ? attr.threshold : undefined;
    this._renderBar(el.cooling, attr.cool_demand_percent, {
      shown: hasDemand && status.showCooling, active: status.isCooling, off: status.coolingOff, icon: "snowflake", threshold,
    });
    this._renderBar(el.heating, attr.heat_demand_percent, {
      shown: hasDemand && status.showHeating, active: status.isHeating, off: status.heatingOff, icon: "fire", threshold,
    });
    el.threshold.textContent = hasDemand && threshold !== undefined ? t.hvacThreshold.replace("{}", percent(threshold)) : "";
    el.openRooms.hidden = !rooms.length;

    const hasMode = attr.operating_mode !== undefined;
    const until = attr.mode_timer_until;
    const name = t[status.mode] ?? "–";
    el.openModes.hidden = !hasMode;
    if (until) {
      // Loxone also has a button to stop the timer; PyLoxone has no action for that.
      el.modeLabel.textContent = t.hvacModeTimer.replace("{}", name);
      el.modeValue.textContent = until === "unlimited"
        ? t.unlimited : formatUntil(until, this._hass.locale?.language, t.until);
    } else {
      el.modeLabel.textContent = t.hvacMode;
      el.modeValue.textContent = attr.controlled_by_logic?.includes("operating_mode") ? `${name} · ${t.hvacByLogic}` : name;
    }
    el.openModes.disabled = Boolean(until) || !this._canSet(attr, "set_climate_controller_mode", "operating_mode");
  }

  _renderLimits(attr, status, t) {
    const el = this._el;
    const outdoor = attr.outdoor_temperature;
    const outdoorMode = OUTDOOR_MODES[attr.outdoor_temperature_mode];
    el.noOutdoor.hidden = isNumber(outdoor);
    el.noOutdoorText.textContent = t[outdoorMode?.missing ?? "hvacNoOutdoor"];
    el.between.textContent = status.reversed ? t.hvacNoneAllowed : t.hvacBothAllowed;
    const [cooling, heating] = el.betweenIcons;
    setIcon(cooling, status.reversed ? "mdi:snowflake-off" : "mdi:snowflake", status.reversed ? "no" : "cool");
    setIcon(heating, status.reversed ? "mdi:fire-off" : "mdi:fire", status.reversed ? "no" : "heat");
    for (const edit of el.edits) {
      const attribute = LIMITS[edit.dataset.field];
      edit.firstElementChild.textContent = this._degrees(attr[attribute]);
      edit.disabled = !isNumber(attr[attribute]) || !this._canSet(attr, "set_outdoor_temperature_limits", attribute);
      edit.setAttribute("aria-label", `${edit.previousElementSibling.textContent} ${this._degrees(attr[attribute])}`);
      edit.setAttribute("aria-expanded", String(this._picked?.field === edit.dataset.field));
      edit.nextElementSibling.hidden = !attr.controlled_by_logic?.includes(attribute);
    }
    el.here.hidden = !isNumber(outdoor);
    el.here.className = `here ${status.zone}`;
    el.hereValue.textContent = this._degrees(outdoor);
    el.hereMode.textContent = t[outdoorMode?.label] ?? t.hvacOutdoor;

    const picked = this._picked;
    el.picker.hidden = !picked;
    if (!picked) return;
    el.pickerTitle.textContent = picked.field === "maximum_heating" ? t.hvacNoHeatingAbove : t.hvacNoCoolingBelow;
    el.slider.setAttribute("aria-label", el.pickerTitle.textContent);
    el.slider.value = picked.value;
    el.output.textContent = this._degrees(picked.value);
  }

  _renderRooms(attr, status, t) {
    const entities = new Map();
    for (const [id, state] of Object.entries(this._hass.states)) {
      if (id.startsWith("climate.") && state.attributes.uuid) entities.set(state.attributes.uuid, state);
    }
    const language = this._hass.locale?.language;
    const rooms = (attr.room_controllers ?? []).map((room) => {
      const state = entities.get(room.uuid);
      const usable = Boolean(state) && state.state !== "unavailable";
      const climate = state?.attributes ?? {};
      const temperature = climate.current_temperature;
      // As in the room controller card: no target temperature when it is off.
      const target = Number(climate.operating_mode) === -1 ? undefined : targetTemperature(climate);
      return {
        demand: Math.sign(room.demand ?? 0),
        name: room.name || state?.attributes.friendly_name || t.unknown,
        entity: usable ? state.entity_id : undefined,
        detail: usable ? (isNumber(target) ? t.hvacTarget.replace("{}", this._degrees(target)) : "") : state ? t.unavailable : "",
        temperature: usable && isNumber(temperature) ? this._degrees(temperature) : "",
      };
    }).sort((a, b) => a.name.localeCompare(b.name, language));

    // hass changes constantly; the list is only built again when something in it did.
    const key = JSON.stringify([rooms, status.isCooling, language]);
    if (key === this._roomsKey) return;
    this._roomsKey = key;
    const groups = [{ demand: 1, label: t.hvacHeatDemand }, { demand: -1, label: t.hvacCoolDemand }];
    if (status.isCooling) groups.reverse();
    groups.push({ demand: 0, label: t.hvacNoDemand });
    const nodes = [];
    for (const { demand, label } of groups) {
      const members = rooms.filter((room) => room.demand === demand);
      if (members.length) nodes.push(node("div", "group", label));
      for (const room of members) {
        const row = node("button", "row");
        const text = node("span", "", room.name);
        if (room.detail) text.append(node("span", "room-detail", room.detail));
        const end = node("span", "end", room.temperature);
        const icon = document.createElement("ha-icon");
        setIcon(icon, "mdi:chevron-right");
        end.append(icon);
        row.append(text, end);
        row.disabled = !room.entity;
        row.addEventListener("click", () => this._openRoom(room.entity, room.name));
        nodes.push(row);
      }
    }
    this._el.views.rooms.replaceChildren(...nodes);
  }

  _renderModes(attr, status) {
    const canSet = this._canSet(attr, "set_climate_controller_mode", "operating_mode");
    for (const { mode, needs, button } of this._modeButtons) {
      button.hidden = Boolean(needs) && attr.capabilities !== undefined && !(attr.capabilities & needs);
      button.disabled = !canSet;
      button.setAttribute("aria-checked", String(mode === status.mode));
    }
  }

  // Older PyLoxone versions and controllers only report the number of rooms with a demand.
  _stateText(attr, status, t) {
    if (!status.current) {
      if (attr.heat_demand) return `${t.hvacHeatDemand} (${attr.heat_demand})`;
      if (attr.cool_demand) return `${t.hvacCoolDemand} (${attr.cool_demand})`;
      return t.hvacNoDemand;
    }
    const idle = !status.isHeating && !status.isCooling;
    const parts = [t[status.current]];
    if (idle && status.mode === "heating" && status.tooWarm) parts[0] = t.hvacTooWarm;
    if (idle && status.mode === "cooling" && status.tooCold) parts[0] = t.hvacTooCold;
    const demand = status.isHeating ? attr.heat_demand_percent : status.isCooling ? attr.cool_demand_percent : undefined;
    if (isNumber(demand)) parts.push(`${percent(demand)} %`);
    if (isNumber(attr.outdoor_temperature)) parts.push(t.hvacOutside.replace("{}", this._degrees(attr.outdoor_temperature)));
    return parts.join(" · ");
  }

  _update() {
    if (!this._hass || !this._config || !this._el) return;
    const t = this._translate();
    const entity = this._hass.states[this._config.entity];
    const available = Boolean(entity) && entity.state !== "unavailable";
    const attr = available ? this._attributes() : {};
    const status = readStatus(attr);
    const name = this._config.name || entity?.attributes.friendly_name || this._config.entity;

    this._renderTile({
      colour: status.isHeating ? "heat" : status.isCooling ? "cool" : "",
      icon: status.isHeating ? "mdi:fire" : status.isCooling ? "mdi:snowflake" : status.mode === "off" ? "mdi:hvac-off" : "mdi:hvac",
      title: name,
      state: !entity ? t.unknown : available ? this._stateText(attr, status, t) : t.unavailable,
    });

    // Loses its connection while a sub-page is open: back to the first page.
    if (!available && this._view !== "main") return this._show("main");
    this._el.name.textContent = this._view === "main" ? name : t[TITLES[this._view]];
    if (this._view === "main") this._renderMain(attr, status, t);
    if (this._view === "limits") this._renderLimits(attr, status, t);
    if (this._view === "rooms") this._renderRooms(attr, status, t);
    if (this._view === "modes") this._renderModes(attr, status);
    this._log.update(this._hass, this._config.entity, t);
    this._log.element.hidden = !available;
  }
}
