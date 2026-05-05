"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export type TaskRow = {
  id: number;
  title: string;
  completed: boolean;
  category: string;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export function DashboardClient({
  userId,
  userName,
  initialTasks,
}: {
  userId: number;
  userName: string;
  initialTasks: TaskRow[];
}) {
  const router = useRouter();
  const fallbackStorageKey = `task-fallback-user-${userId}`;
  const [tasks, setTasks] = useState<TaskRow[]>(() => {
    if (typeof window === "undefined") return initialTasks;
    const raw = window.localStorage.getItem(fallbackStorageKey);
    if (!raw) return initialTasks;
    try {
      const parsed = JSON.parse(raw) as TaskRow[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : initialTasks;
    } catch {
      window.localStorage.removeItem(fallbackStorageKey);
      return initialTasks;
    }
  });
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [isBooting, setIsBooting] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "pending">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"latest" | "oldest" | "due">("latest");
  const [showOverdueOnly, setShowOverdueOnly] = useState(false);
  const [activeSection, setActiveSection] = useState<"tasks" | "create">("tasks");
  const [currentTime] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<{ message: string; type: "success" | "info" } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsBooting(false), 600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const categoryOptions = useMemo(() => {
    const set = new Set(["Work", "Personal", "Study", "Health", "Other"]);
    tasks.forEach((task) => set.add(task.category));
    return Array.from(set);
  }, [tasks]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((task) => task.completed).length;
    const pending = total - completed;
    return { total, completed, pending };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const byFilter = tasks.filter((task) => {
      if (statusFilter === "completed" && !task.completed) return false;
      if (statusFilter === "pending" && task.completed) return false;
      if (categoryFilter !== "all" && task.category !== categoryFilter) return false;
      if (
        search &&
        !task.title.toLowerCase().includes(search.toLowerCase()) &&
        !task.category.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      if (
        showOverdueOnly &&
        (task.completed || !task.dueDate || new Date(task.dueDate).getTime() >= currentTime)
      ) {
        return false;
      }
      return true;
    });

    return byFilter.sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === "due") {
        const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        if (aDue === bDue) return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        return aDue - bDue;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [tasks, statusFilter, categoryFilter, search, sortBy, showOverdueOnly, currentTime]);

  const saveFallback = useCallback(
    (nextTasks: TaskRow[]) => {
      localStorage.setItem(fallbackStorageKey, JSON.stringify(nextTasks));
    },
    [fallbackStorageKey],
  );

  useEffect(() => {
    saveFallback(tasks);
  }, [tasks, saveFallback]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Task title is required");
      return;
    }
    setError(null);
    setAdding(true);

    const dueDateIso = dueDate ? new Date(`${dueDate}T12:00:00.000Z`).toISOString() : undefined;

    const optimisticTask: TaskRow = {
      id: -Date.now(),
      title: title.trim(),
      completed: false,
      category,
      dueDate: dueDateIso ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setTasks((prev) => [optimisticTask, ...prev]);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), category, dueDate: dueDateIso }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; task?: TaskRow };
      if (!res.ok) {
        setTasks((prev) => {
          const fallback = prev;
          saveFallback(fallback);
          return fallback;
        });
        setError(data.error ?? "API unavailable. Saved locally as fallback.");
        setToast({ message: "Saved locally (offline fallback)", type: "info" });
        return;
      }

      if (data.task) {
        setTasks((prev) => [
          data.task as TaskRow,
          ...prev.filter((item) => item.id !== optimisticTask.id),
        ]);
      }
      setTitle("");
      setCategory("Personal");
      setDueDate("");
      setToast({ message: "Task added", type: "success" });
      router.refresh();
    } finally {
      setAdding(false);
    }
  }

  async function removeTask(id: number) {
    setError(null);
    const snapshot = tasks;
    setTasks((prev) => prev.filter((task) => task.id !== id));
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      saveFallback(snapshot.filter((task) => task.id !== id));
      setError(data.error ?? "API unavailable. Removed locally as fallback.");
      setToast({ message: "Deleted locally (offline fallback)", type: "info" });
      return;
    }
    setToast({ message: "Deleted successfully", type: "success" });
    router.refresh();
  }

  async function toggleTask(task: TaskRow) {
    const nextCompleted = !task.completed;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, completed: nextCompleted } : item)),
    );

    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: nextCompleted }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? { ...item, completed: task.completed } : item)),
      );
      setError(data.error ?? "Could not update task");
      return;
    }

    setToast({
      message: nextCompleted ? "Task marked completed" : "Task moved to pending",
      type: "success",
    });
    router.refresh();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function applyQuickTemplate(nextCategory: string, nextTitle: string) {
    setCategory(nextCategory);
    setTitle(nextTitle);
    setActiveSection("create");
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-3 pb-28 pt-5 sm:px-4 sm:pb-10 sm:pt-8">
      <header className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 p-4 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your tasks</h1>
          <p className="text-sm text-white/90">
            Signed in as {userName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/profile"
            className="rounded-xl border border-white/60 bg-white/15 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-white/25"
          >
            Profile
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-xl border border-white/60 bg-white/15 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-white/25"
          >
            Log out
          </button>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-4 text-white shadow">
          <p className="text-sm opacity-90">Total tasks</p>
          <p className="mt-1 text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 p-4 text-white shadow">
          <p className="text-sm opacity-90">Completed</p>
          <p className="mt-1 text-2xl font-bold">{stats.completed}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 p-4 text-white shadow">
          <p className="text-sm opacity-90">Pending</p>
          <p className="mt-1 text-2xl font-bold">{stats.pending}</p>
        </div>
      </section>

      <section className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => applyQuickTemplate("Work", "Reply to important emails")}
          className="shrink-0 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          + Work follow-up
        </button>
        <button
          type="button"
          onClick={() => applyQuickTemplate("Study", "Revise for 30 minutes")}
          className="shrink-0 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          + Study session
        </button>
        <button
          type="button"
          onClick={() => applyQuickTemplate("Personal", "Drink water and stretch")}
          className="shrink-0 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          + Personal care
        </button>
      </section>

      <form
        onSubmit={(e) => void addTask(e)}
        className={`grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 md:grid-cols-4 ${
          activeSection === "create" ? "block" : "hidden sm:grid"
        }`}
      >
        <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 md:col-span-2">
          Task
          <input
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you need to do?"
            autoComplete="off"
            maxLength={500}
          />
        </label>
        <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Category
          <select
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Due date
          <input
            type="date"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={adding}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60 md:col-span-4"
        >
          {adding ? "Adding…" : "Add task"}
        </button>
      </form>

      <section className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 md:grid-cols-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks..."
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50 md:col-span-2"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | "completed" | "pending")}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50"
        >
          <option value="all">All status</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50"
        >
          <option value="all">All categories</option>
          {categoryOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "latest" | "oldest" | "due")}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none ring-emerald-500/30 focus:border-emerald-500 focus:ring-2 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50 md:col-span-2"
        >
          <option value="latest">Sort: Latest first</option>
          <option value="oldest">Sort: Oldest first</option>
          <option value="due">Sort: Due soon</option>
        </select>
        <button
          type="button"
          onClick={() => setShowOverdueOnly((prev) => !prev)}
          className={`rounded-lg px-3 py-2 text-sm font-medium md:col-span-2 ${
            showOverdueOnly
              ? "bg-red-600 text-white"
              : "border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200"
          }`}
        >
          {showOverdueOnly ? "Showing only overdue" : "Show overdue only"}
        </button>
      </section>

      {error ? (
        <p
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {isBooting ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <li
              key={`skeleton-${idx}`}
              className="animate-pulse rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div className="h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="mt-2 h-3 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
            </li>
          ))
        ) : filteredTasks.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-10 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900/30 dark:text-zinc-400">
            No tasks yet, add your first task.
          </li>
        ) : (
          filteredTasks.map((task) => (
            <li
              key={task.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-3 py-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:px-4"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => void toggleTask(task)}
                  className="mt-1 h-5 w-5 rounded border-zinc-400 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="min-w-0">
                <p
                  className={`truncate font-medium ${task.completed ? "text-zinc-500 line-through dark:text-zinc-400" : "text-zinc-900 dark:text-zinc-50"}`}
                >
                  {task.title}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-zinc-100 px-2 py-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                    {task.category}
                  </span>
                  {task.dueDate ? (
                    <span
                      className={`rounded-full px-2 py-1 ${
                        !task.completed && new Date(task.dueDate).getTime() < currentTime
                          ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                      }`}
                    >
                      {!task.completed && new Date(task.dueDate).getTime() < currentTime
                        ? `Overdue: ${new Date(task.dueDate).toLocaleDateString()}`
                        : `Due: ${new Date(task.dueDate).toLocaleDateString()}`}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {new Date(task.createdAt).toLocaleString()}
                </p>
              </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleTask(task)}
                  className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                    task.completed
                      ? "border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      : "bg-emerald-600 text-white hover:bg-emerald-500"
                  }`}
                >
                  {task.completed ? "Undo" : "Complete"}
                </button>
                <button
                  type="button"
                  onClick={() => void removeTask(task.id)}
                  className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                >
                  Delete
                </button>
              </div>
            </li>
          ))
        )}
      </ul>

      {toast ? (
        <div
          className={`fixed bottom-20 left-1/2 z-30 w-[92%] -translate-x-1/2 rounded-xl px-4 py-2 text-center text-sm font-medium shadow-lg sm:bottom-6 sm:left-auto sm:right-6 sm:w-auto sm:translate-x-0 ${
            toast.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-zinc-900 text-zinc-100"
          }`}
        >
          {toast.message}
        </div>
      ) : null}

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-200 bg-white/95 px-3 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95 sm:hidden">
        <div className="mx-auto flex max-w-4xl gap-2">
          <button
            type="button"
            onClick={() => setActiveSection("tasks")}
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium ${
              activeSection === "tasks"
                ? "bg-emerald-600 text-white"
                : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
          >
            Tasks
          </button>
          <button
            type="button"
            onClick={() => setActiveSection("create")}
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-medium ${
              activeSection === "create"
                ? "bg-emerald-600 text-white"
                : "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            }`}
          >
            Add Task
          </button>
          <Link
            href="/profile"
            className="flex-1 rounded-xl bg-zinc-100 px-4 py-2 text-center text-sm font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Profile
          </Link>
        </div>
      </nav>
    </div>
  );
}
