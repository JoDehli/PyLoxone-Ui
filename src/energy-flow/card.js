import { CARD, DEVICE_TYPES, ICONS, ICON_HINTS, LIVE, PERIODS, SOURCES } from "./constants.js";
import { isFlowing, nodeTotal, readFlow, readTotals, remainder, roleOf, toKilowatts } from "./flow.js";
import { CONTENT, STYLE } from "./styles.js";
import { canRequest, EnergyValues } from "./values.js";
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
      this._period = LIVE;
      this._values.stop();
      this._notes.reset();
      if (this._dialog.open) this._request();
    }
    this._render();
  }

  disconnectedCallback() {
    this._values?.stop();
  }

  _onDialogClose() {
    this._values.stop();
  }

  _onDialogOpen() {
    this._period = LIVE;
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
      back: $(".back"), name: $("dialog > .name"), periods: $(".periods"), message: $(".message"), flow: $(".flow"), trunk: $(".wire.trunk"), consumers: $(".consumers"),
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
    this._period = LIVE;
    this._values = new EnergyValues(() => this._render());
    for (const button of this._el.periods.children) {
      button.addEventListener("click", () => {
        this._period = button.dataset.period;
        this._request();
        this._render();
      });
    }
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
    this._request();
    this._render();
  }

  get _live() {
    return this._period === LIVE;
  }

  // Asks for what the open view shows and the sensor does not report.
  _request() {
    if (!canRequest(this._hass)) {
      this._values.stop();
      return;
    }
    const flow = readFlow(this._attributes());
    let nodes = flow.nodes;
    if (this._path.length) {
      const group = this._group(flow, {});
      nodes = [group, ...(group?.nodes ?? [])];
    } else if (this._live) nodes = this._storageNode(flow) ?? [];
    const uuids = [nodes].flat().map((item) => item?.uuid).filter(Boolean);
    this._values.start(this._period, uuids, () => {
      const entity = this._config.entity;
      const state = this._hass.states[entity]?.state;
      return state && state !== "unavailable" ? { hass: this._hass, entity } : undefined;
    });
  }

  // The storage whose level is shown. The level of several ones cannot be combined without their capacity.
  _storageNode(flow) {
    const { nodes } = flow.sources.Storage;
    return nodes.length === 1 && nodes[0].type === "Storage" ? nodes[0] : undefined;
  }

  // "56 %", or an empty text if the level is not known.
  _level(uuid) {
    const level = this._live && uuid ? this._values.reply?.nodes?.[uuid]?.storage : undefined;
    return isNumber(level) ? `${Math.round(level).toLocaleString(this._hass.locale?.language)} %` : "";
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

  // One decimal place as in Loxone; large totals in the next unit.
  _energy(value, unit) {
    if (!isNumber(value)) return "–";
    const larger = { Wh: "kWh", kWh: "MWh", MWh: "GWh" }[unit];
    if (larger && Math.abs(value) >= 1000) return this._energy(value / 1000, larger);
    const digits = unit === "Wh" ? 0 : 1;
    const size = 10 ** digits;
    // Without "-0.0".
    const number = (Math.round(value * size) / size || 0).toLocaleString(this._hass.locale?.language, {
      minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
    return `${number} ${unit}`;
  }

  // The value of a node as { value, back, text }; a total in the other direction gets a line of its own, with a minus.
  _amount(item, unit) {
    if (this._live) {
      const value = nodeValue({ ...item, value: item.value ?? this._values.reply?.nodes?.[item.uuid]?.actual });
      return { value, text: this._power(value, unit) };
    }
    const { value, back } = nodeTotal(item.uuid, this._values.reply);
    const lines = [this._energy(value, unit)];
    if (back) lines.push(this._energy(-back, unit));
    return { value, back, text: lines.join("\n") };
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
        const { nodes, value, amounts } = flow.sources[step];
        group = { title: t[SOURCES[step].none], nodes, value, amounts };
      } else group = group.nodes?.find(({ uuid }) => uuid === step);
      if (!group) return undefined;
    }
    return group;
  }

  // Label and value of one of the SOURCES.
  _sourceTexts(name, flow, t) {
    const { value, amounts } = flow.sources[name];
    if (amounts) {
      const { totals, none } = SOURCES[name];
      const texts = amounts.map((amount) => this._energy(amount, flow.unit));
      const described = totals.map(({ label }, index) => `${t[label]} ${texts[index]}`).join(", ");
      return {
        flowing: false,
        used: amounts.some((amount) => amount > 0),
        label: t[none],
        power: totals.map(({ arrow }, index) => (arrow ? `${arrow} ${texts[index]}` : texts[index])).join("\n"),
        described,
      };
    }
    const flowing = isFlowing(value, flow.unit);
    const texts = SOURCES[name];
    return {
      flowing,
      used: flowing,
      label: t[flowing ? texts[value > 0 ? "positive" : "negative"] : texts.none],
      // The label names the direction; production has none, so a system that consumes keeps its minus.
      power: this._power(name === "Production" || !flowing ? value : Math.abs(value), flow.unit),
    };
  }

  _value(value, unit) {
    return this._live ? this._power(value, unit) : this._energy(value, unit);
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
      const { flowing, used, ...texts } = this._sourceTexts(name, flow, t);
      const level = name === "Storage" && this._level(this._storageNode(flow)?.uuid);
      button.hidden = wire.hidden = !shown;
      button.classList.toggle("idle", !used);
      button.classList.toggle("both", texts.power.includes("\n"));
      // The arrows alone say nothing to a screen reader.
      if (texts.described) button.setAttribute("aria-label", texts.described);
      else button.removeAttribute("aria-label");
      label.textContent = level ? `${texts.label} · ${level}` : texts.label;
      text.textContent = texts.power;
      wire.classList.toggle("flowing", flowing);
      // Without "backwards" the dots move down or to the right.
      wire.classList.toggle("backwards", flowing && (name === "Storage" ? value > 0 : value < 0));
      if (flowing) wire.style.setProperty("--dot", this._dot(value, flow.unit));
      const action = nodes.length === 1 ? this._action(nodes[0], []) : nodes.length ? () => this._show([name]) : undefined;
      circles[name].open = action;
      button.disabled = !action;
    }
    circles.house.value.textContent = this._value(flow.house, flow.unit);
    circles.house.label.textContent = t.energyHouse;
  }

  // In the order of Loxone, so that the circles stay where they are. Groups that also contain something else come
  // last: what their value means is not known, so they show no direction.
  _consumers(flow, t) {
    const circles = flow.consumers.map((item) => ({ ...this._nodeRow(item, [], t, flow.unit), directed: true }));
    if (flow.rest) {
      circles.push({
        key: "rest", name: this._attributes().rest_name || t.energyRest, icon: ICONS.Load, value: flow.rest.value,
        text: this._value(flow.rest.value, flow.unit), directed: true,
      });
    }
    return [...circles, ...flow.others.map((item) => this._nodeRow(item, [], t, flow.unit))];
  }

  _groupRows(group, t, unit) {
    const rows = (group.nodes ?? []).map((item) => this._nodeRow(item, this._path, t, unit));
    if (group.show_rest) {
      // Only among consumers is it certain that all values count in the same direction.
      const net = ({ value, back }) => (isNumber(value) ? value - (back ?? 0) : null);
      // Live, the sensor is newer than the answer: the sum has to come from the same answer as its parts.
      const sum = this._live ? this._values.reply?.nodes?.[group.uuid]?.actual : net(this._amount(group, unit));
      const value = roleOf(group) === "Load" ? remainder(sum, rows.map(net)) : null;
      rows.push({
        key: "rest", name: group.rest_name || t.energyRest, detail: t.energyNotTracked, icon: ICONS.Load, value,
        text: this._value(value, unit),
      });
    }
    return rows;
  }

  _nodeRow(item, path, t, unit) {
    const texts = [item.nodes?.length ? t.energyGroup.replace("{}", item.nodes.length) : this._linked(item).room];
    if (item.type === "Storage") texts.push(this._level(item.uuid));
    return {
      ...this._amount(item, unit),
      key: item.uuid,
      name: item.title,
      detail: texts.filter(Boolean).join(" · "),
      icon: iconOf(item),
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
  _renderList(list, items, create) {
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
      entry.value.textContent = item.text;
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
    const circles = this._renderList(consumers, items, this._createCircle);
    circles.forEach(({ element, button, wire }, index) => {
      const { value, back, directed } = items[index];
      const flowing = this._live && isFlowing(value, flow.unit);
      button.classList.toggle("idle", this._live ? !flowing : !value && !back);
      button.classList.toggle("both", Boolean(back));
      wire.classList.toggle("flowing", flowing && Boolean(directed));
      wire.classList.toggle("backwards", value < 0);
      // Another row follows: the line from the house goes on.
      element.classList.toggle("through", index % 4 === 1 && Math.floor(index / 4) < Math.floor((items.length - 1) / 4));
    });
    trunk.hidden = !items.length;
    trunk.classList.toggle("flowing", this._live && isFlowing(flow.house, flow.unit));
    trunk.classList.toggle("backwards", flow.house < 0);
    trunk.style.setProperty("--dot", this._dot(flow.house, flow.unit));
  }

  _renderRows(group, t, unit) {
    const items = this._groupRows(group, t, unit);
    this._renderList(this._el.rows, items, this._createRow).forEach(({ detail }, index) => {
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
    const live = readFlow(attr);
    const name = this._config.name || entity?.attributes.friendly_name || this._config.entity;
    const problem = !entity ? t.unknown : available ? "" : t.unavailable;

    const grid = this._sourceTexts("Grid", live, t);
    this._renderTile({
      colour: grid.flowing ? "grid" : "",
      icon: ICONS.Grid,
      title: name,
      state: problem || (live.sources.Grid.value === null ? t.unknown : `${grid.label} ${grid.power}`),
    });
    if (!this._dialog.open) return;

    // The nodes to ask for are only known while the entity is available. After an error only the user asks again.
    const returned = available && this._available === false;
    this._available = available;
    if (returned && !this._values.failed) this._request();

    const flow = this._live ? live : readTotals(attr, this._values.reply);
    let group = this._group(flow, t);
    if (!group) {
      this._path = [];
      group = this._group(flow, t);
    }
    const main = !this._path.length;
    el.back.hidden = main;
    el.note.hidden = !main;
    el.name.textContent = main ? name : group.title;
    el.periods.hidden = Boolean(problem) || !canRequest(this._hass);
    for (const button of el.periods.children) {
      const current = button.dataset.period === this._period;
      button.classList.toggle("current", current);
      button.setAttribute("aria-pressed", current);
    }
    // Live, only the storage level is missing in the main view.
    const failed = this._values.failed && (!this._live || !main) ? t.energyNoValues : "";
    el.message.hidden = !problem && !failed;
    el.message.textContent = problem || failed;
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
    } else if (group.amounts) {
      footer = SOURCES[this._path[0]].totals
        .map(({ label }, index) => `${t[label]} ${this._energy(group.amounts[index], flow.unit)}`).join(" · ");
    } else {
      const { value, text } = this._amount(group, flow.unit);
      if (isNumber(value)) footer = t.energyTotal.replace("{}", text.replace("\n", " / "));
    }
    el.footer.textContent = footer;
    el.footer.hidden = !footer;
  }
}
