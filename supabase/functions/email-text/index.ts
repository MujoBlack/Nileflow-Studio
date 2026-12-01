/**
 * email-text: draws a short line of text in the studio font (Phudu ExtraBold)
 * as a PNG, so booking emails show the day, time, reference and price in the
 * brand font in every mail app (Gmail and Outlook ignore web fonts).
 *
 * GET /functions/v1/email-text?t=FRI%2018%20DEC&s=22&c=0E0E10&b=F4F4F6&ls=0
 *   t  text (max 40 characters, letters/digits/basic punctuation only)
 *   s  font size in CSS px (10-64); the PNG is drawn at 2x for sharp screens
 *   c  text colour, b background colour (6-digit hex)
 *   ls letter spacing in px (0-8)
 *
 * Deploy with "Verify JWT" off: mail apps fetch the image without a key.
 */
import opentype from "npm:opentype.js@1.3.4";
import { initWasm, Resvg } from "npm:@resvg/resvg-wasm@2.6.2";

const FONT_URL = "https://fonts.gstatic.com/s/phudu/v6/0FlJVPSHk0ya-7OUeO_U-Lwm7PkKNWvUSw.ttf";
const WASM_URL = "https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm";
const ALLOWED = /^[A-Z0-9ÄÖÜÉÈ .,:·–\-&'/+]{1,40}$/;

let ready: Promise<opentype.Font> | null = null;
function setup() {
  ready ??= (async () => {
    const [font] = await Promise.all([
      fetch(FONT_URL).then((r) => r.arrayBuffer()).then((b) => opentype.parse(b)),
      initWasm(fetch(WASM_URL)),
    ]);
    return font;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

/** Lays out the glyphs with kerning and letter spacing; same maths as measureText() in create-booking. */
function layout(font: opentype.Font, text: string, size: number, ls: number) {
  const k = size / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  const xs: number[] = [];
  let x = 0;
  glyphs.forEach((g, i) => {
    xs.push(x);
    x += (g.advanceWidth ?? 0) * k;
    if (i < glyphs.length - 1) x += font.getKerningValue(g, glyphs[i + 1]) * k + ls;
  });
  const capH = ((font.tables.os2?.sCapHeight as number) || font.ascender * 0.7) * k;
  return { glyphs, xs, width: Math.ceil(x) + 2, height: Math.ceil(capH) + 4 };
}

const hex = (v: string | null, d: string) => (v && /^[0-9a-fA-F]{6}$/.test(v) ? `#${v}` : d);
const num = (v: string | null, d: number, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, n)) : d;
};

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const text = (u.searchParams.get("t") ?? "").toUpperCase().trim();
  if (!ALLOWED.test(text)) return new Response("Bad text", { status: 400 });
  const size = num(u.searchParams.get("s"), 22, 10, 64);
  const ls = num(u.searchParams.get("ls"), 0, 0, 8);
  const color = hex(u.searchParams.get("c"), "#0E0E10");
  const bg = hex(u.searchParams.get("b"), "#F4F4F6");

  try {
    const font = await setup();
    const { glyphs, xs, width, height } = layout(font, text, size, ls);
    const d = glyphs.map((g, i) => g.getPath(1 + xs[i], height - 2, size).toPathData(2)).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${bg}"/><path d="${d}" fill="${color}"/></svg>`;
    const png = new Resvg(svg, { fitTo: { mode: "zoom", value: 2 } }).render().asPng();
    return new Response(png, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (e) {
    console.error("email-text failed", e);
    return new Response("Render failed", { status: 500 });
  }
});
