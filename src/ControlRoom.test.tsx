import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { advanceTurn, initialState } from "./simulation";
import { ControlRoom } from "./ControlRoom";

it("初期状態と混雑時の人数・区間を文字でも読める", () => {
  expect(renderToStaticMarkup(<ControlRoom/>)).toContain("正常");
  const setting = { mode: "manual", count: 1 } as const;
  const first = advanceTurn(initialState(), setting);
  const second = advanceTurn(first.nextState, setting);
  const html = renderToStaticMarkup(<ControlRoom run={second}/>);
  expect(second.turnResult.streetStatus).toBe("混雑中");
  expect(html).toContain("混雑中");
  expect(html).toContain("実稼働");
  expect(html).toContain("未完了");
  expect(html).toContain("60–80秒");
});
