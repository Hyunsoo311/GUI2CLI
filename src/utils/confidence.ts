import type { ConfidenceScore } from '../domain/models';

export function makeConfidence(score: number, reasons: string[]): ConfidenceScore {
  return {
    score: Math.max(0, Math.min(1, Number(score.toFixed(2)))),
    reasons,
  };
}

export function combineConfidence(parts: ConfidenceScore[]): ConfidenceScore {
  if (parts.length === 0) {
    return makeConfidence(0, ['No supporting evidence']);
  }

  const total = parts.reduce((sum, part) => sum + part.score, 0) / parts.length;
  const reasons = parts.flatMap((part) => part.reasons);
  return makeConfidence(total, reasons);
}
