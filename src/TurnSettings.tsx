import { useState } from "react";
import { ticksPerSecond, type ScaleSetting } from "./simulation";

function invalid(value: string) {
  if (!value.trim()) return "台数を入力してください。";
  if (!/^\d+$/.test(value.trim())) return "整数を入力してください。";
  return Number(value) < 1 || Number(value) > 8 ? "1〜8台で指定してください。" : "";
}

function CountField({ label, value, error, change }: {
  label: string; value: string; error: string; change: (value: string) => void;
}) {
  return <label>{label}
    <input inputMode="numeric" value={value} aria-invalid={Boolean(error)}
      onInput={event => change(event.currentTarget.value)} />
    {error && <small>{error}</small>}
  </label>;
}

export function TurnSettings({ turn, previous, lastTarget, remainingTicks, start }: {
  turn: number; previous?: ScaleSetting; lastTarget: number; remainingTicks: number;
  start: (setting: ScaleSetting) => void;
}) {
  const [mode, setMode] = useState(previous?.mode ?? "manual");
  const [manual, setManual] = useState(String(previous?.mode === "manual" ? previous.count : lastTarget));
  const [minimum, setMinimum] = useState<string | null>(previous?.mode === "auto" ? String(previous.min) : null);
  const [maximum, setMaximum] = useState(previous?.mode === "auto" ? String(previous.max) : "8");
  const min = minimum ?? manual;
  const low = Number(mode === "manual" ? manual : min);
  const high = mode === "manual" ? low : Number(maximum);
  const minError = invalid(min);
  const maxError = invalid(maximum) || (!minError && low > high ? "最大台数は最小台数以上にしてください。" : "");
  const valid = mode === "manual" ? !invalid(manual) : !minError && !maxError;

  return <section><h2>第{turn}ターンの受付設定</h2>
    <p>受付1台につき毎秒1 ptを消費し、1人を4秒で案内します。</p>
    {turn === 1 && <p>開場時は20秒に5人が来場します。祭りが進むと混雑が増します。</p>}
    {turn === 4 && <p>次のターンも同じピークが続きます。</p>}
    <div className="controls"><label>調整方式<select value={mode} onChange={event => {
      if (event.target.value === "auto") {
        if (minimum === null) setMinimum(manual);
        setMode("auto");
      } else setMode("manual");
    }}><option value="manual">手動</option><option value="auto">自動</option></select></label>
    {mode === "manual" ? <CountField label="受付台数" value={manual} error={invalid(manual)} change={setManual}/> :
      <><CountField label="最小台数" value={min} error={minError} change={setMinimum}/>
        <CountField label="最大台数" value={maximum} error={maxError} change={setMaximum}/></>}
    </div>
    {mode === "auto" && <p>20秒ごとに待機人数と来場見込みから受付台数を調整します。</p>}
    {valid && <p>次の60秒の概算　{low * 60}{low !== high && '〜' + high * 60} pt
      <br/><small>減台後の受付終了待ちと閉場後の延長費用は別途加算されます。</small></p>}
    {valid && high * 60 * ticksPerSecond > remainingTicks && <p role="status">概算が残り予算を超える可能性があります。</p>}
    <button disabled={!valid} onClick={() => {
      if (valid) start(mode === "manual" ? { mode, count: low } : { mode, min: low, max: high });
    }}>第{turn}ターンを開始</button>
  </section>;
}
