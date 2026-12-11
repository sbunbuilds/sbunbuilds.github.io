import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const origin = "https://sbunbuilds.github.io/";
const read = (name) => readFileSync(join(root, name), "utf8");

function inventory(folder = "") {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".git") return [];
    const name = join(folder, entry.name);
    return entry.isDirectory() ? inventory(name) : [name];
  });
}

const files = inventory();
const pages = files.filter((name) => name.endsWith(".html"));
const home = read("index.html");
const profiles = ["https://github.com/sbunbuilds", "https://x.com/sbunbuilds"];
const externalProjects = [
  "https://sbunbuilds.github.io/llm-race/",
  "https://github.com/sbunbuilds/llm-race",
  "https://sbunbuilds.github.io/json-stream-peek/",
  "https://github.com/sbunbuilds/json-stream-peek",
  "https://sbunbuilds.github.io/keycap-craft/",
  "https://github.com/sbunbuilds/keycap-craft"
];

function tags(html, name) {
  const matches = html.matchAll(new RegExp("<" + name + "\\b([^>]*)>", "gi"));
  return Array.from(matches, ([, raw]) => Object.fromEntries(
    Array.from(raw.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g),
      ([, key, double, single]) => [key.toLowerCase(), double ?? single])
  ));
}

function checkLocal(page, reference) {
  const url = new URL(reference, new URL(page, origin));
  if (externalProjects.includes(url.href)) return;
  if (url.origin !== new URL(origin).origin) return;
  let name = decodeURIComponent(url.pathname.slice(1));
  if (url.pathname.endsWith("/")) name += "index.html";
  assert.ok(files.includes(name), page + " links to " + name);
  if (url.hash) {
    const ids = Array.from(read(name).matchAll(/\bid="([^"]+)"/g), ([, id]) => id);
    assert.ok(ids.includes(decodeURIComponent(url.hash.slice(1))), name + url.hash);
  }
}

test("The portfolio has two standalone reading pages", () => {
  assert.equal(pages.filter((name) => name.startsWith("notes/")).length, 2);
});

for (const page of pages) {
  const html = read(page);
  const canonical = new URL(page.replace(/index\.html$/, ""), origin).href;
  test(page + " has one main heading and a descriptive title", () => {
    assert.equal(tags(html, "h1").length, 1);
    assert.match(html, /<h1>[^<]+<\/h1>/);
    assert.equal(tags(html, "title").length, 1);
    assert.match(html, /<title>[^<>]{8,}<\/title>/);
  });
  test(page + " declares its language, summary, and canonical address", () => {
    assert.equal(tags(html, "html")[0].lang, "en");
    const descriptions = tags(html, "meta").filter((item) => item.name === "description");
    assert.equal(descriptions.length, 1);
    assert.ok(descriptions[0].content.trim().length >= 20);
    assert.deepEqual(tags(html, "link").filter((item) => item.rel === "canonical")
      .map((item) => item.href), [canonical]);
  });
  test(page + " identifies its author and site in structured data", () => {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(blocks.length);
    const graph = blocks.flatMap(([, source]) => JSON.parse(source)["@graph"]);
    const author = graph.find((item) => item["@type"] === "Person");
    assert.equal(author.name, "Sbun");
    assert.equal(graph.find((item) => item["@type"] === "WebSite").author["@id"], author["@id"]);
  });
  test(page + " resolves local links, resources, and fragments", () => {
    for (const [, ref] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) checkLocal(page, ref);
  });
  test(page + " has a social preview with an existing image", () => {
    const meta = tags(html, "meta");
    for (const field of ["og:url", "og:title", "og:description", "og:type", "og:image"]) {
      assert.ok(meta.find((item) => item.property === field)?.content);
    }
    assert.equal(meta.find((item) => item.property === "og:url").content, canonical);
    checkLocal(page, meta.find((item) => item.property === "og:image").content);
    assert.equal(meta.find((item) => item.name === "twitter:card").content, "summary_large_image");
  });
  if (page.startsWith("notes/")) {
    test(page + " has a complete article within the reading target", () => {
      const paragraphs = [...html.matchAll(/<p>(.*?)<\/p>/gs)];
      const count = paragraphs.flatMap(([, paragraph]) => paragraph.trim().split(/\s+/)).length;
      assert.ok(count >= 400 && count <= 650, String(count));
    });
  }
}

