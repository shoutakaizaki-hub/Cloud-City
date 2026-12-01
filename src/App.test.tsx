import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import App from "./App";

it("初期画面にプロジェクト名とミッション名を表示する", () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain("<h1>CloudCity</h1>");
  expect(html).toContain("街のお祭りを支えよう");
});
