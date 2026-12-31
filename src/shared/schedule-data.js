// A weekly schedule as data: reading it, and changing entries the way Loxone does. What an entry sets is up
// to the control: `plan` (see shared/schedule.js) compares its values.

export const DAY = 1440;
// Operating modes 3 to 9 are Monday to Sunday.
export const WEEKDAYS = [3, 4, 5, 6, 7, 8, 9];

export const isSchedule = (value) => Array.isArray(value?.entries) && Array.isArray(value.modes);

// Minutes since midnight as a time; the end of the day is 24:00 (12:00 AM on a 12-hour clock), not 0:00.
export const formatMinutes = (minutes, language) => {
  const { hour12 } = new Intl.DateTimeFormat(language, { hour: "numeric" }).resolvedOptions();
  if (minutes >= DAY && !hour12) return "24:00";
  return new Date(Date.UTC(2024, 0, 1, 0, minutes)).toLocaleTimeString(language, {
    hour: "2-digit", minute: "2-digit", timeZone: "UTC",
  });
};

// A whole day in words: "12:00 AM – 12:00 AM" would read like no time at all.
export const formatRange = ({ from, to }, language, t) =>
  from === 0 && to === DAY ? t.scheduleAllDay : `${formatMinutes(from, language)} – ${formatMinutes(to, language)}`;

// Day (as operating mode) and minute in the time zone of Home Assistant.
export const nowIn = (timeZone, date = new Date()) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date).map(({ type, value }) => [type, value])
  );
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday);
  return { mode: WEEKDAYS[day], minute: Number(parts.hour) * 60 + Number(parts.minute) };
};

export const entriesOf = (schedule, mode) =>
  schedule.entries.filter((entry) => entry.mode === mode).sort((a, b) => a.from - b.from);

// The whole day without gaps: outside the entries the default applies.
export const segmentsOf = (schedule, mode) => {
  const segments = [];
  let end = 0;
  const gap = (to) => to > end && segments.push({ ...schedule.default, from: end, to, isDefault: true });
  for (const entry of entriesOf(schedule, mode)) {
    gap(entry.from);
    segments.push(entry);
    end = Math.max(end, entry.to);
  }
  gap(DAY);
  return segments;
};

export const segmentAt = (schedule, mode, minute) =>
  segmentsOf(schedule, mode).find(({ from, to }) => from <= minute && minute < to);

const sameValue = (plan, a, b) => !a.need_activate === !b.need_activate && plan.sameValue(a, b);
const sameEntry = (plan, a, b) => a.from === b.from && a.to === b.to && sameValue(plan, a, b);

// All operating modes with this entry. Like Loxone, equal entries are changed and deleted together.
export const modesWith = (plan, schedule, entry) =>
  [...new Set(schedule.entries.filter((other) => sameEntry(plan, other, entry)).map(({ mode }) => mode))];

// Puts an entry over the others of its day: what it covers is cut off, equal neighbours become one entry.
// `cuts` lists the entries that lose time, with what remains of them.
export const insertEntry = (plan, entries, entry) => {
  const result = [];
  const cuts = [];
  const merged = { ...entry };
  for (const other of entries) {
    if (other.to < entry.from || other.from > entry.to) result.push(other);
    else if (sameValue(plan, other, entry)) {
      merged.from = Math.min(merged.from, other.from);
      merged.to = Math.max(merged.to, other.to);
    } else {
      const parts = [
        { ...other, to: Math.min(other.to, entry.from) },
        { ...other, from: Math.max(other.from, entry.to) },
      ].filter(({ from, to }) => to > from);
      if (other.to > entry.from && other.from < entry.to) cuts.push({ entry: other, parts });
      result.push(...parts);
    }
  }
  return { entries: [...result, merged].sort((a, b) => a.from - b.from), cuts };
};

// Replaces `original` (null for a new entry) by `entry` (null to delete it) in the operating modes `modes`.
// Returns the new days for the action of the plan, and the cuts of each day.
export const changeEntry = (plan, schedule, original, entry, modes) => {
  const affected = new Set([...(original ? modesWith(plan, schedule, original) : []), ...(entry ? modes : [])]);
  return [...affected].map((mode) => {
    const others = entriesOf(schedule, mode).filter((other) => !original || !sameEntry(plan, other, original));
    const changed = entry && modes.includes(mode) ? insertEntry(plan, others, entry) : { entries: others, cuts: [] };
    return { mode, ...changed };
  });
};
