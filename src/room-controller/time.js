// Loxone counts time in seconds since 2009-01-01 UTC.
export const LOXONE_EPOCH = Date.UTC(2009, 0, 1);

// Value for <input type="datetime-local"> in local time.
export const toInput = (date) => {
  const pad = (number) => String(number).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Suggestion as in the Loxone web interface: today 23:59.
export const endOfToday = () => {
  const end = new Date();
  end.setHours(23, 59, 0, 0);
  return toInput(end);
};

// End time from the input field in Loxone seconds, or null if empty or in the past.
export const toLoxoneTime = (input) => {
  let time = new Date(input).getTime();
  // As in Loxone, "23:59" means the end of the day including the last minute.
  if (input.endsWith("23:59")) time += 59000;
  return time > Date.now() ? Math.floor((time - LOXONE_EPOCH) / 1000) : null;
};

// Quick choices for the "End" field.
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

// Adjustable temperatures: attribute of the entity and the matching command. Loxone stores Eco as
// an offset from the comfort temperature ("base"); the temperature itself is displayed.
export const formatUntil = (iso, locale, prefix) => {
  const until = new Date(iso ?? "");
  if (Number.isNaN(until.getTime())) return "";
  const time = until.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (until.toDateString() === new Date().toDateString()) return `${prefix} ${time}`;
  return `${prefix} ${until.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })} ${time}`;
};
