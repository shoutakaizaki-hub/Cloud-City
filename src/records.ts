import { advanceTurn, budget, ticksPerSecond, turnCount, type ScaleSetting } from "./simulation";

export type Turn = ReturnType<typeof advanceTurn>;
export interface CompletedRun {
  missionId: string;
  ruleVersion: string;
  settings: ScaleSetting[];
  peakMaxResponseTicks: number;
  finalCounterTicks: number;
  performanceMet: boolean;
  budgetMet: boolean;
}

const key = "cloudcity.completedRun";
export function completedRun(last: Turn, settings: ScaleSetting[]): CompletedRun {
  const { peakResponseTicks, totalCounterTicks, success } = last.turnResult;
  if (success === null || peakResponseTicks === null || settings.length !== turnCount) {
    throw new Error("閉場後に完走記録を作成してください");
  }
  return { missionId: "festival", ruleVersion: "1", settings, peakMaxResponseTicks: peakResponseTicks,
    finalCounterTicks: totalCounterTicks, performanceMet: peakResponseTicks <= 10 * ticksPerSecond,
    budgetMet: totalCounterTicks <= budget * ticksPerSecond };
}

function count(n: unknown) {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 8;
}

export function readRecord(storage: () => Pick<Storage, "getItem"> = () => window.localStorage): CompletedRun | null {
  try {
    const r = JSON.parse(storage().getItem(key) ?? "null");
    if (!r || typeof r.missionId !== "string" || typeof r.ruleVersion !== "string" ||
      !Number.isSafeInteger(r.finalCounterTicks) || r.finalCounterTicks < 0 ||
      !Number.isSafeInteger(r.peakMaxResponseTicks) || r.peakMaxResponseTicks < 0 ||
      typeof r.performanceMet !== "boolean" || typeof r.budgetMet !== "boolean" ||
      !Array.isArray(r.settings) || r.settings.length !== turnCount ||
      !r.settings.every((s: ScaleSetting) => s && (s.mode === "manual" ? count(s.count) :
        s.mode === "auto" && count(s.min) && count(s.max) && s.min <= s.max))) return null;
    return r;
  } catch { return null; }
}

export function saveRecord(run: CompletedRun, storage: () => Pick<Storage, "setItem"> = () => window.localStorage) {
  try { storage().setItem(key, JSON.stringify(run)); return true; }
  catch { return false; }
}

export function compareRuns(current: CompletedRun, previous: CompletedRun | null) {
  if (!previous || previous.missionId !== current.missionId || previous.ruleVersion !== current.ruleVersion) return null;
  return {
    savedTicks: previous.finalCounterTicks - current.finalCounterTicks,
    fasterTicks: previous.peakMaxResponseTicks - current.peakMaxResponseTicks,
  };
}

export function settingLabel(s: ScaleSetting) {
  return s.mode === "manual" ? '手動' + s.count + '台' : '自動' + s.min + '〜' + s.max + '台';
}
