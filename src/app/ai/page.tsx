import { Bot, BrainCircuit, SearchCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { createAiSuggestionAction, createBookAction } from "@/app/actions";
import { auth } from "@/auth";
import { createCollectionBrief, planAiSearch, type CatalogSuggestion } from "@/lib/ai";
import { prisma } from "@/lib/db";
import { can } from "@/lib/roles";

function parseSuggestion(value?: string): CatalogSuggestion | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as CatalogSuggestion;
  } catch {
    return null;
  }
}

export default async function AiPage({
  searchParams
}: {
  searchParams?: Promise<{ suggestion?: string; input?: string; ask?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "useAi")) redirect("/catalog");
  const params = (await searchParams) ?? {};
  const suggestion = parseSuggestion(params.suggestion);
  const plannedSearch = params.ask ? planAiSearch(params.ask) : null;

  const [books, copies, activeLoans, overdueLoans, categories, recentSuggestions] = await Promise.all([
    prisma.book.count(),
    prisma.bookCopy.count(),
    prisma.loan.count({ where: { status: "ACTIVE" } }),
    prisma.loan.count({ where: { status: "ACTIVE", dueAt: { lt: new Date() } } }),
    prisma.book.groupBy({ by: ["category"], _count: { id: true } }),
    prisma.aiSuggestion.findMany({ orderBy: { createdAt: "desc" }, take: 6 })
  ]);

  const brief = createCollectionBrief({
    totalBooks: books,
    totalCopies: copies,
    checkedOut: activeLoans,
    overdue: overdueLoans,
    lowAvailabilityCategories: categories.filter((category) => category._count.id <= 1).map((category) => category.category),
    duplicateIsbns: []
  });

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">AI workbench</p>
          <h1>Creative AI, kept operationally accountable.</h1>
          <p className="lede">
            These features are intentionally practical: they reduce cataloging toil, explain search translation, and help
            users spot collection risk without silently changing data.
          </p>
        </div>
      </header>

      <section className="grid-2">
        <article className="panel">
          <h2>
            <Sparkles size={20} /> AI Cataloger
          </h2>
          <form action={createAiSuggestionAction} className="form-grid">
            <label className="span-2">
              Paste title, ISBN, notes, or acquisition text
              <textarea
                name="input"
                rows={8}
                defaultValue={
                  params.input ??
                  "AI Engineering: Building Applications with Foundation Models by Chip Huyen. Practical guidance for teams shipping AI-enabled products."
                }
              />
            </label>
            <button className="primary-button span-2" type="submit">
              Generate metadata suggestion
            </button>
          </form>

          {suggestion ? (
            <div className="panel" style={{ marginTop: 18, boxShadow: "none" }}>
              <h3>Human approval required</h3>
              <p className="lede">{suggestion.rationale}</p>
              <form action={createBookAction} className="form-grid">
                <input name="title" type="hidden" value={suggestion.title} />
                <input name="author" type="hidden" value={suggestion.author} />
                <input name="isbn" type="hidden" value={suggestion.isbn ?? ""} />
                <input name="year" type="hidden" value={suggestion.year ?? ""} />
                <input name="category" type="hidden" value={suggestion.category} />
                <input name="tags" type="hidden" value={suggestion.tags.join(",")} />
                <input name="shelf" type="hidden" value={suggestion.shelf} />
                <input name="description" type="hidden" value={suggestion.description} />
                <input
                  name="barcode"
                  type="hidden"
                  value={`AI-${suggestion.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20)}`}
                />
                <div className="span-2">
                  <h3>{suggestion.title}</h3>
                  <p className="lede">
                    {suggestion.author} · {suggestion.category} · {Math.round(suggestion.confidence * 100)}% confidence
                  </p>
                  <div className="badge-row">
                    {suggestion.tags.map((tag) => (
                      <span className="badge" key={tag}>
                        {tag}
                      </span>
                    ))}
                    <span className="badge gold">{suggestion.shelf}</span>
                  </div>
                </div>
                <button className="secondary-button span-2" type="submit">
                  Approve and create book
                </button>
              </form>
            </div>
          ) : null}
        </article>

        <article className="panel">
          <h2>
            <BrainCircuit size={20} /> Collection Intelligence Brief
          </h2>
          <p className="lede">{brief.summary}</p>
          <h3>Risks</h3>
          <ul>
            {brief.risks.map((risk) => (
              <li key={risk}>{risk}</li>
            ))}
          </ul>
          <h3>Opportunities</h3>
          <ul>
            {brief.opportunities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="grid-2" style={{ marginTop: 18 }}>
        <article className="panel">
          <h2>
            <SearchCheck size={20} /> Natural language search planner
          </h2>
          <form action="/ai" className="form-grid">
            <label className="span-2">
              Ask for a catalog slice
              <input name="ask" defaultValue={params.ask ?? "show checked out AI books"} />
            </label>
            <button className="primary-button span-2" type="submit">
              Plan safe search
            </button>
          </form>
          {plannedSearch ? (
            <div className="panel" style={{ marginTop: 18, boxShadow: "none" }}>
              <h3>{plannedSearch.label}</h3>
              <p className="lede">{plannedSearch.rationale}</p>
              <pre>{JSON.stringify(plannedSearch.filters, null, 2)}</pre>
              <a className="secondary-button" href={`/catalog?q=${encodeURIComponent(plannedSearch.filters.q)}`}>
                Open in catalog
              </a>
            </div>
          ) : null}
        </article>

        <article className="panel">
          <h2>
            <Bot size={20} /> Recent AI activity
          </h2>
          <table className="table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Confidence</th>
                <th>Actor</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {recentSuggestions.map((item) => (
                <tr key={item.id}>
                  <td>{item.type}</td>
                  <td>{Math.round(item.confidence * 100)}%</td>
                  <td>{item.actorEmail}</td>
                  <td>{item.createdAt.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      </section>
    </>
  );
}
