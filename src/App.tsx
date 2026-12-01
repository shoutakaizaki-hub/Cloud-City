import { useState } from "react";
import { advanceTurn, budget, initialState, ticksPerSecond, turnCount, type ScaleSetting } from "./simulation";
import "./style.css";

import { completedRun, readRecord, saveRecord, type Turn, type CompletedRun } from "./records";
import { RunReview, units } from "./RunReview";

const counts = Array.from({ length: 8 }, (_, index) => index + 1);
function CountSelect({ label, value, change }: { label: string; value: number; change: (n: number) => void }) {
  return <label>{label}<select value={value} onChange={event => change(Number(event.target.value))}>
    {counts.map(n => <option key={n} value={n}>{n} 台</option>)}
  </select></label>;
}
export default function App() {
  const [history, setHistory] = useState<Turn[]>([]);
  const [settings, setSettings] = useState<ScaleSetting[]>([]);
  const [previous, setPrevious] = useState<CompletedRun | null>(null);
  const [review, setReview] = useState<{ current: CompletedRun; saved: boolean } | null>(null);
  const run = history.at(-1);
  const [setting, setSetting] = useState<ScaleSetting>({ mode: "manual", count: 1 });
  const state = run?.nextState;
  const result = run?.turnResult;
  const turns = state?.completedTurns ?? 0;
  const finished = turns === turnCount;
  function startTurn() {
    if (turns === 0) setPrevious(readRecord());
    const next = advanceTurn(state ?? initialState(), setting);
    const plan = [...settings, setting];
    setHistory([...history, next]);
    setSettings(plan);
    if (next.turnResult.success !== null) {
      const current = completedRun(next, plan);
      setReview({ current, saved: saveRecord(current) });
    }
  }

  function retry() {
    setHistory([]);
    setSettings([]);
    setReview(null);
    setPrevious(null);
    setSetting({ mode: "manual", count: 1 });
  }
  return <main>
    <header><h1>CloudCity</h1><p>人口爆発 ― 街のお祭りを支えよう</p></header>
    <p>全5ターンで来場者を案内します。予算は800 pt。混雑のピークとなる第4ターンの来場者全員が、到着から10秒以内に受付を終えると応答目標を達成します。</p>
    <section className="metrics" aria-label="運営状況">
      <div>経過時間<strong>{units(state?.now ?? 0)} 秒</strong></div>
      <div>累計費用<strong>{units(state?.totalCounterTicks ?? 0)} pt</strong></div>
      <div>残り予算<strong>{units(budget * ticksPerSecond - (state?.totalCounterTicks ?? 0))} pt</strong></div>
    </section>
    {result && <section aria-live="polite">
      <h2>{finished ? (result.success ? "ミッション成功" : "ミッション失敗") : '第' + turns + 'ターン終了'}</h2>
      <p>受付完了 {result.completed}人 · 待機中 {result.waiting}人 · 対応中 {result.serving}人</p>
      <table><caption>第{turns}ターンの観測結果</caption>
        <thead><tr>{["経過区間", "来場", "目標台数", "最大待機"].map(s => <th key={s}>{s}</th>)}</tr></thead>
        <tbody>{result.intervals.map((v, index) => <tr key={index}><th>{index * 20}–{(index + 1) * 20}秒</th>
          <td>{v.arrivals}人</td><td>{v.target}台</td><td>{v.maxQueued}人</td></tr>)}</tbody>
      </table>
    </section>}
    {review && <RunReview current={review.current} previous={previous} saved={review.saved} history={history}/>}
    {finished ? <button onClick={retry}>もう一度挑戦</button> :
      <section><h2>第{turns + 1}ターンの受付設定</h2>
        <p>受付1台につき毎秒1 ptを消費し、1人を4秒で案内します。</p>
        <div className="controls"><label>調整方式<select value={setting.mode} onChange={event => setSetting(event.target.value === setting.mode ? setting : setting.mode === "manual"
          ? { mode: "auto", min: setting.count, max: 8 }
          : { mode: "manual", count: result?.intervals.at(-1)?.target ?? setting.min })}>
          <option value="manual">手動</option><option value="auto">自動</option>
        </select></label>
        {setting.mode === "manual" ? <CountSelect label="受付台数" value={setting.count} change={count => setSetting({ mode: "manual", count })}/> :
          <><CountSelect label="最小台数" value={setting.min} change={min => setSetting({ mode: "auto", min, max: Math.max(min, setting.max) })}/>
          <CountSelect label="最大台数" value={setting.max} change={max => setSetting({ mode: "auto", max, min: Math.min(max, setting.min) })}/></>}
        </div>
        {setting.mode === "auto" && <p>20秒ごとに待機人数と来場見込みから受付台数を調整します。</p>}
        <button onClick={startTurn}>第{turns + 1}ターンを開始</button>
      </section>}
  </main>;
}
