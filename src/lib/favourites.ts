export const FAVOURITES_STORAGE_KEY = "garden-of-quotes.favourites";

/** The saved quote ids, newest first; anything unreadable counts as none. */
export function readFavourites(): string[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(FAVOURITES_STORAGE_KEY) ?? "[]",
    );

    return Array.isArray(stored)
      ? [...new Set(stored.filter((id) => typeof id === "string"))]
      : [];
  } catch {
    // Storage can be blocked or hold something that is not JSON.
    return [];
  }
}

export function writeFavourites(ids: string[]) {
  try {
    window.localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Without storage, favourites simply last until the page closes.
  }
}
