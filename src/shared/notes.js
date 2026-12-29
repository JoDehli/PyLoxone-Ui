// The note stored for a control in Loxone, usable by every card.
// Needs the action loxone.get_control_notes; without it or without a text the box stays hidden.

// `element` is the box for the card's dialog.
export class ControlNotes {
  constructor() {
    this.element = document.createElement("div");
    this.element.className = "control-notes";
    this._request = 0;
    this.reset();
  }

  // Empty and hidden; a request still running is discarded.
  reset() {
    this._request += 1;
    this.element.textContent = "";
    this.element.hidden = true;
  }

  // Fetched again whenever the dialog opens.
  async load(hass, entity) {
    this.reset();
    if (!hass?.services?.loxone?.get_control_notes) return;
    const request = this._request;
    try {
      const result = await hass.callService(
        "loxone", "get_control_notes", { device: entity }, undefined, false, true
      );
      if (request !== this._request) return;
      const notes = result.response.notes?.trim();
      this.element.textContent = notes ?? "";
      this.element.hidden = !notes;
    } catch {
      // The note is an extra: without a response it stays hidden.
    }
  }
}
