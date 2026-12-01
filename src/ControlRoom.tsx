import { type Turn } from "./records";
import { intervalTicks } from "./simulation";
import { units } from "./RunReview";

export function ControlRoom({ run }: { run?: Turn }) {
  const result = run?.turnResult;
  const state = run?.nextState;
  const status = result?.streetStatus ?? "正常";
  const waiting = result?.waiting ?? 0;
  const counters = state?.counters ?? [];
  return <section aria-label="街の管制画面">
    <h2>祭り会場の管制室</h2>
    <div className="festival" data-status={status}>
      <p><strong>街の状態　{status}</strong>　待機 {waiting}人 · 受付中 {result?.serving ?? 0}人 · 実稼働 {counters.length}台</p>
      <div className="booths" aria-hidden="true">{counters.map((c, i) =>
        <span key={i} className={c.visitorId === null ? "idle" : "busy"}>{i + 1}</span>)}</div>
      <div className="queue" aria-hidden="true">{Array.from({ length: waiting }, (_, i) => <i key={i}/>)}</div>
    </div>
    {result && state && <>
      <p>第4ターンの応答目標　{result.performance} · 今ターンの費用 {units(result.turnCounterTicks)} pt</p>
      <div className="observations" tabIndex={0} role="region" aria-label="区間別の観測結果">
        <table><caption>第{state.completedTurns}ターンの観測結果（開場からの秒数）</caption>
          <thead><tr>{["区間", "来場", "最大待機", "目標台数", "実稼働の推移", "最長応答", "未完了"].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{result.intervals.map(v => <tr key={v.start}>
            <th>{units(v.start)}–{units(v.start + intervalTicks)}秒</th>
            <td>{v.arrivals}人</td><td>{v.maxQueued}人</td><td>{v.target}台</td>
            <td>{v.activeCounts.map(s => units(s.at) + "秒 " + s.count + "台").join(" → ")}</td>
            <td>{v.maxResponseTicks === null ? "—" : units(v.maxResponseTicks) + "秒"}</td><td>{v.unfinished}人</td>
          </tr>)}</tbody>
        </table>
      </div>
      {result.extensionCounts.length > 0 && <p>閉場後の実稼働　{result.extensionCounts.map(s => units(s.at) + "秒 " + s.count + "台").join(" → ")}</p>}
    </>}
  </section>;
}
