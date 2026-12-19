// 静的サイトをビルドする（Bun）。出力は ./dist（index.html + assets/）。
// GitHub Pages へは dist の中身をそのまま置く。公開時のビルドは不要。
import tailwind from "bun-plugin-tailwind";
import { writeFile, rm } from "node:fs/promises";

await rm("./dist", { recursive: true, force: true });
const result = await Bun.build({
  entrypoints: ["./src/main.tsx"],
  outdir: "./dist/assets",
  minify: true,
  target: "browser",
  naming: "[name]-[hash].[ext]",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwind],
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
let js = "", css = "";
for (const o of result.outputs) {
  const name = o.path.split("/").pop();
  if (name.endsWith(".js")) js = name;
  if (name.endsWith(".css")) css = name;
  console.log("built", name, o.size);
}
if (!js) { console.error("JS output not found"); process.exit(1); }
// 画像は src/assets/camp-image.ts に base64 埋め込み済み（バイナリファイルなし）

const html = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="description" content="小学1年生80字・2年生160字の漢字チェック＆再テスト。A/B/C判定、文章形式の再テスト、書き順、基礎学習、ぬりえ、印刷シート。" />
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E6%BC%A2%3C/text%3E%3C/svg%3E" />
    <title>漢字チェック＆再テスト</title>
${css ? `    <link rel="stylesheet" href="./assets/${css}" />` : ""}
  </head>
  <body>
    <div id="root"></div>
    <noscript>このアプリを使うにはJavaScriptを有効にしてください。</noscript>
    <script src="./assets/${js}" type="module"></script>
  </body>
</html>
`;
await writeFile("./dist/index.html", html);
console.log("dist/index.html written; js=", js, "css=", css);
