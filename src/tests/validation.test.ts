import { describe, expect, it } from "vitest";
import { parseBookInput, parseCheckoutInput, parseCopyInput } from "@/lib/validation";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("server-side validation", () => {
  it("accepts a complete book payload and normalizes optional values", () => {
    const parsed = parseBookInput(
      form({
        title: "Designing Data-Intensive Applications",
        author: "Martin Kleppmann",
        isbn: "",
        year: "2017",
        category: "Architecture",
        tags: "data,reliability",
        shelf: "TECH-D4",
        coverUrl: "",
        description: "Distributed systems fundamentals."
      })
    );

    expect(parsed.isbn).toBeNull();
    expect(parsed.year).toBe(2017);
  });

  it("rejects invalid checkout durations", () => {
    expect(() => parseCheckoutInput(form({ copyId: "copy_1", days: "0" }))).toThrow(/between 1 and 60/);
    expect(() => parseCheckoutInput(form({ copyId: "copy_1", days: "90" }))).toThrow(/between 1 and 60/);
  });

  it("requires clean copy barcodes", () => {
    expect(parseCopyInput(form({ barcode: "LO-0001-A", condition: "GOOD" })).barcode).toBe("LO-0001-A");
    expect(() => parseCopyInput(form({ barcode: "bad barcode", condition: "GOOD" }))).toThrow(/Barcode/);
  });
});
