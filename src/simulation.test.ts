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
