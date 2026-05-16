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

export type SearchableBook = {
  title: string;
  author: string;
  isbn?: string | null;
  category: string;
  tags: string;
  shelf: string;
  description?: string | null;
  copies: {
    status: string;
    loans?: { status: string; dueAt: Date }[];
  }[];
};

export function parseSearchQuery(input?: string | null): SearchFilters {
  const raw = (input ?? "").trim();
  const lower = raw.toLowerCase();
  let cleaned = raw;

  const filters: SearchFilters = { q: raw };

  if (lower.includes("overdue")) filters.status = "OVERDUE";
  if (lower.includes("checked out") || lower.includes("borrowed")) filters.status = "CHECKED_OUT";
  if (lower.includes("available") || lower.includes("in stock")) filters.status = "AVAILABLE";

  const categoryMatch = lower.match(/category:([a-z0-9 -]+?)(?=\s+tag:|$)/);
  if (categoryMatch?.[1]) filters.category = categoryMatch[1].trim();

  const tagMatch = lower.match(/tag:([a-z0-9 -]+?)(?=\s+category:|$)/);
  if (tagMatch?.[1]) filters.tag = tagMatch[1].trim();

  cleaned = cleaned
    .replace(/category:[a-z0-9 -]+?(?=\s+tag:|$)/gi, " ")
    .replace(/tag:[a-z0-9 -]+?(?=\s+category:|$)/gi, " ")
    .replace(/\b(show|find|books?|copies|overdue|available|in stock|checked out|borrowed)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  filters.q = cleaned;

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
  description?: string | null;
}) {
  return [book.title, book.author, book.isbn, book.category, book.tags, book.shelf, book.description]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s:-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function bookMatchesFilters(book: SearchableBook, filters: SearchFilters, now = new Date()) {
  const q = filters.q.toLowerCase();
  const searchable = searchableText(book);
  const query = q
    .replace(/[^\p{L}\p{N}\s:-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const queryTokens = query.split(" ").filter(Boolean);
  const textMatch = !query || searchable.includes(query) || queryTokens.every((token) => searchable.includes(token));
  const categoryMatch = !filters.category || book.category.toLowerCase().includes(filters.category.toLowerCase());
  const tagMatch =
    !filters.tag ||
    book.tags
      .split(",")
      .map((tag) => tag.trim().toLowerCase())
      .includes(filters.tag.toLowerCase());

  const statusMatch =
    !filters.status ||
    (filters.status === "AVAILABLE" && book.copies.some((copy) => copy.status === "AVAILABLE")) ||
    (filters.status === "CHECKED_OUT" && book.copies.some((copy) => copy.status === "CHECKED_OUT")) ||
    (filters.status === "OVERDUE" &&
      book.copies.some((copy) => copy.loans?.some((loan) => loan.status === "ACTIVE" && loan.dueAt < now)));

  return textMatch && categoryMatch && tagMatch && statusMatch;
}