test("All external page links point to public profiles or published projects", () => {
  const allowed = [...profiles, ...externalProjects];
  for (const page of pages) {
    for (const { href } of tags(read(page), "a")) {
      const url = new URL(href, origin);
      if (url.origin !== new URL(origin).origin || externalProjects.includes(url.href)) {
        assert.ok(allowed.includes(url.href), href);
      }
    }
  }
  const destinations = tags(home, "a").map(({ href }) => href);
  for (const target of allowed) assert.ok(destinations.includes(target), target);
});

test("llm-race links to its live demo and repository", () => {
  const card = home.match(/<article[^>]*id="llm-race"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(card);
  assert.ok(!card.includes("Shipping this week"));
  assert.deepEqual(tags(card, "a").map(({ href }) => href), [
    "https://sbunbuilds.github.io/llm-race/",
    "https://github.com/sbunbuilds/llm-race"
  ]);
});

test("json-stream-peek links to its live demo and repository", () => {
  const card = home.match(/<article[^>]*id="json-stream-peek"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(card);
  assert.ok(!card.includes("Shipping this week"));
  assert.deepEqual(tags(card, "a").map(({ href }) => href), [
    "https://sbunbuilds.github.io/json-stream-peek/",
    "https://github.com/sbunbuilds/json-stream-peek"
  ]);
});

test("keycap-craft links to its live demo and repository", () => {
  const card = home.match(/<article[^>]*id="keycap-craft"[^>]*>([\s\S]*?)<\/article>/)?.[1];
  assert.ok(card);
  assert.ok(!card.includes("Shipping this week"));
  assert.deepEqual(tags(card, "a").map(({ href }) => href), [
    "https://sbunbuilds.github.io/keycap-craft/",
    "https://github.com/sbunbuilds/keycap-craft"
  ]);
});

test("The sitemap and crawl rules cover all pages", () => {
  const urls = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(urls.sort(), pages.map((p) => new URL(p.replace(/index\.html$/, ""), origin).href).sort());
  assert.ok(read("robots.txt").includes("Sitemap: " + origin + "sitemap.xml"));
});

test("Stylesheet resources resolve", () => {
  for (const file of files.filter((name) => name.endsWith(".css"))) {
    for (const [, ref] of read(file).matchAll(/url\(["']?([^)'"]+)/g)) checkLocal(file, ref);
  }
});

test("Public files use English and exclude private identifiers", () => {
  // Split the restricted literals so the scanner can check its own source.
  const brands = /daily[\s._-]*dive|mock[\s._-]*draft[\s._-]*deck|dewey[\s._-]*number|game[\s._-]*font[\s._-]*hub/i;
  const reserved = ["ad" + "sense", "s" + "eo","LA" + "sbun", "Or" + "ca", "GeFei" + "Sites", "3" + "UE",
    "Sem" + "rush", "Similar" + "web", "Anti" + "gravity", "Co" + "dex"];
  for (const name of files) {
    // A PNG contains compressed pixels. Its textual metadata must be inspected separately.
    let content = read(name);
    if (name.endsWith(".png")) {
      const bytes = readFileSync(join(root, name));
      assert.equal(bytes.subarray(1, 4).toString(), "PNG");
      for (let offset = 8; offset + 12 <= bytes.length;) {
        const size = bytes.readUInt32BE(offset);
        const kind = bytes.toString("ascii", offset + 4, offset + 8);
        assert.ok(!["tEXt", "zTXt", "iTXt", "eXIf"].includes(kind), name);
        offset += size + 12;
      }
      content = "";
    }
    for (const text of [name, content]) {
      assert.doesNotMatch(text, brands, name);
      assert.doesNotMatch(text, /\p{Script=Han}/u, name);
      for (const word of reserved) assert.ok(!text.toLowerCase().includes(word.toLowerCase()), name);
    }
  }
});
