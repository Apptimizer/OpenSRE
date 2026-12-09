/** Key/value rows for the security-policies "max_values" object. */
export type LimitRow = { key: string; value: string };
type Scalar = string | number | boolean;

/** Digits save as numbers, "true"/"false" as booleans, anything else as a string. */
export function coerceLimitValue(raw: string): Scalar {
  const v = raw.trim();
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}

/** True when every value survives a rows round-trip unchanged (no nested data, no "200" strings). */
export function canEditAsRows(obj: unknown): obj is Record<string, Scalar> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  return Object.values(obj).every(
    (v) =>
      (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') &&
      coerceLimitValue(String(v)) === v,
  );
}

export function limitsToRows(obj: Record<string, Scalar>): LimitRow[] {
  return Object.entries(obj).map(([key, value]) => ({ key, value: String(value) }));
}

/** Fully blank rows are ignored (still being typed); anything half-filled or duplicated is an error. */
export function rowsToLimits(
  rows: LimitRow[],
): { value: Record<string, Scalar>; error?: undefined } | { value?: undefined; error: string } {
  const out: Record<string, Scalar> = {};
  for (const row of rows) {
    const key = row.key.trim();
    const raw = row.value.trim();
    if (!key && !raw) continue;
    if (!key) return { error: `Add a name for the limit with value "${raw}".` };
    if (!raw) return { error: `Add a value for "${key}".` };
    if (key in out) return { error: `"${key}" is listed twice.` };
    out[key] = coerceLimitValue(raw);
  }
  return { value: out };
}
