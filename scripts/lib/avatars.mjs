// Pictures are kept with the site rather than fetched from GitHub by each
// reader: no third-party requests (as ASF sites require), no CORS when a
// card is drawn on canvas, and saved images that always have their faces.
// Downloads are cached in .cache/avatars and only refetched when the source
// changes.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";

const SIZE = 160; // the card draws its picture at 84 units, so 168px at 2x

export async function avatars(cards, cacheDir, outDir) {
  mkdirSync(cacheDir, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  const indexFile = join(cacheDir, "index.json");
  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, "utf8")) : {};
  const todo = cards.filter((c) => c.avatar);
  let fetched = 0, failed = 0;

  async function one(c) {
    const src = c.avatar + (c.avatar.includes("?") ? "&" : "?") + `s=${SIZE}`;
    const key = createHash("sha1").update(src).digest("hex").slice(0, 12);
    let file = index[c.id] && index[c.id].key === key ? index[c.id].file : null;
    if (!file || !existsSync(join(cacheDir, file))) {
      try {
        const res = await fetch(src, { redirect: "follow", signal: AbortSignal.timeout(15000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        file = `${c.id}.${kind(buf)}`;
        writeFileSync(join(cacheDir, file), buf);
        index[c.id] = { key, file };
        fetched++;
      } catch {
        failed++;
        return null;
      }
    }
    copyFileSync(join(cacheDir, file), join(outDir, file));
    return file;
  }

  // a few at a time
  const queue = [...todo];
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let c; (c = queue.shift()); ) c.pic = (await one(c)) || "";
  }));
  writeFileSync(indexFile, JSON.stringify(index));
  for (const c of cards) { if (c.pic === undefined) c.pic = ""; delete c.avatar; }
  return { fetched, failed, total: todo.length };
}

function kind(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return "png";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  if (buf.slice(0, 4).toString() === "RIFF") return "webp";
  if (buf.slice(0, 3).toString() === "GIF") return "gif";
  return "img";
}
