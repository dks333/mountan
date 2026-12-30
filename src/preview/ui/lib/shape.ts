export type Scalar = string | number | boolean | null;

export type Row = Record<string, Scalar>;

export type Values = Record<string, unknown>;

export const isScalar = (value: unknown): value is Scalar =>
  value === null || ["string", "number", "boolean"].includes(typeof value);

export const isValues = (value: unknown): value is Values =>
  !!value && typeof value === "object" && !Array.isArray(value);

const MOST_ROWS = 100;

export const isTable = (value: unknown): value is Row[] | Scalar[] =>
  Array.isArray(value) &&
  value.length <= MOST_ROWS &&
  (value.every(isScalar) ||
    value.every((row) => isValues(row) && Object.values(row).every(isScalar)));

export function columnsOf(rows: Row[]) {
  const columns = new Map<string, Scalar>();
  for (const row of rows)
    for (const [key, value] of Object.entries(row))
      if ((columns.get(key) ?? null) === null) columns.set(key, value);
  return [...columns];
}
