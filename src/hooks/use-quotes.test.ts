import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useQuotes } from "@/hooks/use-quotes";
import { BUNDLED_QUOTES } from "@/lib/quotes";

const PUBLISHED = "https://example.test/quotes.json";
const quote = { quote: "Stay curious.", author: "Bo", tags: [], id: "q1" };

afterEach(() => {
  vi.unstubAllGlobals();
});

it("falls back to the bundled quotes when the published ones fail", async () => {
  const fetchMock = vi.fn(async (url: string) =>
    url === PUBLISHED
      ? { ok: false, status: 429 }
      : { ok: true, status: 200, json: async () => ({ data: [quote] }) },
  );

  vi.stubGlobal("fetch", fetchMock);

  const { result } = renderHook(() => useQuotes(PUBLISHED));

  await waitFor(() => expect(result.current.status).toBe("ready"));

  expect(result.current.quotes).toEqual([quote]);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    PUBLISHED,
    BUNDLED_QUOTES,
  ]);
});
