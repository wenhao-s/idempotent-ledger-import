declare const yenBrand: unique symbol;

/** An amount of Japanese yen. Always a safe integer; yen has no minor unit. */
export type Yen = number & { readonly [yenBrand]: true };

export function toYen(value: number): Yen {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Not a safe integer yen amount: ${value}`);
  }
  return value as Yen;
}

/**
 * Postgres returns bigint as a string. Parse it with BigInt and check the range
 * before converting, so an amount a JS number cannot hold is an error instead
 * of a silently rounded value.
 */
export function yenFromBigintColumn(value: string): Yen {
  const parsed = BigInt(value);
  if (parsed > BigInt(Number.MAX_SAFE_INTEGER) || parsed < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new RangeError(`Stored amount is outside the safe-integer range: ${value}`);
  }
  return toYen(Number(parsed));
}

const formatter = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" });

export function formatYen(amount: Yen): string {
  return formatter.format(amount);
}
