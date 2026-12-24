export const FAVOURITES_STORAGE_KEY = "garden-of-quotes.favourites";

/** Ids used to be full UUIDs. Today's are the first 8 characters of those. */
const ID_LENGTH = 8;

/** The saved quote ids, newest first; anything unreadable counts as none. */
export function readFavourites(): string[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(FAVOURITES_STORAGE_KEY) ?? "[]",
    );

    return Array.isArray(stored)
      ? [
          ...new Set(
            stored
              .filter((id) => typeof id === "string")
              .map((id) => id.slice(0, ID_LENGTH)),
          ),
        ]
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
