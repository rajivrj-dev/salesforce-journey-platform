import "server-only";
import { cacheLife } from "next/cache";

/** Official Salesforce RSS feeds shown on /updates. All are RSS 2.0 (checked Dec 2026). */
export const feedSources = [
  { id: "news", name: "Salesforce Newsroom", url: "https://www.salesforce.com/news/feed/", home: "https://www.salesforce.com/news/" },
  { id: "admins", name: "Salesforce Admins", url: "https://admin.salesforce.com/feed", home: "https://admin.salesforce.com/blog" },
  { id: "developers", name: "Salesforce Developers", url: "https://developer.salesforce.com/blogs/feed", home: "https://developer.salesforce.com/blogs" },
] as const;

export type FeedSourceId = (typeof feedSources)[number]["id"];

export type FeedItem = {
  source: FeedSourceId;
  title: string;
  link: string;
  published: string; // ISO date
  summary: string;
};

export type FeedResult = {
  items: FeedItem[];
  /** Sources that could not be read on the last refresh. */
  failed: FeedSourceId[];
  checkedAt: string; // ISO date
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };

function decode(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

function tag(xml: string, name: string) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  if (!m) return "";
  return m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1").trim();
}

function toText(html: string, max = 220) {
  // Decode first: some feeds escape their HTML, so tags only appear after decoding.
  const text = decode(decode(html).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return text.slice(0, text.lastIndexOf(" ", max)).replace(/[,.;:]$/, "") + "…";
}

/** Minimal RSS 2.0 parser: enough for WordPress-style feeds, no dependency. */
export function parseRss(xml: string, source: FeedSourceId): FeedItem[] {
  const items: FeedItem[] = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const raw = m[0];
    const title = toText(tag(raw, "title"), 200);
    const link = decode(tag(raw, "link"));
    const date = new Date(tag(raw, "pubDate"));
    if (!title || !/^https:\/\//.test(link) || Number.isNaN(date.getTime())) continue;
    items.push({ source, title, link, published: date.toISOString(), summary: toText(tag(raw, "description").replace(/<p>\s*The post [\s\S]*?appeared first on[\s\S]*?<\/p>/i, "")) });
  }
  return items;
}

async function readFeed(src: (typeof feedSources)[number]): Promise<FeedItem[]> {
  const res = await fetch(src.url, {
    headers: { "user-agent": "SalesforceJourneyPlatform/1.0 (+RSS reader)", accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${src.id}: HTTP ${res.status}`);
  return parseRss(await res.text(), src.id).slice(0, 12);
}

/**
 * Latest posts from the official feeds, newest first.
 * Cached for hours, so the page stays fresh with no manual work and a slow feed never slows the page.
 * A feed that fails is skipped (and reported) instead of breaking the page or the build.
 */
export async function getSalesforceFeeds(): Promise<FeedResult> {
  "use cache";
  cacheLife("hours");
  const results = await Promise.allSettled(feedSources.map(readFeed));
  const items: FeedItem[] = [];
  const failed: FeedSourceId[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled" && r.value.length) items.push(...r.value);
    else failed.push(feedSources[i].id);
  });
  items.sort((a, b) => b.published.localeCompare(a.published));
  return { items, failed, checkedAt: new Date().toISOString() };
}

/** Today's date (UTC, yyyy-mm-dd), refreshed with the same cadence as the feeds. */
export async function getToday(): Promise<string> {
  "use cache";
  cacheLife("hours");
  return new Date().toISOString().slice(0, 10);
}
