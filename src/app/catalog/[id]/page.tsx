import { ArrowLeft, CopyPlus, Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { addCopyAction, deleteBookAction, updateBookAction } from "@/app/actions";
import { auth } from "@/auth";
import { BookForm } from "@/components/book-form";
import { prisma } from "@/lib/db";
import { can } from "@/lib/roles";

export default async function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  const role = session.user.role;

  const book = await prisma.book.findUnique({
    where: { id },
    include: {
      copies: {
        include: {
          loans: {
            where: { status: "ACTIVE" },
            include: { patron: true }
          }
        },
        orderBy: { barcode: "asc" }
      },
      aiSuggestions: { orderBy: { createdAt: "desc" }, take: 3 }
    }
  });

  if (!book) notFound();

  return (
    <>
      <header className="page-header">
        <div>
          <Link href="/catalog" className="secondary-button">
            <ArrowLeft size={16} />
            Back to catalog
          </Link>
          <p className="eyebrow" style={{ marginTop: 18 }}>
            {book.category}
          </p>
          <h1>{book.title}</h1>
          <p className="lede">
            {book.author} {book.year ? `· ${book.year}` : ""} · Shelf {book.shelf}
          </p>
        </div>
        {can(role, "deleteBooks") ? (
          <form action={deleteBookAction.bind(null, book.id)}>
            <button className="danger-button" type="submit">
              <Trash2 size={16} />
              Delete
            </button>
          </form>
        ) : null}
      </header>

      <section className="grid-2">
        <article className="panel">
          <h2>Book metadata</h2>
          {can(role, "manageBooks") ? (
            <BookForm action={updateBookAction.bind(null, book.id)} book={book} submitLabel="Update book" />
          ) : (
            <p className="lede">{book.description}</p>
          )}
        </article>

        <article className="panel">
          <h2>Copies</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Barcode</th>
                <th>Status</th>
                <th>Condition</th>
                <th>Current patron</th>
              </tr>
            </thead>
            <tbody>
              {book.copies.map((copy) => (
                <tr key={copy.id}>
                  <td>{copy.barcode}</td>
                  <td>
                    <span className={copy.status === "AVAILABLE" ? "badge" : "badge warn"}>{copy.status}</span>
                  </td>
                  <td>{copy.condition}</td>
                  <td>{copy.loans[0]?.patron.name ?? "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {can(role, "manageBooks") ? (
            <form action={addCopyAction.bind(null, book.id)} className="form-grid" style={{ marginTop: 18 }}>
              <label>
                Barcode
                <input name="barcode" placeholder="LO-0008-A" required />
              </label>
              <label>
                Condition
                <select name="condition" defaultValue="GOOD">
                  <option>GOOD</option>
                  <option>FAIR</option>
                  <option>NEEDS_REPAIR</option>
                </select>
              </label>
              <button className="secondary-button span-2" type="submit">
                <CopyPlus size={16} />
                Add copy
              </button>
            </form>
          ) : null}
        </article>
      </section>

      {book.aiSuggestions.length ? (
        <section className="panel" style={{ marginTop: 18 }}>
          <h2>Recent AI suggestions</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Confidence</th>
                <th>Status</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              {book.aiSuggestions.map((suggestion) => (
                <tr key={suggestion.id}>
                  <td>{suggestion.type}</td>
                  <td>{Math.round(suggestion.confidence * 100)}%</td>
                  <td>{suggestion.status}</td>
                  <td>{suggestion.actorEmail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}
