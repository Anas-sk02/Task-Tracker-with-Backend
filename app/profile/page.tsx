import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import prisma from "@/lib/prisma";

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const [totalTasks, completedTasks] = await Promise.all([
    prisma.task.count({ where: { userId: session.userId } }),
    prisma.task.count({ where: { userId: session.userId, completed: true } }),
  ]);

  const pendingTasks = totalTasks - completedTasks;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-3 pb-24 pt-6 sm:px-4 sm:pb-10 sm:pt-10">
      <header className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-violet-500 to-indigo-600 p-4 text-white shadow sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Profile</h1>
          <p className="text-sm text-white/90">Account and productivity overview</p>
        </div>
        <Link
          href="/dashboard"
          className="w-fit rounded-xl border border-white/60 bg-white/15 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-white/25"
        >
          Back to dashboard
        </Link>
      </header>

      <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Name</p>
        <p className="mt-1 text-lg font-medium text-zinc-900 dark:text-zinc-50">
          {session.name}
        </p>
        <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">Email</p>
        <p className="mt-1 text-lg font-medium text-zinc-900 dark:text-zinc-50">
          {session.email}
        </p>
      </section>

      <section className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-violet-500 to-violet-600 p-4 text-white shadow">
          <p className="text-sm opacity-90">Total tasks</p>
          <p className="mt-1 text-2xl font-bold">{totalTasks}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-4 text-white shadow">
          <p className="text-sm opacity-90">Completed</p>
          <p className="mt-1 text-2xl font-bold">{completedTasks}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-4 text-white shadow">
          <p className="text-sm opacity-90">Pending</p>
          <p className="mt-1 text-2xl font-bold">{pendingTasks}</p>
        </div>
      </section>
    </div>
  );
}
