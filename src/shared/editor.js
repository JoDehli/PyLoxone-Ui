// Visual editor: Home Assistant builds the form from the schema.
import { texts } from "./i18n.js";

export const defineEditor = (tag, schema, labels, defaults = {}) => {
  // If the file is loaded twice (e.g. manually and via HACS), the first copy applies.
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
        // Without a default, a switch that is not set would show as "off".
        this._form.data = { ...defaults, ...this._config };
      }
    }
  );
};
