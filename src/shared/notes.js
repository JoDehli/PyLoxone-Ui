// Der Hinweistext, der in Loxone zu einem Baustein hinterlegt ist, für jede Karte verwendbar.
// Braucht die Aktion loxone.get_control_notes; ohne sie oder ohne Text bleibt der Kasten ausgeblendet.

// `element` ist der Kasten für das Fenster der Karte.
export class ControlNotes {
  constructor() {
    this.element = document.createElement("div");
    this.element.className = "control-notes";
    this._request = 0;
    this.reset();
  }

  // Leer und ausgeblendet; eine noch laufende Abfrage wird verworfen.
  reset() {
    this._request += 1;
    this.element.textContent = "";
    this.element.hidden = true;
  }

  // Beim Öffnen des Fensters neu geholt.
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
      // Der Hinweis ist Beiwerk: ohne Antwort bleibt er weg.
    }
  }
}
