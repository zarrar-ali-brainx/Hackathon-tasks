export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="text-3xl">✨</span>
      <p className="text-sm font-medium text-slate-200">No tabs to clean up right now</p>
      <p className="text-xs text-slate-400">Check back later, or lower the idle threshold in Settings.</p>
    </div>
  );
}
