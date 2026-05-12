import { z } from "zod";
import { planNaturalLanguageSearch } from "@/lib/search";

export const catalogSuggestionSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1),
  isbn: z.string().optional(),
  year: z.number().int().min(0).max(2200).optional(),
  category: z.string().min(1),
  tags: z.array(z.string()).min(1).max(8),
  shelf: z.string().min(1),
  description: z.string().min(1),
  confidence: z.number().min(0).max(1),
  rationale: z.string().min(1)
});

export type CatalogSuggestion = z.infer<typeof catalogSuggestionSchema>;

export type IntelligenceBrief = {
  summary: string;
  risks: string[];
  opportunities: string[];
  recommendedActions: string[];
};

function fallbackSuggestion(input: string): CatalogSuggestion {
  const lower = input.toLowerCase();
  const isAi = lower.includes("ai") || lower.includes("artificial intelligence");
  const isOps = lower.includes("operation") || lower.includes("system");

  return {
    title: input.split("\n")[0]?.slice(0, 80) || "Untitled Collection Candidate",
    author: "To be confirmed",
    isbn: "",
    year: new Date().getFullYear(),
    category: isAi ? "Software Engineering" : isOps ? "Operations" : "General Collection",
    tags: isAi ? ["ai", "automation", "cataloging"] : isOps ? ["operations", "systems", "workflow"] : ["review", "catalog"],
    shelf: isAi ? "TECH-AI" : isOps ? "OPS-SYS" : "GEN-NEW",
    description:
      "Demo-mode AI suggestion generated from the provided text. The user can review every field before creating the record.",
    confidence: 0.74,
    rationale:
      "No OpenAI API key is configured, so LibraryOps uses a deterministic demo suggestion that keeps the interview flow fully clickable."
  };
}

export async function suggestCatalogMetadata(input: string): Promise<CatalogSuggestion> {
  if (!process.env.OPENAI_API_KEY) {
    return fallbackSuggestion(input);
  }

  try {
    const { default: OpenAI } = await import("openai");
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content:
            "Return strict JSON for a library catalog metadata suggestion. Include title, author, isbn, year, category, tags, shelf, description, confidence, and rationale."
        },
        { role: "user", content: input }
      ]
    } as never);

    const text = (response as unknown as { output_text?: string }).output_text ?? "";
    const parsed = catalogSuggestionSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : fallbackSuggestion(input);
  } catch {
    return fallbackSuggestion(input);
  }
}

export function createCollectionBrief(metrics: {
  totalBooks: number;
  totalCopies: number;
  checkedOut: number;
  overdue: number;
  lowAvailabilityCategories: string[];
  duplicateIsbns: string[];
}): IntelligenceBrief {
  const utilization = metrics.totalCopies ? Math.round((metrics.checkedOut / metrics.totalCopies) * 100) : 0;

  return {
    summary: `${metrics.totalBooks} titles across ${metrics.totalCopies} copies, with ${utilization}% currently checked out and ${metrics.overdue} overdue loans.`,
    risks: [
      metrics.overdue > 0
        ? "Overdue loans are visible enough to prioritize follow-up before they become collection loss."
        : "No overdue pressure is visible in the current demo data.",
      metrics.lowAvailabilityCategories.length
        ? `${metrics.lowAvailabilityCategories.join(", ")} have limited available copies.`
        : "No category has a severe availability gap."
    ],
    opportunities: [
      "Use category utilization to guide acquisition requests instead of relying on anecdotal demand.",
      metrics.duplicateIsbns.length
        ? `Review duplicate ISBNs: ${metrics.duplicateIsbns.join(", ")}.`
        : "Catalog identifiers look clean in the seeded dataset."
    ],
    recommendedActions: [
      "Follow up on overdue patrons from the circulation screen.",
      "Add copy-level condition notes before purchasing replacements.",
      "Use AI Cataloger for new intake, but keep human approval as the final step."
    ]
  };
}

export function planAiSearch(input: string) {
  return planNaturalLanguageSearch(input);
}
