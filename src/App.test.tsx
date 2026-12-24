import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "@/App";
import { ThemeProvider } from "@/components/theme-provider";
import { FAVOURITES_STORAGE_KEY } from "@/lib/favourites";
import { QUOTES_ENDPOINT } from "@/lib/quotes";
import type { Quote } from "@/types/quote";

function renderApp() {
  return render(
    <ThemeProvider>
      <App />
    </ThemeProvider>,
  );
}

const quotes: Quote[] = [
  { quote: "I am always the exception.", author: "", tags: ["motivation"], id: "q11" },
  { quote: "Stay curious about everything.", author: "Ada", tags: ["wisdom"], id: "q12" },
  { quote: "Small steps still move you.", author: "Bo", tags: ["motivation"], id: "q13" },
];

function mockFetchSuccess(data: Quote[] = quotes) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ data }),
  });
}

async function findQuoteText() {
  const quoteEl = await screen.findByRole("blockquote");

  return quoteEl.textContent ?? "";
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("fetch", mockFetchSuccess());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("loads quotes from the published collection and shows one", async () => {
    renderApp();

    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      QUOTES_ENDPOINT,
      expect.anything(),
    ));

    const text = await findQuoteText();

    expect(quotes.some((quote) => text.includes(quote.quote))).toBe(true);
  });

  it("shows Unknown for a quote without an author", async () => {
    vi.stubGlobal("fetch", mockFetchSuccess([quotes[0]]));

    renderApp();

    expect(await screen.findByText("Unknown")).toBeInTheDocument();
  });

  it("shows general for a quote without tags", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetchSuccess([{ quote: "Untagged.", author: "Cy", tags: [], id: "q14" }]),
    );

    renderApp();

    expect(await screen.findByText("general")).toBeInTheDocument();
  });

  it("serves a different quote when asked for a new one", async () => {
    const user = userEvent.setup();

    renderApp();

    const before = await findQuoteText();

    await user.click(screen.getByRole("button", { name: /new quote/i }));

    await waitFor(async () =>
      expect(await findQuoteText()).not.toEqual(before),
    );
  });

  it("restricts quotes to the selected tag", async () => {
    const user = userEvent.setup();

    renderApp();
    await findQuoteText();

    await user.click(screen.getByRole("combobox", { name: /filter by tag/i }));
    await user.click(await screen.findByRole("option", { name: /wisdom/i }));

    expect(await findQuoteText()).toContain(quotes[1].quote);
  });

  it("finds a quote through the search palette", async () => {
    const user = userEvent.setup();

    renderApp();
    await findQuoteText();

    // "/" opens the search palette from anywhere on the page.
    await user.keyboard("/");

    const dialog = await screen.findByRole("dialog");

    await user.type(
      within(dialog).getByPlaceholderText(/search by words/i),
      "curious",
    );
    await user.click(await within(dialog).findByRole("option"));

    await waitFor(async () =>
      expect(await findQuoteText()).toContain(quotes[1].quote),
    );
  });

  it("lists quotes found by author, not only by their words", async () => {
    const user = userEvent.setup();

    renderApp();
    await findQuoteText();
    await user.keyboard("/");

    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByRole("combobox"), "Ada");

    expect(await within(dialog).findByRole("option")).toHaveTextContent(
      quotes[1].quote,
    );
  });

  it("saves a favourite by id and forgets it again", async () => {
    vi.stubGlobal("fetch", mockFetchSuccess([quotes[1]]));

    const user = userEvent.setup();
    const saved = () => window.localStorage.getItem(FAVOURITES_STORAGE_KEY);

    renderApp();
    await findQuoteText();

    const heart = screen.getByRole("button", { name: "Favourite quote" });

    await user.click(heart);
    expect(heart).toHaveAttribute("aria-pressed", "true");
    expect(saved()).toBe('["q12"]');

    await user.click(heart);
    expect(heart).toHaveAttribute("aria-pressed", "false");
    expect(saved()).toBe("[]");
  });

  it("lists saved favourites, skipping missing quotes, and shows the chosen one", async () => {
    window.localStorage.setItem(FAVOURITES_STORAGE_KEY, '["q12", "gone", "q13"]');

    const user = userEvent.setup();

    renderApp();
    await findQuoteText();
    await user.click(
      screen.getByRole("button", { name: "Favourite quotes, 2 saved" }),
    );

    const menu = await screen.findByRole("dialog");

    await user.click(
      within(menu).getByRole("button", { name: /^small steps/i }),
    );

    expect(await findQuoteText()).toContain(quotes[2].quote);
  });

  it("survives unreadable saved favourites", async () => {
    window.localStorage.setItem(FAVOURITES_STORAGE_KEY, "{oops");

    renderApp();
    await findQuoteText();

    expect(
      screen.getByRole("button", { name: "Favourite quotes, 0 saved" }),
    ).toBeInTheDocument();
  });

  it("reports a failed load and recovers on retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValueOnce(new Error("Network down"))
        .mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: quotes }) }),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    const user = userEvent.setup();

    renderApp();

    expect(await screen.findByRole("alert")).toHaveTextContent(/Network down/);

    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(await findQuoteText()).not.toBe("");
  });
});
