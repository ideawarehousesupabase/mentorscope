/**
 * Simple deterministic safeguarding keyword caution check (Business Plan Section 4.5).
 * Displays an out-of-platform escalation reminder only; does NOT score risk or create an internal queue.
 */
const CAUTION_KEYWORDS = [
  "self-harm",
  "self harm",
  "suicide",
  "suicidal",
  "hurt myself",
  "hurt themselves",
  "abuse",
  "assault",
  "unsafe",
  "crisis",
  "danger",
  "neglect",
  "exploitation",
];

export function detectSafeguardingCautionKeyword(text: string): boolean {
  if (!text.trim()) return false;
  const lower = text.toLowerCase();
  return CAUTION_KEYWORDS.some((kw) => lower.includes(kw));
}
