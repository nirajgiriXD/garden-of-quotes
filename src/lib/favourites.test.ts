import { beforeEach, describe, expect, it } from "vitest";

import { FAVOURITES_STORAGE_KEY, readFavourites } from "@/lib/favourites";

describe("readFavourites", () => {
  beforeEach(() => window.localStorage.clear());

  it("shortens ids saved when they were full UUIDs", () => {
    window.localStorage.setItem(
      FAVOURITES_STORAGE_KEY,
      JSON.stringify([
        "7e949ac3-6f40-4a73-bbdd-514bfe48c18a",
        "7e949ac3",
        "cea90d72",
      ]),
    );

    expect(readFavourites()).toEqual(["7e949ac3", "cea90d72"]);
  });
});
