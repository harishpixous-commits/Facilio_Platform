import { prisma } from "@/lib/prisma";
import type { PermissionResolver } from "@/lib/rbac/permissions";

export async function listApplications(operatorOrgId: string, resolver: PermissionResolver) {
  const where = resolver.propertyWhere("application:read");
  return prisma.application.findMany({
    where: { operatorOrgId, ...where },
    orderBy: { updatedAt: "desc" },
    include: {
      property: { select: { name: true } },
      _count: { select: { spaceRequests: true, documents: true } },
    },
  });
}

export async function getApplicationDetail(operatorOrgId: string, appId: string) {
  const app = await prisma.application.findFirst({
    where: { id: appId, operatorOrgId },
    include: {
      property: true,
      tenantOrg: true,
      spaceRequests: { include: { space: { include: { floor: { include: { building: true } } } } } },
      documents: { include: { storedDocument: true } },
      appNotes: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!app) return null;

  const authorIds = Array.from(new Set(app.appNotes.map((n) => n.authorUserId).filter(Boolean) as string[]));
  const authors = authorIds.length
    ? await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, name: true } })
    : [];
  const authorName = new Map(authors.map((a) => [a.id, a.name]));

  return { app, authorName };
}
