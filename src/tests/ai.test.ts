import { describe, expect, it } from "vitest";
import { catalogSuggestionSchema, createCollectionBrief, suggestCatalogMetadata } from "@/lib/ai";

describe("ai helpers", () => {
  it("validates catalog suggestions", () => {
    const parsed = catalogSuggestionSchema.safeParse({
      title: "AI Engineering",
      author: "Chip Huyen",
      category: "Software Engineering",
      tags: ["ai", "engineering"],
      shelf: "TECH-AI",
      description: "Practical AI product engineering.",
      confidence: 0.9,
      rationale: "Input mentions AI engineering."
    });
    expect(parsed.success).toBe(true);
  });

  it("falls back to demo suggestions without an OpenAI key", async () => {
    const original = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const suggestion = await suggestCatalogMetadata("AI Engineering by Chip Huyen");
    process.env.OPENAI_API_KEY = original;

    expect(suggestion.category).toBe("Software Engineering");
    expect(suggestion.tags).toContain("ai");
  });

  it("creates an operations brief from metrics", () => {
    const brief = createCollectionBrief({
      totalBooks: 5,
      totalCopies: 10,
      checkedOut: 4,
      overdue: 1,
      lowAvailabilityCategories: ["Architecture"],
      duplicateIsbns: []
    });

    expect(brief.summary).toContain("5 titles");
    expect(brief.recommendedActions.length).toBeGreaterThan(1);
  });
});
