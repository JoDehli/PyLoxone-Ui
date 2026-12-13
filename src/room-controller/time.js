// Loxone zählt Zeit in Sekunden seit dem 01.01.2009 UTC.
export const LOXONE_EPOCH = Date.UTC(2009, 0, 1);

// Wert für <input type="datetime-local"> in Ortszeit.
export const toInput = (date) => {
  const pad = (number) => String(number).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Vorschlag wie im Loxone-Webinterface: heute 23:59.
export const endOfToday = () => {
  const end = new Date();
  end.setHours(23, 59, 0, 0);
  return toInput(end);
};

// Endzeit aus dem Eingabefeld in Loxone-Sekunden, oder null, wenn leer oder vergangen.
export const toLoxoneTime = (input) => {
  let time = new Date(input).getTime();
  // "23:59" meint wie in Loxone das Tagesende einschließlich der letzten Minute.
  if (input.endsWith("23:59")) time += 59000;
  return time > Date.now() ? Math.floor((time - LOXONE_EPOCH) / 1000) : null;
};

// Schnellwahl für das Feld "Ende".
export const QUICK = {
  in1h: () => new Date(Date.now() + 3600000),
  in3h: () => new Date(Date.now() + 3 * 3600000),
  tomorrow: () => {
    const end = new Date();
    end.setDate(end.getDate() + 1);
    end.setHours(6, 0, 0, 0);
    return end;
  },
};

export const toIso = (loxoneTime) => new Date(LOXONE_EPOCH + loxoneTime * 1000).toISOString();

// Einstellbare Temperaturen: Attribut der Entity und zugehöriger Befehl. Eco wird in Loxone als
// Abweichung von der Komforttemperatur ("base") gespeichert, angezeigt wird die Temperatur selbst.
export const formatUntil = (iso, locale, prefix) => {
  const until = new Date(iso ?? "");
  if (Number.isNaN(until.getTime())) return "";
  const time = until.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (until.toDateString() === new Date().toDateString()) return `${prefix} ${time}`;
  return `${prefix} ${until.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })} ${time}`;
};
