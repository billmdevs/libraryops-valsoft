import { BookCheck, RotateCcw } from "lucide-react";
import { redirect } from "next/navigation";
import { checkinAction, checkoutAction } from "@/app/actions";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/roles";

export default async function CirculationPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "manageLoans")) redirect("/catalog");
  const isAdmin = session.user.role === "ADMIN";

  const [availableCopies, activeLoans, recentLoans] = await Promise.all([
    prisma.bookCopy.findMany({
      where: { status: "AVAILABLE" },
      include: { book: true },
      orderBy: { barcode: "asc" }
    }),
    prisma.loan.findMany({
      where: {
        status: "ACTIVE",
        ...(isAdmin ? {} : { user: { email: session.user.email ?? "" } })
      },
      include: { patron: true, copy: { include: { book: true } } },
      orderBy: { dueAt: "asc" }
    }),
    prisma.loan.findMany({
      where: {
        status: "RETURNED",
        ...(isAdmin ? {} : { user: { email: session.user.email ?? "" } })
      },
      include: { patron: true, copy: { include: { book: true } } },
      orderBy: { returnedAt: "desc" },
      take: 5
    })
  ]);

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Circulation</p>
          <h1>Borrow and return books with your account.</h1>
          <p className="lede">
            LibraryOps is now an online borrower experience: signed-in users check out available copies and return their
            own active loans.
          </p>
        </div>
      </header>

      <section className="grid-2">
        <article className="panel">
          <h2>
            <BookCheck size={20} /> Checkout
          </h2>
          <form action={checkoutAction} className="form-grid">
            <label className="span-2">
              Available copy
              <select name="copyId" required>
                {availableCopies.map((copy) => (
                  <option value={copy.id} key={copy.id}>
                    {copy.barcode} · {copy.book.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Loan days
              <input name="days" type="number" defaultValue="14" min="1" />
            </label>
            <label className="span-2">
              Notes
              <textarea name="notes" rows={3} placeholder="Optional circulation note" />
            </label>
            <button className="primary-button span-2" type="submit">
              Check out to my account
            </button>
          </form>
        </article>

        <article className="panel">
          <h2>
            <RotateCcw size={20} /> {isAdmin ? "Active loans" : "My active loans"}
          </h2>
          <table className="table">
            <thead>
              <tr>
                <th>Book</th>
                <th>User</th>
                <th>Due</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {activeLoans.map((loan) => {
                const overdue = loan.dueAt < new Date();
                return (
                  <tr key={loan.id}>
                    <td>{loan.copy.book.title}</td>
                    <td>{loan.userId ? loan.patron.email : loan.patron.name}</td>
                    <td>
                      <span className={overdue ? "badge warn" : "badge"}>{loan.dueAt.toLocaleDateString()}</span>
                    </td>
                    <td>
                      <form action={checkinAction.bind(null, loan.id)}>
                        <button className="secondary-button" type="submit">
                          Check in
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </article>
      </section>

      <section className="panel" style={{ marginTop: 18 }}>
          <h2>{isAdmin ? "Recent returns" : "My recent returns"}</h2>
        <table className="table">
          <tbody>
            {recentLoans.map((loan) => (
              <tr key={loan.id}>
                <td>{loan.copy.book.title}</td>
                <td>{loan.patron.name}</td>
                <td>{loan.returnedAt?.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
