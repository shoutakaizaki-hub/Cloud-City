import { compareRuns, settingLabel, type CompletedRun, type Turn } from "./records";
import { ticksPerSecond } from "./simulation";

export function units(ticks: number) {
  return (ticks / ticksPerSecond).toLocaleString("ja-JP", { maximumFractionDigits: 2 });
}

export function RunReview({ current, previous, saved, history }: {
  current: CompletedRun; previous: CompletedRun | null; saved: boolean; history: Turn[];
}) {
  const delta = compareRuns(current, previous);
  const visitors = history[4].nextState.visitors;
  const peaks = history.slice(2, 4).map((run, i) => {
    const start = history[i + 1].nextState.now;
    const cohort = visitors.filter(v => v.arrivedAt >= start && v.arrivedAt < run.nextState.now);
    const responses = cohort.map(v => v.finishedAt! - v.arrivedAt);
    return { intervals: run.turnResult.intervals, setting: current.settings[i + 2],
      longest: Math.max(...responses), late: responses.filter(t => t > 10 * ticksPerSecond).length };
  });
  return <section><h2>閉場レポート</h2>
    <p>性能目標 {current.performanceMet ? "達成" : "未達"}（第4ターンで10秒超過 {peaks[1].late}人）
      · 予算目標 {current.budgetMet ? "達成" : "未達"}（{units(current.finalCounterTicks)} / 800 pt）</p>
    <table><caption>同じ混雑条件での運営結果</caption><thead><tr><th>観測項目</th><th>第3ターン</th><th>第4ターン</th></tr></thead>
      <tbody><tr><th>受付設定</th>{peaks.map((p,i) => <td key={i}>{settingLabel(p.setting)}</td>)}</tr>
      <tr><th>20秒ごとの来場人数</th>{peaks.map((p,i) => <td key={i}>{p.intervals.map(v => v.arrivals).join(" → ")}</td>)}</tr>
      <tr><th>20秒ごとの目標台数</th>{peaks.map((p,i) => <td key={i}>{p.intervals.map(v => v.target).join(" → ")}</td>)}</tr>
      <tr><th>来場者の最長応答</th>{peaks.map((p,i) => <td key={i}>{units(p.longest)}秒</td>)}</tr></tbody>
    </table>
    {delta && previous ? <><h3>前回の完走との比較</h3>
      <p>費用 {units(previous.finalCounterTicks)} → {units(current.finalCounterTicks)} pt
        （{delta.savedTicks === 0 ? "同額" : units(Math.abs(delta.savedTicks)) + (delta.savedTicks > 0 ? " pt節約" : " pt増加")}）</p>
      <p>第4ターンの最長応答 {units(previous.peakMaxResponseTicks)} → {units(current.peakMaxResponseTicks)}秒
        （{delta.fasterTicks === 0 ? "同じ" : units(Math.abs(delta.fasterTicks)) + (delta.fasterTicks > 0 ? "秒短縮" : "秒増加")}）</p>
      <p>前回の設定順　{previous.settings.map(settingLabel).join(" → ")}<br/>
        今回の設定順　{current.settings.map(settingLabel).join(" → ")}</p></> :
      <p>{previous ? "ミッションまたはルール版が異なるため、今回の結果が新しい比較基準です。" : "初回の完走記録です。"}</p>}
    {!saved && <p role="status">このブラウザに保存できませんでした。</p>}
  </section>;
}
