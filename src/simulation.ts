export const ticksPerSecond = 3;
const intervalTicks = 20 * ticksPerSecond;
const serviceTicks = 4 * ticksPerSecond;
const arrivalsPerInterval = [5, 5, 5];

interface Visitor {
  id: number;
  arrivedAt: number;
  finishedAt: number | null;
  startedAt: number | null;
}

interface Counter {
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

export function advanceTurn(current: SimulationState, setting: { mode: "manual"; count: number }) {
  if (current.completedTurns !== 0) throw new Error("第1ターンは完了しています");
  if (!Number.isInteger(setting.count) || setting.count < 1 || setting.count > 8) {
    throw new Error("受付台数には1〜8の整数を指定してください");
  }

  const state = structuredClone(current);
  state.counters = Array.from({ length: setting.count }, () => ({ visitorId: null, dueAt: null }));
  const intervals = arrivalsPerInterval.map(() => ({ arrivals: 0, maxQueued: 0 }));
  const end = intervals.length * intervalTicks;

  for (let tick = 0; tick <= end; tick++) {
    if (tick > 0) state.totalCounterTicks += state.counters.length;
    for (const counter of state.counters) {
      if (counter.visitorId !== null && counter.dueAt === tick) {
        state.visitors[counter.visitorId].finishedAt = tick;
        counter.visitorId = null;
        counter.dueAt = null;
      }
    }
    // At the turn boundary, finish existing work before pausing for the next setting.
    if (tick === end) break;

    const index = Math.floor(tick / intervalTicks);
    const interval = intervals[index];
    const spacing = intervalTicks / arrivalsPerInterval[index];
    if ((tick % intervalTicks) % spacing === 0) {
      const id = state.visitors.length;
      state.visitors.push({ id, arrivedAt: tick, finishedAt: null, startedAt: null });
      state.queue.push(id);
      interval.arrivals++;
    }
    for (const counter of state.counters) {
      if (counter.visitorId !== null || state.queue.length === 0) continue;
      const id = state.queue.shift()!;
      state.visitors[id].startedAt = tick;
      counter.visitorId = id;
      counter.dueAt = tick + serviceTicks;
    }
    interval.maxQueued = Math.max(interval.maxQueued, state.queue.length);
  }
  state.now = end;
  state.completedTurns = 1;
  const completed = state.visitors.filter(v => v.finishedAt !== null);
  return {
    nextState: state,
    turnResult: {
      intervals,
      completed: completed.length,
      maxResponseTicks: Math.max(...completed.map(v => v.finishedAt! - v.arrivedAt)),
      waiting: state.queue.length,
      serving: state.counters.filter(c => c.visitorId !== null).length,
      totalCounterTicks: state.totalCounterTicks,
    },
  };
}
