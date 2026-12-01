// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, beforeEach, afterEach, vi } from "vitest";
import App from "./App";
import { readRecord } from "./records";

let clock: number;
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<App/>));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function choose(index: number, value: string) {
  const field = host.querySelectorAll<HTMLInputElement | HTMLSelectElement>("select, input")[index];
  act(() => {
    field.value = value;
    field.dispatchEvent(new Event(index === 0 ? "change" : "input", { bubbles: true }));
  });
}
function next() {
  clock += 1000;
  act(() => host.querySelector("button")!.click());
}
function play(plan: (number | "auto")[]) {
  for (const step of plan) {
    if (step === "auto") {
      choose(0, "auto");
      choose(1, "1");
      choose(2, "6");
    } else {
      choose(0, "manual");
      choose(1, String(step));
    }
    next();
  }
}

it("完走→再挑戦を中断→再読み込み→完走で前回からの99 pt節約を表示する", () => {
  play([1, 2, 4, 4, 2]);
  expect(host.textContent).toContain("初回の完走記録");
  expect(readRecord()?.finalCounterTicks).toBe(2340);
  next();
  play([8]);
  expect(readRecord()?.finalCounterTicks).toBe(2340);
  act(() => root.unmount());
  root = createRoot(host);
  act(() => root.render(<App/>));
  play([1, 2, 3, "auto", 2]);
  expect(host.textContent).toContain("99 pt節約");
  expect(host.textContent).toContain("6秒増加");
  expect(host.textContent).toContain("性能目標 達成");
  expect(readRecord()?.finalCounterTicks).toBe(2043);
});

it("異なるルール版を新しい比較基準に切り替える", () => {
  play([5, 5, 5, 5, 5]);
  expect(host.textContent).toContain("予算目標 未達");
  const key = localStorage.key(0)!;
  localStorage.setItem(key, JSON.stringify({ ...readRecord(), ruleVersion: "old" }));
  next();
  play([1, 2, 2, 2, 2]);
  expect(host.textContent).toContain("新しい比較基準");
  expect(host.textContent).toContain("性能目標 未達");
  expect(host.textContent).not.toContain("前回の完走との比較");
});

it("壊れた記録や保存拒否があっても閉場結果を表示する", () => {
  localStorage.setItem("cloudcity.completedRun", "{");
  const write = vi.spyOn(window, "localStorage", "get").mockImplementation(() => { throw Error(); });
  try {
    play([1, 2, 4, 4, 2]);
    expect(host.textContent).toContain("ミッション成功");
    expect(host.textContent).toContain("保存できませんでした");
  } finally { write.mockRestore(); }
});

it("方式別の下書きを復元し、入力中は時間も費用も進めない", () => {
  choose(1, "3");
  choose(0, "auto");
  const values = () => Array.from(host.querySelectorAll("input"), field => field.value);
  expect(values()).toEqual(["3", "8"]);
  choose(1, "1");
  choose(2, "6");
  choose(0, "manual");
  expect(values()).toEqual(["3"]);
  choose(0, "auto");
  expect(values()).toEqual(["1", "6"]);
  expect(host.textContent).toContain("60〜360 pt");
  expect(host.textContent).toContain("経過時間0 秒累計費用0 pt");
});

it("有効な境界値を許可し、不正な入力は理由を示して修正を待つ", () => {
  const button = () => host.querySelector("button")!;
  for (const value of ["", "0", "9", "1.5"]) {
    choose(1, value);
    expect(button().disabled).toBe(true);
    expect(host.querySelector('[aria-invalid="true"]')).toBeTruthy();
  }
  for (const value of ["1", "8"]) {
    choose(1, value);
    expect(button().disabled).toBe(false);
  }
  choose(0, "auto");
  choose(1, "1");
  expect(button().disabled).toBe(false);
  choose(2, "3");
  choose(1, "4");
  expect(host.textContent).toContain("最大台数は最小台数以上");
  expect(button().disabled).toBe(true);
  choose(1, "3");
  expect(button().disabled).toBe(false);
});

it("直前の自動運営の最終目標台数を手動に引き継ぐ", () => {
  play([1, 2, "auto"]);
  choose(0, "manual");
  expect(host.querySelector("input")!.value).toBe("3");
  expect(host.textContent).toContain("180 pt");
});

it("残り予算超過は警告し、有効な設定なら開始できる", () => {
  play([8, 3]);
  choose(1, "3");
  expect(host.textContent).toContain("概算が残り予算を超える");
  next();
  expect(host.textContent).toContain("第3ターン終了");
});

it("開始を連打しても第1ターンだけ進行する", () => {
  choose(0, "auto");
  choose(2, "6");
  choose(0, "manual");
  next();
  clock += 50;
  act(() => host.querySelector("button")!.click());
  expect(host.textContent).toContain("第2ターンの受付設定");
  expect(host.textContent).toContain("経過時間60 秒累計費用60 pt");
  expect(host.textContent).toContain("受付完了 15人");
});
