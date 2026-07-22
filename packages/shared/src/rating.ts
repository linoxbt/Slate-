export type RatingBand = "A1" | "A2" | "A3" | "B1" | "B2" | "C1" | "C2" | "D";

/**
 * Ordinal order matching the on-chain `uint8 rating` encoding in
 * CreditOracle.Score — index into this array to decode the raw uint8.
 */
export const RATING_BAND_ORDER: readonly RatingBand[] = [
  "A1",
  "A2",
  "A3",
  "B1",
  "B2",
  "C1",
  "C2",
  "D",
];

export function ratingFromScore(score: number): RatingBand {
  if (score >= 800) return "A1";
  if (score >= 760) return "A2";
  if (score >= 720) return "A3";
  if (score >= 670) return "B1";
  if (score >= 620) return "B2";
  if (score >= 560) return "C1";
  if (score >= 500) return "C2";
  return "D";
}

export function ratingToUint8(rating: RatingBand): number {
  return RATING_BAND_ORDER.indexOf(rating);
}

export function ratingFromUint8(rating: number): RatingBand {
  const band = RATING_BAND_ORDER[rating];
  if (!band) throw new Error(`invalid rating ordinal: ${rating}`);
  return band;
}
