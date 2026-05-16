import Link from "next/link";
import { Plus, Search, SearchX } from "lucide-react";
import { redirect } from "next/navigation";
import { createBookAction } from "@/app/actions";
import { auth } from "@/auth";
import { BookForm } from "@/components/book-form";
import { prisma } from "@/lib/db";
import { can } from "@/lib/roles";
import { bookMatchesFilters, parseSearchQuery } from "@/lib/search";

export default async function CatalogPage({
  searchParams
}: {
  searchParams?: Promise<{ q?: string; status?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const role = session.user.role;
  const params = (await searchParams) ?? {};
  const filters = parseSearchQuery(params.q);

  const books = await prisma.book.findMany({
    include: { copies: { include: { loans: { where: { status: "ACTIVE" } } } } },
    orderBy: { updatedAt: "desc" }
  });

  const filtered = books.filter((book) => bookMatchesFilters(book, filters));
  const hasQuery = Boolean(params.q?.trim());

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1>Search, maintain, and enrich the collection.</h1>
          <p className="lede">
            Browse the current catalog, inspect copy-level availability, and find books by title, author, ISBN, shelf,
            tag, category, or circulation status.
          </p>
        </div>
      </header>

      <section className="toolbar">
        <p className="result-summary">
          Showing {filtered.length} of {books.length} books{hasQuery ? ` for "${params.q}"` : ""}
        </p>
        <form action="/catalog" className="form-grid search-panel">
          <label className="span-2">
            <span>
              <Search size={15} /> Search title, author, ISBN, tags, shelf, or natural phrases
            </span>
            <input name="q" defaultValue={params.q ?? ""} placeholder="overdue AI books, category:product, tag:systems" />
          </label>
        </form>
      </section>

      {filtered.length ? (
        <section className="grid-3">
          {filtered.map((book) => {
            const available = book.copies.filter((copy) => copy.status === "AVAILABLE").length;
            return (
              <Link href={`/catalog/${book.id}`} className="book-card" key={book.id}>
                <div
                  className="book-cover"
                  style={book.coverUrl ? { backgroundImage: `url(${book.coverUrl})` } : undefined}
                />
                <div className="book-body">
                  <div>
                    <h3>{book.title}</h3>
                    <p className="lede">{book.author}</p>
                  </div>
                  <div className="badge-row">
                    <span className="badge">{book.category}</span>
                    <span className={available ? "badge" : "badge warn"}>{available} available</span>
                    <span className="badge gold">{book.shelf}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <section className="panel empty-state">
          <SearchX size={28} />
          <h2>No catalog matches</h2>
          <p className="lede">
            LibraryOps searched the current catalog for “{params.q}” but did not find a matching title, author, ISBN,
            tag, category, or shelf.
          </p>
          <div className="badge-row">
            <span className="badge">Try: available</span>
            <span className="badge">Try: checked out</span>
            <span className="badge">Try: category:product</span>
            <span className="badge">Try: tag:systems</span>
          </div>
          <Link className="secondary-button" href="/catalog">
            Show all catalog books
          </Link>
        </section>
      )}

      {can(role, "manageBooks") ? (
        <section className="panel" style={{ marginTop: 20 }}>
          <h2>
            <Plus size={20} /> Add book
          </h2>
          <BookForm action={createBookAction} submitLabel="Create book with first copy" />
        </section>
      ) : null}
    </>
  );
}
