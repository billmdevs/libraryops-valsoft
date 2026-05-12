export type SearchFilters = {
  q: string;
  status?: "AVAILABLE" | "CHECKED_OUT" | "OVERDUE";
  category?: string;
  tag?: string;
};

export type NaturalLanguagePlan = {
  label: string;
  filters: SearchFilters;
  rationale: string;
};

export function parseSearchQuery(input?: string | null): SearchFilters {
  const q = (input ?? "").trim();
  const lower = q.toLowerCase();
  const filters: SearchFilters = { q };

  if (lower.includes("overdue")) filters.status = "OVERDUE";
  if (lower.includes("checked out") || lower.includes("borrowed")) filters.status = "CHECKED_OUT";
  if (lower.includes("available") || lower.includes("in stock")) filters.status = "AVAILABLE";

  const categoryMatch = lower.match(/category:([a-z0-9 -]+)/);
  if (categoryMatch?.[1]) filters.category = categoryMatch[1].trim();

  const tagMatch = lower.match(/tag:([a-z0-9 -]+)/);
  if (tagMatch?.[1]) filters.tag = tagMatch[1].trim();

  return filters;
}

export function planNaturalLanguageSearch(input: string): NaturalLanguagePlan {
  const filters = parseSearchQuery(input);
  const lower = input.toLowerCase();

  if (lower.includes("ai")) {
    filters.tag = filters.tag ?? "ai";
    filters.category = filters.category ?? "Software Engineering";
  }

  return {
    label: filters.status ? `${filters.status.replace("_", " ").toLowerCase()} catalog search` : "catalog search",
    filters,
    rationale:
      "The query was converted into explicit catalog filters so the search remains explainable and safe to run."
  };
}

export function searchableText(book: {
  title: string;
  author: string;
  isbn?: string | null;
  category: string;
  tags: string;
  shelf: string;
}) {
  return [book.title, book.author, book.isbn, book.category, book.tags, book.shelf].filter(Boolean).join(" ").toLowerCase();
}
