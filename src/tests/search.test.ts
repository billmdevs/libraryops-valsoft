import { describe, expect, it } from "vitest";
import { parseSearchQuery, planNaturalLanguageSearch, searchableText } from "@/lib/search";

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
});
