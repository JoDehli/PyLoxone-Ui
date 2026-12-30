import { CARD, DEVICE_TYPES, ICONS, ICON_HINTS, SOURCES } from "./constants.js";
import { isFlowing, readFlow, roleOf, toKilowatts } from "./flow.js";
import { CONTENT, STYLE } from "./styles.js";
import { LoxoneCard } from "../shared/card.js";
import { isNumber } from "../shared/format.js";
import { node } from "../shared/node.js";
import { ControlNotes } from "../shared/notes.js";

// As in Loxone, the display changes at most once per second.
const UPDATE_MS = 1000;

const isPower = ({ device_class: type, unit_of_measurement: unit }) =>
  type === "power" || ["W", "kW", "MW"].includes(unit);

// The Loxone app turns the sign of some production and storage meters around, so only the amount of their nodes is
// certain. The totals of the monitor are not affected.
const nodeValue = (item) =>
  isNumber(item.value) && ["Production", "Storage"].includes(roleOf(item)) ? Math.abs(item.value) : item.value;

const iconOf = ({ type, icon }) => {
  const file = icon?.split("/").pop().replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase() ?? "";
  const hint = file.split(/[^a-z]+/).find((word) => Object.hasOwn(ICON_HINTS, word));
  return ICON_HINTS[hint] ?? ICONS[type] ?? ICONS.Load;
};

