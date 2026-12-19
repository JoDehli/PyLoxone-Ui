// Größerer Verlauf in einem eigenen Dialog, mit wählbarem Zeitraum.
// Öffnet sich, wenn man im kleinen Verlauf einen Eintrag anklickt.
const RANGES = [
  { hours: 6, label: "range6h" },
  { hours: 24, label: "range24h" },
  { hours: 168, label: "range7d" },
];

export class HistoryDialog {
  constructor() {
    this.element = document.createElement("dialog");
    this.element.className = "history-dialog";
    this.element.innerHTML = `
      <button class="close" data-aria="close">✕</button>
      <div class="name"></div>
      <div class="ranges"></div>
      <div class="chart"></div>`;
    const $ = (selector) => this.element.querySelector(selector);
    this._name = $(".name");
    this._chart = $(".chart");
    $(".close").addEventListener("click", () => this.element.close());
    // Ein Klick auf den abgedunkelten Hintergrund trifft den Dialog selbst.
    this.element.addEventListener("click", (event) => {
      const box = this.element.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
      if (event.target === this.element && outside) this.element.close();
    });
    this.element.addEventListener("close", () => this._chart.replaceChildren());

    this._buttons = RANGES.map(({ hours, label }) => {
      const button = document.createElement("button");
      button.dataset.t = label;
      button.addEventListener("click", () => this._show(hours));
      $(".ranges").append(button);
      return { hours, button };
    });
  }

  set hass(hass) {
    this._hass = hass;
    if (this._card) this._card.hass = hass;
  }

  async open(entity, title) {
    this._entity = entity;
    this._name.textContent = title;
    if (!this.element.open) this.element.showModal();
    await this._show(24);
  }

  async _show(hours) {
    if (!window.loadCardHelpers) return;
    for (const item of this._buttons) item.button.classList.toggle("current", item.hours === hours);
    const request = (this._request = (this._request ?? 0) + 1);
    const helpers = await window.loadCardHelpers();
    if (request !== this._request) return;
    const card = helpers.createCardElement({
      type: "history-graph", entities: [{ entity: this._entity }], hours_to_show: hours,
    });
    card.hass = this._hass;
    this._card = card;
    this._chart.replaceChildren(card);
  }
}
