// Gemeinsames Verhalten aller Karten: Kachel und Fenster, Befehle an den Miniserver
// und die sofortige Anzeige gesendeter Werte.
import { texts } from "./i18n.js";
import { HistoryDialog } from "./history-dialog.js";
import { BASE_STYLE } from "./styles.js";

// So lange zeigt die Karte höchstens den erwarteten Wert, ohne dass er bestätigt wurde.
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

  // Größe in der Abschnitts-Ansicht, wie die Kachelkarte von Home Assistant.
  getGridOptions() {
    return { rows: 1, columns: 6, min_rows: 1, min_columns: 4 };
  }

  // Zum Überschreiben.
  _onHass() {}
  _onDialogOpen() {}
  _onDialogClose() {}

  // Auch eine andere Karte kann das Fenster öffnen (dann ohne eigene Kachel, Attribut "embedded").
  openDialog() {
    this._dialog.showModal();
    this._onDialogOpen();
  }

  // Baut Kachel und Fenster; content ist der Inhalt des Fensters.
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
    // Ein Klick auf den abgedunkelten Hintergrund trifft den Dialog selbst.
    dialog.addEventListener("click", (event) => {
      const box = dialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === dialog && outside) dialog.close();
    });
    dialog.addEventListener("close", () => this._onDialogClose());
    // Ein Klick auf einen Eintrag des kleinen Verlaufs öffnet sonst den Standarddialog von
    // Home Assistant; stattdessen kommt der größere Verlauf.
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

  _renderTile({ colour, icon, title, state }) {
    const tile = this._tileElements;
    tile.icon.className = `icon ${colour}`;
    tile.symbol.setAttribute("icon", icon);
    tile.title.textContent = title;
    tile.state.textContent = state;
  }

  // Setzt alle Texte mit data-t und data-aria in der Sprache von Home Assistant.
  _translate() {
    const t = texts(this._hass);
    for (const node of this.shadowRoot.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
    for (const node of this.shadowRoot.querySelectorAll("[data-aria]")) node.setAttribute("aria-label", t[node.dataset.aria]);
    return t;
  }

  // Attribute der Entity, ergänzt um gesendete, aber noch nicht bestätigte Werte.
  _attributes() {
    const attr = { ...(this._hass.states[this._config.entity]?.attributes ?? {}) };
    for (const [key, { value, expires }] of Object.entries(this._pending)) {
      if (Date.now() >= expires || this._reported(key, attr[key], value)) delete this._pending[key];
      else attr[key] = value;
    }
    return attr;
  }

  // Hat der Miniserver den erwarteten Wert gemeldet?
  _reported(key, actual, expected) {
    return actual === expected;
  }

  // Bevorzugt die Aktion von PyLoxone; ohne sie (ältere Version) der rohe Befehl `raw`
  // (Text, oder eine Funktion, die ihn selbst sendet). expected wie bei _send.
  _act(service, data, raw, expected) {
    if (!this._hass.services?.loxone?.[service]) return typeof raw === "function" ? raw() : this._send(raw, expected);
    for (const [key, next] of Object.entries(expected ?? {})) {
      this._pending[key] = { value: next, expires: Date.now() + PENDING_MS };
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
    if (expected) setTimeout(() => this._update(), PENDING_MS + 100);
    return call;
  }

  // expected: Attribute, die der Befehl ändern wird; sie werden sofort angezeigt.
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

// Karte bei Home Assistant anmelden, damit sie in der Kartenauswahl erscheint.
export const registerCard = ({ type, name, description, card }) => {
  if (customElements.get(type)) return;
  customElements.define(type, card);
  window.customCards = window.customCards || [];
  window.customCards.push({ type, name, description, preview: true });
};
