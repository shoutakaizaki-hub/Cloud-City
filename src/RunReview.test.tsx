// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, beforeEach, afterEach, vi } from "vitest";
import App from "./App";
import { readRecord } from "./records";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<App/>));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function choose(index: number, value: string) {
  const field = host.querySelectorAll("select")[index];
  act(() => {
    field.value = value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
function next() {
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
