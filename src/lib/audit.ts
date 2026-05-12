import { prisma } from "@/lib/db";

export async function audit(input: {
  action: string;
  entity: string;
  entityId: string;
  actorEmail: string;
  metadata?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      actorEmail: input.actorEmail,
      metadata: JSON.stringify(input.metadata ?? {})
    }
  });
}
