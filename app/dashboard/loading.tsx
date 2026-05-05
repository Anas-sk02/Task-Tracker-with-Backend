export default function DashboardLoading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-10">
      <div className="h-8 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800"
          />
        ))}
      </div>
      <div className="h-36 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={`task-skeleton-${idx}`}
          className="h-20 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800"
        />
      ))}
    </div>
  );
}
