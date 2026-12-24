import type { Quote } from "@/types/quote";

/** The tag that means "don't filter at all". */
export const ANY_TAG = "any";

/** The copy of the collection that ships with the site. */
export const BUNDLED_QUOTES = `${import.meta.env.BASE_URL}quotes.json`;

/**
 * Quotes are served straight from the repository's `main` branch, except in
 * development, where the working copy shows edits before they are merged.
 */
export const QUOTES_ENDPOINT = import.meta.env.DEV
  ? BUNDLED_QUOTES
  : "https://raw.githubusercontent.com/nirajgiriXD/garden-of-quotes/main/public/quotes.json";

/** Shown when a quote carries no attribution. */
export const UNKNOWN_AUTHOR = "Unknown";

/** Shown when a quote carries no tags of its own. */
export const DEFAULT_TAG_LABEL = "general";

function isQuote(value: unknown): value is Omit<Quote, "id"> & { id?: unknown } {
  if (typeof value !== "object" || value === null) return false;

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.quote === "string" &&
    typeof candidate.author === "string" &&
    Array.isArray(candidate.tags) &&
    candidate.tags.every((tag) => typeof tag === "string")
  );
}

/**
 * Narrows an unknown JSON payload to the quotes it contains, dropping any
 * entry that does not match the documented shape rather than failing outright.
 */
export function parseQuotesPayload(payload: unknown): Quote[] {
  if (typeof payload !== "object" || payload === null) return [];

  const { data } = payload as { data?: unknown };

  if (!Array.isArray(data)) return [];

  // A copy cached before ids existed still loads, with the text standing in.
  return data
    .filter(isQuote)
    .map((entry) => ({
      ...entry,
      id: typeof entry.id === "string" && entry.id ? entry.id : entry.quote,
    }));
}

/**
 * Every tag in the collection, sorted alphabetically, with `any` first so the
 * unfiltered option always leads the list.
 */
export function collectTags(quotes: Quote[]): string[] {
  const tags = new Set<string>();

  for (const quote of quotes) {
    for (const tag of quote.tags) tags.add(tag);
  }

  return [ANY_TAG, ...Array.from(tags).sort()];
}

/** How many quotes carry each tag, keyed by tag (`any` counts everything). */
export function countByTag(quotes: Quote[]): Map<string, number> {
  const counts = new Map<string, number>([[ANY_TAG, quotes.length]]);

  for (const quote of quotes) {
    for (const tag of quote.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return counts;
}

/** The quotes eligible for a tag; `any` matches the whole collection. */
export function quotesForTag(quotes: Quote[], tag: string): Quote[] {
  if (tag === ANY_TAG) return quotes;

  return quotes.filter((quote) => quote.tags.includes(tag));
}

/**
 * Picks a random quote matching `tag`, avoiding `current` when the pool is big
 * enough to offer an alternative. Returns `undefined` when nothing matches.
 */
export function pickRandomQuote(
  quotes: Quote[],
  tag: string = ANY_TAG,
  current?: Quote,
): Quote | undefined {
  const pool = quotesForTag(quotes, tag);

  if (pool.length === 0) return undefined;

  const candidates =
    pool.length > 1 && current
      ? pool.filter((quote) => quote !== current)
      : pool;

  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** Evens out case, accents and curly apostrophes, which few people type. */
function searchable(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’]/g, "'")
    .toLowerCase();
}

const haystacks = new WeakMap<Quote, string>();

function haystackFor(quote: Quote) {
  let haystack = haystacks.get(quote);

  if (haystack === undefined) {
    haystack = searchable(
      `${quote.quote} ${quote.author} ${quote.tags.join(" ")}`,
    );
    haystacks.set(quote, haystack);
  }

  return haystack;
}

/**
 * Searches quote text, author and tags for every word of the query, in any
 * order. Exact phrases come first, and results are capped at `limit` so the
 * palette stays responsive over the full collection.
 */
export function searchQuotes(quotes: Quote[], query: string, limit = 10) {
  const words = searchable(query).split(/\s+/).filter(Boolean);

  if (words.length === 0) return [];

  const phrase = words.join(" ");
  const exact: Quote[] = [];
  const loose: Quote[] = [];

  for (const quote of quotes) {
    const haystack = haystackFor(quote);

    if (haystack.includes(phrase)) {
      exact.push(quote);
      if (exact.length === limit) break;
    } else if (
      loose.length < limit &&
      words.every((word) => haystack.includes(word))
    ) {
      loose.push(quote);
    }
  }

  return [...exact, ...loose].slice(0, limit);
}

/** The author to display, falling back to `Unknown` for unattributed quotes. */
export function authorLabel(quote: Quote | undefined): string {
  if (!quote) return "";

  return quote.author.trim() === "" ? UNKNOWN_AUTHOR : quote.author;
}

/** The tags to display, falling back to `general` for untagged quotes. */
export function tagLabels(quote: Quote | undefined): string[] {
  if (!quote || quote.tags.length === 0) return [DEFAULT_TAG_LABEL];

  return quote.tags;
}

/** A tag's display name: title-cased, with `any` spelled out. */
export function formatTag(tag: string): string {
  if (tag === "") return tag;
  if (tag === ANY_TAG) return "All tags";

  return tag[0].toUpperCase() + tag.slice(1);
}

/** The quote rendered as shareable plain text. */
export function toShareText(quote: Quote): string {
  return `"${quote.quote}" — ${authorLabel(quote)}`;
}
