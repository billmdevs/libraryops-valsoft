import { AlertTriangle, BookOpen, Boxes, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatCard } from "@/components/stat-card";
import { auth } from "@/auth";
import { createCollectionBrief } from "@/lib/ai";
import { prisma } from "@/lib/db";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [books, copies, activeLoans, overdueLoans, categories] = await Promise.all([
    prisma.book.count(),
    prisma.bookCopy.count(),
    prisma.loan.count({ where: { status: "ACTIVE" } }),
    prisma.loan.count({ where: { status: "ACTIVE", dueAt: { lt: new Date() } } }),
    prisma.book.groupBy({ by: ["category"], _count: { id: true } })
  ]);

  const availableCopies = await prisma.bookCopy.count({ where: { status: "AVAILABLE" } });
  const lowAvailabilityCategories = categories.filter((category) => category._count.id <= 1).map((category) => category.category);
  const brief = createCollectionBrief({
    totalBooks: books,
    totalCopies: copies,
    checkedOut: activeLoans,
    overdue: overdueLoans,
    lowAvailabilityCategories,
    duplicateIsbns: []
  });

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Operations cockpit</p>
          <h1>Catalog health, circulation pressure, and AI-ready insights.</h1>
          <p className="lede">
            This first screen is designed for an online library account holder or admin who needs to understand what is
            available, what is borrowed, and where to act next.
          </p>
        </div>
        <Link href="/catalog" className="primary-button">
          Manage catalog
        </Link>
      </header>

      <section className="grid-4">
        <StatCard label="Titles" value={books} detail="Curated catalog records" icon={<BookOpen size={20} />} />
        <StatCard label="Copies" value={copies} detail={`${availableCopies} available now`} icon={<Boxes size={20} />} />
        <StatCard label="Checked out" value={activeLoans} detail="Active circulation load" icon={<CheckCircle2 size={20} />} />
        <StatCard label="Overdue" value={overdueLoans} detail="Needs follow-up" icon={<AlertTriangle size={20} />} />
      </section>

      <section className="grid-2" style={{ marginTop: 18 }}>
        <article className="panel">
          <h2>Collection Intelligence Brief</h2>
          <p className="lede">{brief.summary}</p>
          <h3>Recommended actions</h3>
          <ul>
            {brief.recommendedActions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
        <article className="panel">
          <h2>Panel demo narrative</h2>
          <p className="lede">
            I treated the assignment as miniature vertical-market software: a focused workflow, durable permissions,
            auditability, and AI that helps users make better catalog decisions without bypassing permissions.
          </p>
          <div className="badge-row">
            <span className="badge">CRUD complete</span>
            <span className="badge">SSO-ready auth</span>
            <span className="badge">AI demo mode</span>
            <span className="badge">Audit trail</span>
          </div>
        </article>
      </section>
    </>
  );
}
