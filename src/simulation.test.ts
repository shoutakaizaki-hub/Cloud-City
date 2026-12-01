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
