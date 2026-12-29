// Draws the pictures of the organization page. Run it in a checkout of the app, because it uses
// the fonts, the logo, the demo wardrobe and the screenshots of the app:
//   npx tsx ../.github/design/render.mts
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const APP = process.cwd();
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../profile/assets");
const need = createRequire(path.join(APP, "package.json"));
const sharp = need("sharp");
const { chromium } = need("@playwright/test");
const { renderCutout } = await import(pathToFileURL(path.join(APP, "demo/render.ts")).href);
const { createWardrobe } = await import(pathToFileURL(path.join(APP, "demo/wardrobe.ts")).href);

const RED = "#ff3b30", BLACK = "#0b0b0b", BONE = "#f2f0eb", TILE = "#d6d3cb";
const TEXT = {
  en: { question: ["What do I", "wear today?"], install: "Install", docs: "Documentation" },
  de: { question: ["Was ziehe ich", "heute an?"], install: "Installieren", docs: "Dokumentation" },
};

const data = (file: string, type: string) => `data:${type};base64,${readFileSync(path.join(APP, file)).toString("base64")}`;
const font = (family: string, file: string, more = "") => `@font-face{font-family:"${family}";src:url(${data(`public/fonts/v1/${file}.woff2`, "font/woff2")});${more}}`;
const mark = readFileSync(path.join(APP, "docs/assets/branding/mark-dark.svg"), "utf8").replace(/ (width|height|fill)="[^"]*"/g, "");
const logo = (size: number, markColor: string, wordColor: string) =>
  `<div class="logo" style="font-size:${size}px;color:${wordColor}"><i style="color:${markColor}">${mark}</i><span>OUTFITNOISE</span></div>`;

const css = `${font("Exo 2", "exo-2-latin", "font-weight:900;font-style:italic")}${font("Anton", "anton-latin")}${font("Barlow Condensed", "barlow-condensed-700-latin", "font-weight:700")}
*{box-sizing:border-box;margin:0}body{width:max-content;background:transparent}
.logo{display:inline-flex;align-items:center;gap:.35cap;font:italic 900 1em/1 "Exo 2";white-space:nowrap}.logo span{letter-spacing:-.016em}
.logo i{display:block}.logo svg{display:block;height:1.35cap;width:auto;fill:currentColor}
.banner{position:relative;overflow:hidden;width:840px;height:300px}
.banner .logo{position:absolute;left:32px;top:32px}
.banner h1{position:absolute;left:30px;bottom:26px;font:400 73px/1.08 Anton;text-transform:uppercase;letter-spacing:-.005em;white-space:nowrap}
.rail{position:absolute;right:0;top:0;bottom:0;width:400px;background:${RED};overflow:hidden}
.rail::before{content:"";position:absolute;left:0;right:0;top:30px;height:5px;background:${BLACK}}
.piece{position:absolute;top:26px;transform:translateX(-50%)}.piece svg{display:block;margin:0 auto -5px;width:26px;height:36px}.piece img{display:block;width:100%}
.show{position:relative;overflow:hidden;width:840px;height:516px;background:${TILE}}
.shot{position:absolute;background-size:cover;background-position:top left;box-shadow:0 0 0 6px ${TILE}}.phone{width:150px;height:325px}
.button{display:inline-block;padding:0 28px;font:700 21px/48px "Barlow Condensed";letter-spacing:.02em;text-transform:uppercase}`;

const pieces = createWardrobe(60, 7) as { key: string }[];
const hook = `<svg viewBox="0 0 26 36" fill="none" stroke="${BLACK}" stroke-width="3" stroke-linecap="round"><path d="M13 36V20C13 15 20 14 20 8A7 7 0 0 0 6 8"/></svg>`;
const hang = async (key: string, x: number, width: number) => {
  const item = pieces.find((piece) => piece.key === key);
  if (!item) throw new Error(`No piece ${key} in the demo wardrobe`);
  const picture = await sharp(await renderCutout(item)).trim().resize({ width: width * 2 }).png().toBuffer();
  return `<div class="piece" style="left:${x}px;width:${width}px">${hook}<img src="data:image/png;base64,${picture.toString("base64")}"></div>`;
};
const rail = (await Promise.all([hang("mantel-grau", 62, 170), hang("hemd-weiss", 160, 170), hang("jacke-regen", 258, 180), hang("cardigan-camel", 354, 175)])).join("");

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 900, height: 700 } });
mkdirSync(OUT, { recursive: true });
async function draw(name: string, html: string) {
  await page.setContent(`<style>${css}</style>${html}`);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((image) => image.decode())); });
  const info = await sharp(await page.locator("body > :last-child").screenshot({ omitBackground: true })).webp({ quality: 86 }).toFile(path.join(OUT, `${name}.webp`));
  console.log(name, `${info.width}x${info.height}`, info.size);
}

await draw("button-website-dark", `<div class="button" style="background:${BONE};color:${BLACK}">Website</div>`);
await draw("button-website-light", `<div class="button" style="background:${BLACK};color:${BONE}">Website</div>`);
for (const [lang, text] of Object.entries(TEXT)) {
  for (const [mode, ground, ink, symbol] of [["dark", BLACK, BONE, RED], ["light", BONE, BLACK, BLACK]]) {
    await draw(`banner-${lang}-${mode}`, `<div class="banner" style="background:${ground};color:${ink}">${logo(25, symbol, ink)}<h1>${text.question.join("<br>")}</h1><div class="rail">${rail}</div></div>`);
  }
  await draw(`button-docs-${lang}-dark`, `<div class="button" style="background:${BONE};color:${BLACK}">${text.docs}</div>`);
  await draw(`button-docs-${lang}-light`, `<div class="button" style="background:${BLACK};color:${BONE}">${text.docs}</div>`);
  await draw(`button-install-${lang}`, `<div class="button" style="background:${RED};color:${BLACK}">${text.install}</div>`);
  const shot = (file: string) => data(`docs/assets/screenshots/${lang}/${file}.webp`, "image/webp");
  await draw(`showcase-${lang}`, `<div class="show">
    <div class="shot" style="left:32px;top:32px;width:700px;height:452px;background-image:url(${shot("today-desktop")})"></div>
    <div class="shot phone" style="right:180px;top:132px;background-image:url(${shot("closet-mobile")})"></div>
    <div class="shot phone" style="right:24px;top:84px;background-image:url(${shot("noise-ai-mobile")})"></div></div>`);
}
await browser.close();
