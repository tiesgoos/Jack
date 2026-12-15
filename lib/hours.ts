import OpeningHours from "opening_hours";

export type HoursState = {
  known: boolean;
  open: boolean | null;
  /** Vrije tekst, bv. "Open tot 01:00" of "Dicht — gaat om 16:00 open". */
  label: string;
  /** Tekst per dag voor het detailpaneel. */
  week: { day: string; hours: string }[];
};

const DAYS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];

const hhmm = (d: Date) =>
  d.toLocaleTimeString("nl-NL", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Amsterdam",
  });

/** "00:00" leest raar als sluitingstijd; dan liever "middernacht". */
const closingTime = (d: Date) => {
  const t = hhmm(d);
  return t === "00:00" ? "middernacht" : t;
};

const UNKNOWN: HoursState = {
  known: false,
  open: null,
  label: "Openingstijden onbekend",
  week: [],
};

/**
 * Leest een OSM opening_hours-expressie en zegt of de kroeg nu open is.
 * Valt netjes terug op "onbekend" als de expressie niet te parsen is.
 */
export function evaluateHours(expr: string | null, now = new Date()): HoursState {
  if (!expr) return UNKNOWN;

  let oh: OpeningHours;
  try {
    oh = new OpeningHours(expr, {
      lat: "52.3676",
      lon: "4.9041",
      address: { country_code: "nl", state: "Noord-Holland" },
    });
  } catch {
    return { ...UNKNOWN, label: "Openingstijden onleesbaar" };
  }

  let open = false;
  let label = "Openingstijden onbekend";
  try {
    open = oh.getState(now);
    const next = oh.getNextChange(now);
    if (!next) {
      label = open ? "Open" : "Gesloten";
    } else if (open) {
      label = `Open tot ${closingTime(next)}`;
    } else {
      const sameDay = next.toDateString() === now.toDateString();
      label = sameDay
        ? `Dicht — gaat om ${hhmm(next)} open`
        : `Dicht — ${next.toLocaleDateString("nl-NL", {
            weekday: "short",
            timeZone: "Europe/Amsterdam",
          })} ${hhmm(next)} open`;
    }
  } catch {
    return { ...UNKNOWN, label: "Openingstijden onleesbaar" };
  }

  // Weekoverzicht vanaf maandag van deze week.
  //
  // We kijken per dag tot de volgende middag, zodat een kroeg die om 10:00
  // opengaat en om 01:00 sluit als "10:00-01:00" op de juiste dag staat,
  // in plaats van afgekapt op middernacht en deels op de dag erna.
  const week: { day: string; hours: string }[] = [];
  try {
    const monday = new Date(now);
    const dow = (monday.getDay() + 6) % 7; // 0 = maandag
    monday.setDate(monday.getDate() - dow);
    monday.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(monday);
      dayStart.setDate(monday.getDate() + i);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayStart.getDate() + 1);
      const window = new Date(dayStart);
      window.setDate(dayStart.getDate() + 1);
      window.setHours(12, 0, 0, 0);

      // getOpenIntervals knipt een nacht op bij middernacht; weer aan elkaar
      // plakken, zodat 10:00 tot 01:00 ook echt als een blok telt.
      const merged: [Date, Date][] = [];
      for (const [a, b] of oh.getOpenIntervals(dayStart, window) as [
        Date,
        Date,
        ...unknown[],
      ][]) {
        const last = merged[merged.length - 1];
        if (last && last[1].getTime() === a.getTime()) last[1] = b;
        else merged.push([a, b]);
      }

      // Een blok dat precies om 00:00 begint omdat het van gisteravond
      // doorloopt, hoort bij gisteren en niet bij vandaag.
      const justBefore = new Date(dayStart.getTime() - 60_000);
      const spilloverFromYesterday = oh.getState(justBefore);

      const intervals = merged.filter(([from]) => {
        const t = from.getTime();
        // Precies om 00:00 beginnen terwijl het gisteren al open was:
        // dat blok hoort bij gisteravond.
        if (spilloverFromYesterday && t === dayStart.getTime()) return false;
        return t >= dayStart.getTime() && t < dayEnd.getTime();
      });

      week.push({
        day: DAYS[i],
        hours: intervals.length
          ? intervals
              .map(([a, b]) => `${hhmm(a)}\u2013${closingTime(b)}`)
              .join(", ")
          : "gesloten",
      });
    }
  } catch {
    /* weekoverzicht is optioneel */
  }

  return { known: true, open, label, week };
}
