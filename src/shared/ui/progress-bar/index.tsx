export const ProgressBar = ({ percent }: { percent: number }) => {
  const progress = Math.min(100, Math.max(0, percent));

  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-base-border">
      <div
        className="h-full rounded-full bg-primary"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
};
