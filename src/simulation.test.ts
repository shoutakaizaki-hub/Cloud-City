import { expect, it } from "vitest";
import { advanceTurn, initialState } from "./simulation";

it("手動1台で第1ターンを完了し、60秒地点で第2ターンの来場前に停止する", () => {
  const state = initialState();
  const before = structuredClone(state);
  const { nextState, turnResult } = advanceTurn(state, { mode: "manual", count: 1 });

  expect(state).toEqual(before);
  expect(nextState.now).toBe(180);
  expect(nextState.completedTurns).toBe(1);
  expect(nextState.visitors).toHaveLength(15);
  expect(nextState.visitors.at(-1)).toMatchObject({ arrivedAt: 168, finishedAt: 180 });
  expect(nextState.visitors.every(v => v.finishedAt === v.arrivedAt + 12)).toBe(true);
  expect(turnResult.intervals.map(i => i.arrivals)).toEqual([5, 5, 5]);
  expect(turnResult.intervals.map(i => i.maxQueued)).toEqual([0, 0, 0]);
  expect(turnResult).toMatchObject({ waiting: 0, serving: 0, totalCounterTicks: 180 });
});

import type { ScaleSetting } from "./simulation";

const auto: ScaleSetting = { mode: "auto", min: 1, max: 6 };
it.each([
  { plan: [1, 2, 4, 4, 2], cost: 780, peak: 12, success: true },
  { plan: [1, 2, 3, auto, 2], cost: 681, peak: 30, success: true },
  { plan: [5, 5, 5, 5, 5], cost: 1500, peak: 12, success: false },
  { plan: [1, 2, 2, 2, 2], cost: 624, peak: 190, success: false },
])("受付計画に応じて費用とピーク応答を判定する ($cost pt)", ({ plan, cost, peak, success }) => {
  let state = initialState();
  for (const step of plan) {
    const result = advanceTurn(state, typeof step === "number" ? { mode: "manual", count: step } : step);
    state = result.nextState;
    if (state.completedTurns === 5) {
      expect(result.turnResult).toMatchObject({
        totalCounterTicks: cost * 3, peakResponseTicks: peak, success, waiting: 0, serving: 0,
      });
      expect(state.visitors).toHaveLength(150);
      expect(state.visitors.every(v => v.finishedAt !== null)).toBe(true);
    } else expect(result.turnResult.success).toBeNull();
  }
});

import { peakPerformance, streetStatus, withinBudget } from "./simulation";

it("画面停止時の待機人数を20秒前と比較する", () => {
  expect(streetStatus(0, 4)).toBe("正常");
  expect(streetStatus(2, 4)).toBe("回復中");
  expect(streetStatus(2, 2)).toBe("混雑中");
  expect(streetStatus(4, 2)).toBe("混雑中");
});

it("予算と性能の境界、未完了者の期限超過を区別する", () => {
  const v = { id: 0, arrivedAt: 0, startedAt: null, finishedAt: null };
  expect(withinBudget(2400)).toBe(true);
  expect(withinBudget(2401)).toBe(false);
  expect(peakPerformance([], 0)).toBe("対象前");
  expect(peakPerformance([v], 30)).toBe("判定待ち");
  expect(peakPerformance([v], 31)).toBe("未達");
  expect(peakPerformance([{ ...v, finishedAt: 30 }], 45)).toBe("達成");
  expect(peakPerformance([{ ...v, finishedAt: 31 }], 45)).toBe("未達");
});

it("未完了者を到着区間に残し、閉場後の稼働と費用を確定する", () => {
  let state = initialState();
  for (let turn = 1; turn <= 4; turn++) {
    const run = advanceTurn(state, { mode: "manual", count: 1 });
    state = run.nextState;
    for (const interval of run.turnResult.intervals) {
      const cohort = state.visitors.filter(v => v.arrivedAt >= interval.start && v.arrivedAt < interval.start + 60);
      const done = cohort.filter(v => v.finishedAt !== null);
      expect(interval.unfinished).toBe(cohort.length - done.length);
      expect(interval.maxResponseTicks).toBe(done.length ? Math.max(...done.map(v => v.finishedAt! - v.arrivedAt)) : null);
    }
  }
  const final = advanceTurn(state, { mode: "auto", min: 1, max: 2 });
  expect(final.nextState.now).toBeGreaterThan(900);
  expect(final.turnResult.extensionCounts.at(-1)).toEqual({ at: final.nextState.now, count: 0 });
  expect(final.turnResult.streetStatus).toBe("正常");
  expect(final.turnResult.performance).toBe("未達");
  expect(final.nextState.counters).toHaveLength(0);
  expect(advanceTurn(state, { mode: "auto", min: 1, max: 2 })).toEqual(final);
});

it("減台時に処理中の受付だけ完了まで課金する", () => {
  for (const idle of [true, false]) {
    const state = initialState();
    state.visitors = [3, 6, 12].map((_, id) => ({ id, arrivedAt: -12, startedAt: -3, finishedAt: null }));
    state.counters = [3, 6, 12].map((dueAt, id) => ({
      dueAt: idle && id === 0 ? null : dueAt, visitorId: idle && id === 0 ? null : id, draining: false,
    }));
    const run = advanceTurn(state, { mode: "manual", count: 2 });
    expect(run.turnResult.totalCounterTicks).toBe(360 + (idle ? 0 : 3));
    expect(run.turnResult.intervals[0].activeCounts).toEqual(idle ? [{ at: 0, count: 2 }] :
      [{ at: 0, count: 3 }, { at: 3, count: 2 }]);
  }
});
