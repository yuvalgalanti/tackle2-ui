import { Buffer } from "node:buffer";
import { copyFile, readFile, unlink, writeFile } from "node:fs/promises";

import * as ejs from "ejs";

import { brandingStrings } from "@konveyor-ui/common";

const dist = new URL("../client/dist/pages/", import.meta.url);
const template = new URL("index.html.ejs", dist);
const html = ejs.render(await readFile(template, "utf8"), {
  branding: brandingStrings,
  _env: Buffer.from(JSON.stringify({ MOCK: "pages" })).toString("base64"),
});
await writeFile(
  new URL("index.html", dist),
  html.replace('<base href="/"', '<base href="/tackle2-ui/"')
);
await copyFile(
  new URL("../client/public/mockServiceWorker.js", import.meta.url),
  new URL("mockServiceWorker.js", dist)
);
await unlink(template);
