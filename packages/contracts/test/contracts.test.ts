import { describe, expect, it } from "vitest";
import { ulidSchema, ulid, noteCreateInputSchema, errorEnvelopeSchema } from "../src/index.js";

describe("contracts", () => {
  it("generates sortable ULIDs", () => {
    const a = ulid(1000);
    const b = ulid(2000);
    expect(ulidSchema.parse(a)).toBe(a);
    expect(a < b).toBe(true);
  });
  it("validates note input and error envelope", () => {
    expect(noteCreateInputSchema.parse({ markdown: "hi" }).markdown).toBe("hi");
    expect(
      errorEnvelopeSchema.parse({ error: { code: "not_found", message: "x" } }).error.code,
    ).toBe("not_found");
  });
});
