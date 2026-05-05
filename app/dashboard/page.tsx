import { redirect } from "next/navigation";
import { DashboardClient, type TaskRow } from "@/components/DashboardClient";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const tasks = await prisma.task.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
  });

  const initialTasks: TaskRow[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    completed: t.completed,
    category: t.category,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));

  return (
    <DashboardClient
      userId={session.userId}
      userName={session.name}
      initialTasks={initialTasks}
    />
  );
}
