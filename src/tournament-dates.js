const hr = new Intl.DateTimeFormat("hr-HR", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});
export const formatDay = date => hr.format(new Date(date));
export function tournamentPeriod(from, to = from) {
  const start = new Date(from);
  const end = new Date(to);
  const full = hr.formatRange(start, end);
  if (from.slice(0, 7) !== to.slice(0, 7)) return { full };
  const parts = hr.formatRangeToParts(start, end);
  const split = parts.findIndex(({ type }) => type === "month");
  return {
    full,
    days: parts.slice(0, split).map(part => part.value).join("").trim(),
    month: parts.slice(split).map(part => part.value).join("").trim(),
  };
}

