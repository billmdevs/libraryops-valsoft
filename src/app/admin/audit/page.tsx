import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { can } from "@/lib/roles";

export default async function AuditPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!can(session.user.role, "viewAudit")) redirect("/dashboard");

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100
  });

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Audit trail for operational trust.</h1>
          <p className="lede">
            Every meaningful catalog, copy, circulation, and seed event is retained so the product feels accountable
            rather than magical.
          </p>
        </div>
      </header>

      <section className="panel">
        <table className="table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Actor</th>
              <th>Metadata</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td>{log.createdAt.toLocaleString()}</td>
                <td>
                  <span className="badge">{log.action}</span>
                </td>
                <td>
                  {log.entity}
                  <br />
                  <small>{log.entityId}</small>
                </td>
                <td>{log.actorEmail}</td>
                <td>
                  <code>{log.metadata}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
