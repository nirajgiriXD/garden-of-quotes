import { describe, expect, it } from "vitest";

import payload from "../../public/quotes.json";

const ID = /^[0-9a-f]{8}$/;

describe("public/quotes.json", () => {
  it("gives every quote its own short id", () => {
    const ids = payload.data.map((quote) => quote.id);

    expect(ids.filter((id) => !ID.test(id))).toEqual([]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});
