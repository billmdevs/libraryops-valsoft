import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { redirect } from "next/navigation";
import { createBookAction } from "@/app/actions";
import { auth } from "@/auth";
import { BookForm } from "@/components/book-form";
import { prisma } from "@/lib/db";
import { can } from "@/lib/roles";
import { parseSearchQuery, searchableText } from "@/lib/search";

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
    include: { copies: true },
    orderBy: { updatedAt: "desc" }
  });

  const filtered = books.filter((book) => {
    const q = filters.q.toLowerCase();
    const textMatch = !q || searchableText(book).includes(q);
    const statusMatch =
      !filters.status ||
      (filters.status === "AVAILABLE" && book.copies.some((copy) => copy.status === "AVAILABLE")) ||
      (filters.status === "CHECKED_OUT" && book.copies.some((copy) => copy.status === "CHECKED_OUT")) ||
      filters.status === "OVERDUE";
    return textMatch && statusMatch;
  });

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1>Search, maintain, and enrich the collection.</h1>
        </div>
        <form action="/catalog" className="form-grid" style={{ minWidth: 360 }}>
          <label className="span-2">
            <span>
              <Search size={15} /> Search title, author, ISBN, tags, shelf, or natural phrases
            </span>
            <input name="q" defaultValue={params.q ?? ""} placeholder="overdue AI books, category:product, tag:systems" />
          </label>
        </form>
      </header>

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
