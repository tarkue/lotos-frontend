export const ProgressBar = ({ percent, label = "Прогресс" }: { percent: number; label?: string }) => {
  const progress = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      className="h-2.5 w-full overflow-hidden rounded-full bg-base-border"
    >
      <div
        className="h-full rounded-full bg-primary"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};
