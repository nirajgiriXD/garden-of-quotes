import { describe, expect, it } from "vitest";

import payload from "../../public/quotes.json";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("public/quotes.json", () => {
  it("gives every quote its own UUID", () => {
    const ids = payload.data.map((quote) => quote.id);

    expect(ids.filter((id) => !UUID.test(id))).toEqual([]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});
