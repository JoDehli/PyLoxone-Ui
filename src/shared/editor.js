// Grafischer Editor: Home Assistant baut das Formular aus dem Schema.
import { texts } from "./i18n.js";

export const defineEditor = (tag, schema, labels, defaults = {}) => {
  // Wird die Datei zweimal geladen (z. B. von Hand und über HACS), gilt die erste Kopie.
  if (customElements.get(tag)) return;
  customElements.define(
    tag,
    class extends HTMLElement {
      setConfig(config) {
        this._config = config;
        this._render();
      }

      set hass(hass) {
        this._hass = hass;
        this._render();
      }

      _render() {
        if (!this._hass || !this._config) return;
        if (!this._form) {
          this._form = document.createElement("ha-form");
          this._form.computeLabel = (field) => texts(this._hass)[labels[field.name]];
          this._form.addEventListener("value-changed", (event) => {
            const config = event.detail.value;
            this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
          });
          this.append(this._form);
        }
        this._form.hass = this._hass;
        this._form.schema = schema;
        // Ohne Vorgabe stünde ein nicht gesetzter Schalter auf "aus".
        this._form.data = { ...defaults, ...this._config };
      }
    }
  );
};
