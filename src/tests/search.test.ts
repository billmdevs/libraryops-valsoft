import { describe, expect, it } from "vitest";
import { bookMatchesFilters, parseSearchQuery, planNaturalLanguageSearch, searchableText } from "@/lib/search";

describe("search planning", () => {
  it("detects availability phrases", () => {
    expect(parseSearchQuery("show checked out AI books")).toMatchObject({ status: "CHECKED_OUT" });
    expect(parseSearchQuery("overdue systems books")).toMatchObject({ status: "OVERDUE" });
    expect(parseSearchQuery("available product books")).toMatchObject({ status: "AVAILABLE" });
  });

  it("creates explainable natural-language filters", () => {
    const plan = planNaturalLanguageSearch("show checked out AI books");
    expect(plan.filters.status).toBe("CHECKED_OUT");
    expect(plan.filters.tag).toBe("ai");
    expect(plan.rationale).toContain("explainable");
  });

  it("builds searchable catalog text", () => {
    const text = searchableText({
      title: "Inspired",
      author: "Marty Cagan",
      isbn: "9781119387503",
      category: "Product",
      tags: "product,discovery",
      shelf: "PROD-C3"
    });
    expect(text).toContain("marty cagan");
    expect(text).toContain("prod-c3");
  });

  it("applies category, tag, and overdue filters to books", () => {
    const now = new Date("2026-05-12T12:00:00Z");
    const book = {
      title: "Thinking in Systems",
      author: "Donella Meadows",
      isbn: "9781603580557",
      category: "Operations",
      tags: "systems,operations",
      shelf: "OPS-B2",
      copies: [{ status: "CHECKED_OUT", loans: [{ status: "ACTIVE", dueAt: new Date("2026-05-01T12:00:00Z") }] }]
    };

    expect(bookMatchesFilters(book, parseSearchQuery("overdue category:operations tag:systems"), now)).toBe(true);
    expect(bookMatchesFilters(book, parseSearchQuery("overdue category:product"), now)).toBe(false);
  });
});
