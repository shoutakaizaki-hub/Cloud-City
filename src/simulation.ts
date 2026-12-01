export const ticksPerSecond = 3;
const intervalTicks = 20 * ticksPerSecond;
const serviceTicks = 4 * ticksPerSecond;
const turnTicks = 3 * intervalTicks;
const schedule = [[5, 5, 5], [5, 10, 10], [10, 20, 15], [10, 20, 15], [10, 5, 5]];
export const budget = 800;
export const turnCount = schedule.length;
export type ScaleSetting = { mode: "manual"; count: number } | { mode: "auto"; min: number; max: number };

interface Visitor {
  id: number;
  arrivedAt: number;
  finishedAt: number | null;
  startedAt: number | null;
}

interface Counter {
  draining: boolean;
  visitorId: number | null;
  dueAt: number | null;
}

interface SimulationState {
  now: number;
  completedTurns: number;
  totalCounterTicks: number;
  visitors: Visitor[];
  counters: Counter[];
  queue: number[];
}

export function initialState(): SimulationState {
  return { now: 0, completedTurns: 0, totalCounterTicks: 0, visitors: [], counters: [], queue: [] };
}

function resize(state: SimulationState, target: number) {
  // A counter scheduled to close finishes its current visitor before leaving.
  const active = state.counters.filter(c => !c.draining);
  const closing = active.length - target;
  if (closing > 0) {
    active.sort((a, b) => (a.dueAt ?? -1) - (b.dueAt ?? -1));
    for (const counter of active.slice(0, closing)) counter.draining = true;
    state.counters = state.counters.filter(c => !c.draining || c.visitorId !== null);
  } else {
    for (let i = 0; i < -closing; i++) {
      state.counters.push({ visitorId: null, dueAt: null, draining: false });
    }
  }
}

function validCount(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 8;
}

export function advanceTurn(current: SimulationState, setting: ScaleSetting) {
  const arrivals = schedule[current.completedTurns];
  if (!arrivals) throw new Error("全ターンが終了しています");
  const valid = setting.mode === "manual" ? validCount(setting.count)
    : validCount(setting.min) && validCount(setting.max) && setting.min <= setting.max;
  if (!valid) throw new Error("受付台数には1〜8の有効な範囲を指定してください");

  const state = structuredClone(current);
  const start = state.now;
  const end = start + turnTicks;
  const finalTurn = current.completedTurns === turnCount - 1;
  const intervals = arrivals.map(() => ({ arrivals: 0, maxQueued: 0, target: 0 }));
  let tick = start;
  for (;; tick++) {
    if (tick > start) state.totalCounterTicks += state.counters.length;
    for (const counter of state.counters) {
      if (counter.visitorId !== null && counter.dueAt === tick) {
        state.visitors[counter.visitorId].finishedAt = tick;
        counter.visitorId = null;
        counter.dueAt = null;
      }
    }
    state.counters = state.counters.filter(c => !c.draining || c.visitorId !== null);
    if (tick >= end && (!finalTurn || (!state.queue.length && state.counters.every(c => c.visitorId === null)))) break;

    const elapsed = tick - start;
    const index = Math.floor(elapsed / intervalTicks);
    const load = arrivals[index] ?? 0;
    const interval = intervals[index];
    if (elapsed % intervalTicks === 0) {
      const target = setting.mode === "manual" ? setting.count :
        Math.min(setting.max, Math.max(setting.min, Math.ceil((state.queue.length + load) / 5)));
      resize(state, target);
      if (interval) interval.target = target;
    }
    if (load && (elapsed % intervalTicks) % (intervalTicks / load) === 0) {
      const id = state.visitors.length;
      state.visitors.push({ id, arrivedAt: tick, finishedAt: null, startedAt: null });
      state.queue.push(id);
      interval.arrivals++;
    }
    for (const counter of state.counters) {
      if (!state.queue.length) break;
      if (counter.draining || counter.visitorId !== null) continue;
      const id = state.queue.shift()!;
      state.visitors[id].startedAt = tick;
      counter.visitorId = id;
      counter.dueAt = tick + serviceTicks;
    }
    if (interval) interval.maxQueued = Math.max(interval.maxQueued, state.queue.length);
  }
  state.now = tick;
  state.completedTurns++;
  const cohort = state.visitors.filter(v => v.arrivedAt >= start);
  const peak = state.visitors.filter(v => v.arrivedAt >= 3 * turnTicks && v.arrivedAt < 4 * turnTicks);
  const peakResponseTicks = peak.length && peak.every(v => v.finishedAt !== null)
    ? Math.max(...peak.map(v => v.finishedAt! - v.arrivedAt)) : null;
  return {
    nextState: state,
    turnResult: {
      intervals,
      completed: state.visitors.filter(v => v.finishedAt !== null && v.finishedAt > start).length,
      maxResponseTicks: cohort.every(v => v.finishedAt !== null)
        ? Math.max(...cohort.map(v => v.finishedAt! - v.arrivedAt)) : null,
      waiting: state.queue.length,
      serving: state.counters.filter(c => c.visitorId !== null).length,
      totalCounterTicks: state.totalCounterTicks,
      peakResponseTicks,
      success: finalTurn ? state.totalCounterTicks <= budget * ticksPerSecond &&
        peakResponseTicks !== null && peakResponseTicks <= 10 * ticksPerSecond : null,
    },
  };
}
