const ROUND = [1, 2, 2.5, 5, 4, 8, 3, 6];

export function niceTicks(low: number, high: number, whole = false): number[] {
  const min = Math.min(0, low);
  const max = Math.max(0, high);
  if (!(max - min > 0)) return [0, 1];
  const size = 10 ** Math.floor(Math.log10((max - min) / 4));

  const ends = (step: number) => [
    Math.floor(min / step + 1e-9),
    Math.ceil(max / step - 1e-9),
  ];

  const [best = 10 * size] = [size, size * 10]
    .flatMap((ten) =>
      ROUND.filter((one) => one !== 2.5 || ten !== 1).map((one) => one * ten),
    )
    .map((step) => {
      const [first = 0, last = 0] = ends(step);
      return { step, count: last - first, span: (last - first) * step };
    })
    .filter(({ count }) => count >= 2 && count <= 4)
    .sort((a, b) =>
      Math.abs(a.span - b.span) < 1e-9 * a.span ? 0 : a.span - b.span,
    )
    .map(({ step }) => step);
  const [first = 0, last = 0] = ends(best);
  return Array.from(
    { length: last - first + 1 },
    (_, i) => +((first + i) * best).toPrecision(12),
  ).filter((tick) => !whole || Number.isInteger(tick));
}

export const isDay = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export const chartTime = (value: unknown) =>
  typeof value === "number"
    ? value < 1e11
      ? value * 1000
      : value
    : Date.parse(isDay(value) ? `${String(value)}T00:00` : String(value));

const DAY = 864e5;
const STEPS = [
  1, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 14400,
  21600, 43200, 86400, 172800, 604800, 1209600, 2419200, 7776000, 31536000,
].map((seconds) => seconds * 1000);

export function roundTimes(times: readonly number[], most: number): number[] {
  const span = (times.at(-1) ?? 0) - (times[0] ?? 0);
  const step = STEPS.find((size) => span / size <= most);
  if (!step || !(span > 0)) return [];

  const part = (time: number) =>
    (time - new Date(time).getTimezoneOffset() * 6e4) / step;

  return times.flatMap((time, index) => {
    const before = times[index - 1];
    const starts =
      before === undefined
        ? Number.isInteger(part(time))
        : Math.floor(part(time)) > Math.floor(part(before));
    return starts ? [index] : [];
  });
}

export function timeText(
  locale: string | undefined,
  span: number,
  days = false,
) {
  const date = { month: "short", day: "numeric" } as const;
  const clock = {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  } as const;
  const full = new Intl.DateTimeFormat(
    locale,
    days ? date : { ...date, ...clock },
  );
  const day = new Intl.DateTimeFormat(locale, date);
  const hour = new Intl.DateTimeFormat(locale, clock);

  const write = (format: Intl.DateTimeFormat) => (time: number) =>
    Number.isFinite(time) ? format.format(time) : "–";

  return {
    short: (time: number) => {
      const midnight = span > DAY && new Date(time).getHours() === 0;
      return write(days || span > 3 * DAY || midnight ? day : hour)(time);
    },
    full: write(full),
    between: (from: number, to: number) =>
      Number.isFinite(from) && Number.isFinite(to)
        ? full.formatRange(from, to)
        : "–",
  };
}
