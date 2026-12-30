// Shared behaviour of all cards: tile and dialog, commands to the Miniserver
// and the immediate display of sent values.
import { texts } from "./i18n.js";
import { HistoryDialog } from "./history-dialog.js";
import { BASE_STYLE } from "./styles.js";

// The card shows the expected value for at most this long without it being confirmed.
export const PENDING_MS = 8000;

export class LoxoneCard extends HTMLElement {
  set hass(hass) {
    this._hass = hass;
    if (this._historyDialog) this._historyDialog.hass = hass;
    this._onHass(hass);
    this._update();
  }

  getCardSize() {
    return 1;
  }

  // Size in the sections view, like the tile card of Home Assistant.
  getGridOptions() {
    return { rows: 1, columns: 6, min_rows: 1, min_columns: 4 };
  }

  // To be overridden.
  _onHass() {}
  _onDialogOpen() {}
  _onDialogClose() {}

  // Another card can open the dialog too (then without its own tile, attribute "embedded").
  openDialog() {
    this._dialog.showModal();
    this._onDialogOpen();
  }

  // Builds the tile and the dialog; content is the content of the dialog.
  _buildShell(style, content) {
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>${BASE_STYLE}${style}</style>
      <ha-card>
        <button class="tile" aria-haspopup="dialog">
          <span class="icon"><ha-icon></ha-icon></span>
          <span class="text"><span class="title"></span><span class="state"></span></span>
        </button>
      </ha-card>
      <dialog>
        <button class="close" data-aria="close">✕</button>
        <button class="more-info" data-aria="moreInfo"><ha-icon icon="mdi:information-outline"></ha-icon></button>
        ${content}
      </dialog>`;
    const $ = (selector) => root.querySelector(selector);
    this._pending = {};
    this._dialog = $("dialog");
    this._tileElements = {
      icon: $(".tile .icon"), symbol: $(".tile ha-icon"), title: $(".title"), state: $(".state"),
    };

    const dialog = this._dialog;
    $(".tile").addEventListener("click", () => this.openDialog());
    $(".close").addEventListener("click", () => dialog.close());
    $(".more-info").addEventListener("click", () => this._openMoreInfo());
    // The same from a card opened by this one: this dialog would cover the one of Home Assistant too.
    root.addEventListener("hass-more-info", (event) => {
      if (event.target.matches("[embedded]")) dialog.close();
    });
    // A click on the dimmed backdrop hits the dialog itself.
    dialog.addEventListener("click", (event) => {
      const box = dialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === dialog && outside) dialog.close();
    });
    dialog.addEventListener("close", () => this._onDialogClose());
    // A click on an entry of the small history would otherwise open the default dialog of
    // Home Assistant; the larger history is shown instead.
    this._historyDialog = new HistoryDialog();
    this._historyDialog.hass = this._hass;
    root.append(this._historyDialog.element);
    dialog.addEventListener("hass-more-info", (event) => {
      event.stopPropagation();
      const entity = event.detail?.entityId ?? this._config?.entity;
      if (entity) this._historyDialog.open(entity, this._tileElements.title.textContent);
    });
    return $;
  }

  // The dialog of Home Assistant for the entity of the card or another one, with its attributes and settings.
  // Sent by the card itself: inside the dialog this event opens the larger history.
  _openMoreInfo(entityId = this._config.entity) {
    this._dialog.close();
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId }, bubbles: true, composed: true,
    }));
  }

  _renderTile({ colour, icon, title, state }) {
    const tile = this._tileElements;
    tile.icon.className = `icon ${colour}`;
    tile.symbol.setAttribute("icon", icon);
    tile.title.textContent = title;
    tile.state.textContent = state;
  }

  // Sets all texts with data-t and data-aria in the language of Home Assistant.
  _translate() {
    const t = texts(this._hass);
    for (const node of this.shadowRoot.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
    for (const node of this.shadowRoot.querySelectorAll("[data-aria]")) node.setAttribute("aria-label", t[node.dataset.aria]);
    return t;
  }

  // Attributes of the entity, plus values that were sent but not confirmed yet.
  _attributes() {
    const attr = { ...(this._hass.states[this._config.entity]?.attributes ?? {}) };
    for (const [key, { value, expires }] of Object.entries(this._pending)) {
      if (Date.now() >= expires || this._reported(key, attr[key], value)) delete this._pending[key];
      else attr[key] = value;
    }
    return attr;
  }

  // Has the Miniserver reported the expected value?
  _reported(key, actual, expected) {
    return actual === expected;
  }

  // Prefers the PyLoxone action; without it (older version) the raw command `raw`
  // (text, or a function that sends it itself). expected as in _send.
  _act(service, data, raw, expected) {
    if (!this._hass.services?.loxone?.[service]) return typeof raw === "function" ? raw() : this._send(raw, expected);
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + PENDING_MS };
    }
    const call = this._hass.callService("loxone", service, data, { entity_id: this._config.entity });
    call?.catch((error) => {
      for (const key of Object.keys(expected ?? {})) delete this._pending[key];
      this._update();
      // Home Assistant shows the message at the bottom of the window.
      this.dispatchEvent(new CustomEvent("hass-notification", {
        detail: { message: error?.message ?? String(error) }, bubbles: true, composed: true,
      }));
    });
    if (expected) setTimeout(() => this._update(), PENDING_MS + 100);
    return call;
  }

  // expected: attributes the command will change; they are displayed immediately.
  _send(value, expected) {
    const uuid = this._attributes().uuid;
    if (!uuid) return;
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + PENDING_MS };
    }
    const call = this._hass.callService("loxone", "event_websocket_command", { uuid, value });
    if (expected) {
      call?.catch(() => {
        for (const key of Object.keys(expected)) delete this._pending[key];
        this._update();
      });
      setTimeout(() => this._update(), PENDING_MS + 100);
    }
    return call;
  }
}

// Register the card with Home Assistant so that it appears in the card picker.
// `alias` is a former name: it keeps working in dashboards but is not offered in the picker.
export const registerCard = ({ type, alias, name, description, card }) => {
  // A class can only be registered once, so the alias gets its own.
  if (alias && !customElements.get(alias)) customElements.define(alias, class extends card {});
  if (customElements.get(type)) return;
  customElements.define(type, card);
  window.customCards = window.customCards || [];
  window.customCards.push({ type, name, description, preview: true });
};