// No activity log: the monitor only shows values, nobody operates it.
export class LoxoneEnergyFlow extends LoxoneCard {
  static getConfigElement() {
    return document.createElement(`${CARD}-editor`);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass.states).find(
      (id) => id.startsWith("sensor.") && DEVICE_TYPES.includes(hass.states[id].attributes.device_type)
    );
    return { entity: entity || "" };
  }

  setConfig(config) {
    if (!config.entity || !config.entity.startsWith("sensor.")) {
      throw new Error("Please set the sensor entity of a Loxone energy flow monitor");
    }
    const previous = this._config?.entity;
    this._config = config;
    if (!this.shadowRoot) this._build();
    if (previous && previous !== config.entity) {
      this._path = [];
      this._notes.reset();
    }
    this._render();
  }

  _onDialogOpen() {
    this._show([]);
    this._notes.load(this._hass, this._config.entity);
  }

  _build() {
    const $ = this._buildShell(STYLE, CONTENT);
    const circle = (name) => ({
      button: $(`.node.${name}`), icon: $(`.node.${name} ha-icon`), value: $(`.node.${name} .value`),
      label: $(`.node.${name} .label`), wire: $(`.wire.${name}`),
    });
    this._el = {
      back: $(".back"), name: $("dialog > .name"), message: $(".message"), flow: $(".flow"), trunk: $(".wire.trunk"), consumers: $(".consumers"),
      rows: $(".rows"),
      footer: $(".footer"),
      circles: { Production: circle("production"), Grid: circle("grid"), Storage: circle("storage"), house: circle("house") },
    };
    const { back, circles, name } = this._el;
    circles.house.button.disabled = true;
    circles.house.icon.setAttribute("icon", "mdi:home-outline");
    for (const source of Object.keys(SOURCES)) {
      circles[source].icon.setAttribute("icon", ICONS[source]);
      circles[source].button.addEventListener("click", () => circles[source].open());
    }
    back.addEventListener("click", () => this._show(this._path.slice(0, -1)));
    this._notes = new ControlNotes();
    // Around the note, because the note hides itself.
    this._el.note = node("div", "note");
    this._el.note.append(this._notes.element);
    name.after(this._el.note);
    // The open groups from the outside in: uuids, or first the name of one of the SOURCES.
    this._path = [];
    this._lists = new Map();
  }

  _show(path) {
    this._path = path;
    this._dialog.scrollTop = 0;
    this._render();
  }

  // Called for every change in Home Assistant. What the user does calls _render directly.
  _update() {
    if (this._wait) {
      this._late = true;
      return;
    }
    this._render();
    this._wait = setTimeout(() => {
      this._wait = undefined;
      if (!this._late) return;
      this._late = false;
      this._update();
    }, UPDATE_MS);
  }

  // One decimal place as in Loxone, but more for small values, so that a flow does not read "0.0 kW".
  _power(value, unit) {
    if (!isNumber(value)) return "–";
    const shown = isFlowing(value, unit) ? value : 0;
    const size = Math.abs(shown);
    const digits = unit === "W" ? 0 : size === 0 || size >= 0.095 ? 1 : size >= 0.0095 ? 2 : 3;
    const number = shown.toLocaleString(this._hass.locale?.language, {
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
    return `${number} ${unit}`;
  }

  _price(value) {
    const { currency } = this._hass.config ?? {};
    return value.toLocaleString(this._hass.locale?.language, {
      ...(currency && { style: "currency", currency }), minimumFractionDigits: 2, maximumFractionDigits: 4,
    });
  }

  // The device in Home Assistant for the control of a node. The entities of a meter report the uuid of their
  // value, not that of the control, so the device is what identifies it.
  _linked({ control_uuid: uuid }) {
    if (!uuid) return {};
    const { areas, devices, entities, states } = this._hass;
    const device = Object.values(devices ?? {}).find(({ identifiers }) =>
      identifiers?.some(([domain, id]) => domain === "loxone" && id === uuid)
    );
    const ids = Object.keys(states).filter(
      (id) => states[id].attributes.uuid === uuid || (device && entities?.[id]?.device_id === device.id)
    );
    const entity = ids.find((id) => states[id].attributes.uuid === uuid) ??
      ids.find((id) => isPower(states[id].attributes)) ?? ids[0];
    return { entity, room: areas?.[device?.area_id]?.name ?? states[entity]?.attributes.room };
  }

  // What a tap on a node does: open its children or its control; undefined if there is neither.
  _action(item, path) {
    if (item.nodes?.length) return () => this._show([...path, item.uuid]);
    const { entity } = this._linked(item);
    return entity && (() => this._openMoreInfo(entity));
  }

  // The open group, or undefined if it no longer exists.
  _group(flow, t) {
    let group = { nodes: flow.nodes };
    for (const step of this._path) {
      if (SOURCES[step]) {
        const { nodes, value } = flow.sources[step];
        group = { title: t[SOURCES[step].none], nodes, value };
      } else group = group.nodes?.find(({ uuid }) => uuid === step);
      if (!group) return undefined;
    }
    return group;
  }

  // Label and value of one of the SOURCES.
  _sourceTexts(name, flow, t) {
    const { value } = flow.sources[name];
    const flowing = isFlowing(value, flow.unit);
    const texts = SOURCES[name];
    return {
      flowing,
      label: t[flowing ? texts[value > 0 ? "positive" : "negative"] : texts.none],
      // The label names the direction; production has none, so a system that consumes keeps its minus.
      power: this._power(name === "Production" || !flowing ? value : Math.abs(value), flow.unit),
    };
  }

  // The more power, the larger the dots.
  _dot(value, unit) {
    return `${Math.min(8, 5 + Math.abs(toKilowatts(value ?? 0, unit)) / 2)}px`;
  }

  _renderCircles(flow, t) {
    const { circles } = this._el;
    for (const name of Object.keys(SOURCES)) {
      const { value, shown, nodes } = flow.sources[name];
      const { button, label, value: text, wire } = circles[name];
      const { flowing, ...texts } = this._sourceTexts(name, flow, t);
      button.hidden = wire.hidden = !shown;
      button.classList.toggle("idle", !flowing);
      label.textContent = texts.label;
      text.textContent = texts.power;
      wire.classList.toggle("flowing", flowing);
      // Without "backwards" the dots move down or to the right.
      wire.classList.toggle("backwards", flowing && (name === "Storage" ? value > 0 : value < 0));
      if (flowing) wire.style.setProperty("--dot", this._dot(value, flow.unit));
      const action = nodes.length === 1 ? this._action(nodes[0], []) : nodes.length ? () => this._show([name]) : undefined;
      circles[name].open = action;
      button.disabled = !action;
    }
    circles.house.value.textContent = this._power(flow.house, flow.unit);
    circles.house.label.textContent = t.energyHouse;
  }

  // In the order of Loxone, so that the circles stay where they are. Groups that also contain something else come
  // last: what their value means is not known, so they show no direction.
  _consumers(flow, t) {
    const circles = flow.consumers.map((item) => ({ ...this._nodeRow(item, [], t), directed: true }));
    if (flow.rest) {
      circles.push({
        key: "rest", name: this._attributes().rest_name || t.energyRest, icon: ICONS.Load, value: flow.rest.value,
        directed: true,
      });
    }
    return [...circles, ...flow.others.map((item) => this._nodeRow(item, [], t))];
  }

  _groupRows(group, t) {
    const rows = (group.nodes ?? []).map((item) => this._nodeRow(item, this._path, t));
    if (group.show_rest) {
      rows.push({
        key: "rest", name: group.rest_name || t.energyRest, detail: t.energyNotTracked, icon: ICONS.Load, value: null,
      });
    }
    return rows;
  }

  _nodeRow(item, path, t) {
    return {
      key: item.uuid,
      name: item.title,
      detail: item.nodes?.length ? t.energyGroup.replace("{}", item.nodes.length) : this._linked(item).room,
      icon: iconOf(item),
      value: nodeValue(item),
      open: this._action(item, path),
    };
  }

  _createCircle() {
    const circle = {
      element: node("div", "cell"), wire: node("div", "wire drop"), button: node("button", "node"),
      icon: document.createElement("ha-icon"), value: node("span", "value"), name: node("span", "label"),
    };
    const ring = node("span", "circle");
    ring.append(circle.icon, circle.value);
    circle.button.append(ring, circle.name);
    circle.element.append(circle.wire, circle.button);
    return circle;
  }

  _createRow() {
    const button = node("button", "row");
    const row = {
      element: button, button, icon: document.createElement("ha-icon"), name: node("span", "title"),
      detail: node("span", "detail"), value: node("span", "value"),
    };
    const symbol = node("span", "icon");
    const text = node("span", "text");
    const chevron = document.createElement("ha-icon");
    chevron.className = "chevron";
    chevron.setAttribute("icon", "mdi:chevron-right");
    symbol.append(row.icon);
    text.append(row.name, row.detail);
    button.append(symbol, text, row.value, chevron);
    return row;
  }

  // Existing elements are kept, so that the focus stays, a tap is not lost and the dots move on.
  _renderList(list, items, create, unit) {
    const previous = this._lists.get(list);
    const entries = new Map();
    for (const item of items) {
      let entry = previous?.get(item.key);
      if (!entry) {
        entry = create();
        entry.button.addEventListener("click", () => entry.open());
      }
      entries.set(item.key, entry);
      entry.open = item.open;
      entry.button.disabled = !item.open;
      entry.icon.setAttribute("icon", item.icon);
      entry.name.textContent = item.name;
      entry.value.textContent = this._power(item.value, unit);
    }
    this._lists.set(list, entries);
    const elements = [...entries.values()].map(({ element }) => element);
    const same = elements.length === list.children.length && elements.every((element, i) => element === list.children[i]);
    if (!same) {
      const focused = this.shadowRoot.activeElement;
      list.replaceChildren(...elements);
      if (list.contains(focused)) focused.focus({ preventScroll: true });
    }
    return [...entries.values()];
  }

  _renderConsumers(flow, t) {
    const items = this._consumers(flow, t);
    const { consumers, trunk } = this._el;
    const circles = this._renderList(consumers, items, this._createCircle, flow.unit);
    circles.forEach(({ element, button, wire }, index) => {
      const { value, directed } = items[index];
      const flowing = isFlowing(value, flow.unit);
      button.classList.toggle("idle", !flowing);
      wire.classList.toggle("flowing", flowing && Boolean(directed));
      wire.classList.toggle("backwards", value < 0);
      // Another row follows: the line from the house goes on.
      element.classList.toggle("through", index % 4 === 1 && Math.floor(index / 4) < Math.floor((items.length - 1) / 4));
    });
    trunk.hidden = !items.length;
    trunk.classList.toggle("flowing", isFlowing(flow.house, flow.unit));
    trunk.classList.toggle("backwards", flow.house < 0);
    trunk.style.setProperty("--dot", this._dot(flow.house, flow.unit));
  }

  _renderRows(group, t, unit) {
    const items = this._groupRows(group, t);
    this._renderList(this._el.rows, items, this._createRow, unit).forEach(({ detail }, index) => {
      detail.textContent = items[index].detail ?? "";
      detail.hidden = !items[index].detail;
    });
  }

  _render() {
    if (!this._hass || !this._config || !this._el) return;
    const t = this._translate();
    const el = this._el;
    const entity = this._hass.states[this._config.entity];
    const available = Boolean(entity) && entity.state !== "unavailable";
    const attr = available ? this._attributes() : {};
    const flow = readFlow(attr);
    const name = this._config.name || entity?.attributes.friendly_name || this._config.entity;
    const problem = !entity ? t.unknown : available ? "" : t.unavailable;

    const grid = this._sourceTexts("Grid", flow, t);
    this._renderTile({
      colour: grid.flowing ? "grid" : "",
      icon: ICONS.Grid,
      title: name,
      state: problem || (flow.sources.Grid.value === null ? t.unknown : `${grid.label} ${grid.power}`),
    });
    if (!this._dialog.open) return;

    let group = this._group(flow, t);
    if (!group) {
      this._path = [];
      group = this._group(flow, t);
    }
    const main = !this._path.length;
    el.back.hidden = main;
    el.note.hidden = !main;
    el.name.textContent = main ? name : group.title;
    el.message.hidden = !problem;
    el.message.textContent = problem;
    el.flow.hidden = el.consumers.hidden = Boolean(problem) || !main;
    el.rows.hidden = main;
    if (main) {
      this._renderCircles(flow, t);
      this._renderConsumers(flow, t);
    } else this._renderRows(group, t, flow.unit);

    let footer = "";
    if (main) {
      const prices = [["energyPriceImport", attr.price_import], ["energyPriceExport", attr.price_export]];
      footer = prices.filter(([, price]) => isNumber(price))
        .map(([key, price]) => t[key].replace("{}", this._price(price))).join(" · ");
    } else if (isNumber(group.value)) {
      footer = t.energyTotal.replace("{}", this._power(nodeValue(group), flow.unit));
    }
    el.footer.textContent = footer;
    el.footer.hidden = !footer;
  }
}
