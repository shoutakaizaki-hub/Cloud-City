import { useState } from "react";
import { advanceTurn, initialState, ticksPerSecond } from "./simulation";

export default function App() {
  const [run, setRun] = useState<ReturnType<typeof advanceTurn> | null>(null);
  return (
    <main>
      <h1>CloudCity</h1>
      <p>人口爆発 ― 街のお祭りを支えよう</p>
      {run ? (
        <section aria-live="polite">
          <h2>第1ターン終了</h2>
          <p>{run.nextState.now / ticksPerSecond}秒経過 · 受付完了 {run.turnResult.completed}人</p>
          <p>最大待機 {Math.max(...run.turnResult.intervals.map(i => i.maxQueued))}人 · 最長応答 {run.turnResult.maxResponseTicks / ticksPerSecond}秒</p>
          <p>使用額 {run.turnResult.totalCounterTicks / ticksPerSecond} pt</p>
        </section>
      ) : (
        <section>
          <h2>開場準備</h2>
          <p>手動1台 · 60秒の概算 60 pt</p>
          <button onClick={() => setRun(previous => previous ?? advanceTurn(initialState(), { mode: "manual", count: 1 }))}>
            第1ターンを開始
          </button>
        </section>
      )}
    </main>
  );
}
