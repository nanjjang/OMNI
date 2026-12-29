// Render the public link preview from the same local type, vector brand
// mark and linework used by the app. No remote assets or account required.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { decorate, fonts } from "./art.js";
const mark = readFileSync("index.html", "utf8").match(
  /<strong class="brand">(<svg[^]*?<\/svg>)/,
)[1];
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(
    decorate(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
${fonts()}
* {box-sizing:border-box}
body{margin:0;padding:58px 66px;font:600 20px manrope,sans-serif;background:#f3f5fd;color:#141d38}
header,footer,article>div{display:flex;align-items:center}
header{gap:15px;font-weight:850;font-size:36px;letter-spacing:-2px}
header svg{width:53px;height:53px}
aside{margin-left:auto;display:flex;align-items:center;gap:13px;color:#565e78;font:500 18px jetbrains-mono;letter-spacing:0}
aside i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#05ac8c;box-shadow:0 0 0 6px #09a78b14}
h1{margin:80px 0 0;font-size:75px;letter-spacing:-4.8px;line-height:1.1;font-weight:830}
em{font-style:normal;color:#5045df}
.wave{position:absolute;width:696px;top:126px;right:-42px;opacity:.9}
.wave svg{display:block;width:100%}
article{position:absolute;right:65px;top:257px;width:435px;border-radius:25px;overflow:hidden;box-shadow:0 26px 50px -18px #434c9338,0 5px 10px #434c930b;background:white;border:1px solid #dbe0f1}
article>div{padding:21px 24px;gap:13px;font-weight:820;letter-spacing:-.6px}
.icon{height:24px;width:24px;color:#5149df}
article>div b{margin-left:auto;font:500 14px jetbrains-mono;color:#58617e}
.source{padding:7px 24px 24px;font:500 20px jetbrains-mono}
mark{color:#423dc0;background:#ecebff;border-radius:6px;padding:3px}
mark:last-child{color:#087059;background:#d6faf1}
pre{margin:0;padding:22px 26px;background:#171c35;color:#f6f7ff;font:520 21px/1.8 jetbrains-mono}
u{color:#c2beff;text-decoration:none}
s{color:#68ebce;text-decoration:none}
footer{position:absolute;left:68px;bottom:60px;color:#485676;letter-spacing:-.55px;gap:14px;font-size:22px}
footer b{font-weight:550}
footer span{height:4px;width:4px;border-radius:50%;background:#7e85a7}
</style>
<header>${mark}OMNI<aside><i></i> Runs locally</aside></header>
<div class="wave">@wave</div>
<h1>One example.<br><em>A tool you<br>can share.</em></h1>
<article><div>@icon(TextSelect)Parcel labels<b>3 records</b></div><section class="source">Parcel <mark>0041</mark> to <mark>Seoul</mark></section><pre><u>0041</u>  →  <s>Seoul</s>
<u>0052</u>  →  <s>New York</s>
<u>0086</u>  →  <s>Lisbon</s></pre></article>
<footer>@icon(ArrowUpRight)<b>github.com/nanjjang/OMNI</b><span></span>MIT</footer>
</html>`),
  );
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "docs/social.png" });
} finally {
  await browser.close();
}
