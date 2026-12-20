export interface RoundInsight {
  engineKey: string;
  score: number;
  targetScore: number;
  bestCombo: number;
  statLabel: string;
  statValue: string;
  tip: string;
}

const latestInsights = new Map<string, RoundInsight>();
let lastCompletedInsight: RoundInsight | null = null;

export function setLastRoundInsight(insight: RoundInsight): void {
  latestInsights.set(insight.engineKey, insight);
  lastCompletedInsight = insight;
}

export function getLastRoundInsight(engineKey?: string | null): RoundInsight | null {
  if (engineKey && latestInsights.has(engineKey)) {
    return latestInsights.get(engineKey)!;
  }
  return lastCompletedInsight;
}

export function clearLastRoundInsight(): void {
  lastCompletedInsight = null;
}
