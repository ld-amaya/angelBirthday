/**
 * Builds the published images from the local-only cropped photo:
 *   - public/papa-angel-cropped.jpg     page photo, max 1200px wide, metadata stripped
 *   - src/app/opengraph-image.jpg       1200x630 link preview for group chats
 *   - src/app/opengraph-image.alt.txt   its alt text
 *   - src/app/apple-icon.png            180x180 home-screen icon
 *
 * The preview text comes from src/config/event.ts, so run `npm run images` again
 * whenever the dates or location change (and after changing the photo). Needs
 * network access to fetch the Cormorant Garamond and Inter TTFs from Google Fonts.
 *
 * Needs Node 22.18+: it imports src/config/event.ts directly through Node's built-in
 * type stripping, so that file must stay plain TypeScript (no `@/` imports, no enums).
 *
 * Reads only assets/papa-angel-cropped.jpg (head to knees). Never point it at the
 * uncropped original: it must not be published.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement as h } from "react";
import sharp from "sharp";
import { ImageResponse } from "next/og.js";
import { event } from "../src/config/event.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(root, "assets", "papa-angel-cropped.jpg");
const PAGE_PHOTO = path.join(root, "public", "papa-angel-cropped.jpg");
const OG_IMAGE = path.join(root, "src", "app", "opengraph-image.jpg");
const OG_ALT = path.join(root, "src", "app", "opengraph-image.alt.txt");
const APPLE_ICON = path.join(root, "src", "app", "apple-icon.png");

/** Same values as src/app/globals.css. */
const colours = {
  rose: "#b76e79",
  roseDeep: "#8e4a55",
  cream: "#fdf8f4",
  gold: "#a8843f",
  ink: "#3a2a2d",
  muted: "#7a6669",
};

async function googleFont(family, weight, italic = false) {
  const axis = italic ? `ital,wght@1,${weight}` : `wght@${weight}`;
  const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:${axis}`;
  // A plain user agent makes Google Fonts serve TTF, which the OG renderer needs.
  const css = await (await fetch(url, { headers: { "User-Agent": "curl/8" } })).text();
  const match = css.match(/src: url\((.+?)\) format\('truetype'\)/);
  if (!match) throw new Error(`No TTF found for ${family} ${weight}`);
  return (await fetch(match[1])).arrayBuffer();
}

async function render(tree, width, height, fonts) {
  return Buffer.from(
    await new ImageResponse(tree, { width, height, fonts }).arrayBuffer(),
  );
}

async function pagePhoto() {
  const out = await sharp(SOURCE)
    .rotate()
    .resize({ width: 1200, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer(); // sharp drops EXIF (location, camera) unless asked to keep it
  await writeFile(PAGE_PHOTO, out);
  const meta = await sharp(out).metadata();
  console.log(
    `page photo: ${meta.width}x${meta.height}, ${Math.round(out.length / 1024)} KB`,
  );
}

async function ogImage(fonts) {
  const panelWidth = 520;
  const panel = await sharp(SOURCE)
    .rotate()
    // Crop numbers are tied to this photo (1125x1560): head to waist, face in the
    // upper third. Re-check them if the photo changes.
    .extract({ left: 90, top: 110, width: 900, height: 1091 })
    .resize({ width: panelWidth, height: 630 })
    .jpeg({ quality: 90 })
    .toBuffer();
  const panelUri = `data:image/jpeg;base64,${panel.toString("base64")}`;

  const tree = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        background: colours.cream,
        color: colours.ink,
      },
    },
    h(
      "div",
      {
        style: { display: "flex", position: "relative", width: panelWidth, height: 630 },
      },
      h("img", { src: panelUri, width: panelWidth, height: 630 }),
      h("div", {
        style: {
          position: "absolute",
          top: 0,
          left: 0,
          width: panelWidth,
          height: 630,
          display: "flex",
          backgroundImage: `linear-gradient(to right, rgba(253,248,244,0) 65%, ${colours.cream} 100%)`,
        },
      }),
    ),
    h(
      "div",
      {
        style: {
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingLeft: 56,
          flex: 1,
        },
      },
      h(
        "div",
        {
          style: {
            fontFamily: "Inter",
            fontSize: 22,
            letterSpacing: 5,
            color: colours.roseDeep,
          },
        },
        "SAVE THE DATE",
      ),
      h(
        "div",
        {
          style: {
            fontFamily: "Cormorant",
            fontSize: 60,
            lineHeight: 1.05,
            marginTop: 14,
          },
        },
        `${event.honoree} is turning`,
      ),
      h(
        "div",
        {
          style: {
            fontFamily: "Cormorant Italic",
            fontSize: 170,
            lineHeight: 0.95,
            color: colours.gold,
          },
        },
        String(event.age),
      ),
      h(
        "div",
        { style: { fontFamily: "Cormorant", fontSize: 44, marginTop: 10 } },
        event.datesLabel,
      ),
      h(
        "div",
        {
          style: {
            fontFamily: "Inter",
            fontSize: 24,
            color: colours.muted,
            marginTop: 8,
          },
        },
        `${event.daysLabel} · ${event.location}`,
      ),
    ),
  );

  const png = await render(tree, 1200, 630, fonts);
  const out = await sharp(png).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  await writeFile(OG_IMAGE, out);
  await writeFile(
    OG_ALT,
    `${event.honoree} smiling in a pink sweater. Save the date: ${event.honoree} is turning ${event.age}, ${event.datesLabel}.`,
  );
  console.log(`og image: 1200x630, ${Math.round(out.length / 1024)} KB`);
}

async function appleIcon(fonts) {
  const tree = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: colours.rose,
        color: colours.cream,
        fontFamily: "Cormorant Italic",
        fontSize: 120,
        lineHeight: 1,
        paddingBottom: 12,
      },
    },
    String(event.age),
  );
  const png = await render(tree, 180, 180, fonts);
  const out = await sharp(png).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(APPLE_ICON, out);
  console.log(`apple icon: 180x180, ${Math.round(out.length / 1024)} KB`);
}

const [serif, serifItalic, sans] = await Promise.all([
  googleFont("Cormorant Garamond", 600),
  googleFont("Cormorant Garamond", 600, true),
  googleFont("Inter", 600),
]);
const fonts = [
  { name: "Cormorant", data: serif, weight: 600, style: "normal" },
  { name: "Cormorant Italic", data: serifItalic, weight: 600, style: "italic" },
  { name: "Inter", data: sans, weight: 600, style: "normal" },
];

await pagePhoto();
await ogImage(fonts);
await appleIcon(fonts);
