# PyLoxone UI Elements

Dashboard-Karten im Loxone-Stil für [PyLoxone](https://github.com/JoDehli/PyLoxone).

## Raumregelung

1. `loxone-raumregelung.js` nach `/config/www/` in Home Assistant kopieren.
2. Einstellungen → Dashboards → ⋮ → Ressourcen: `/local/loxone-raumregelung.js`, Typ "JavaScript-Modul".
3. Seite neu laden und eine manuelle Karte anlegen:

        type: custom:loxone-raumregelung
        entity: climate.intelligente_raumregelung

Der zweite Knopf wählt den Temperaturmodus oder einen fixen Sollwert mit wählbarer Endzeit (Vorschlag: heute 23:59), der fixe Sollwert auch "Unbegrenzt", oder kehrt zum Zeitplan zurück.

Im Dashboard ist die Karte eine kleine Kachel; die Bedienung öffnet sich beim Antippen.

`−`/`+` verhalten sich wie in Loxone: Im Zeitplanbetrieb wird die Komforttemperatur dauerhaft gespeichert.
