import { Typography } from "@/src/shared/ui/typography";
import { ink, type Palette } from "./palette";

export function ThemePreview({
  title,
  palette,
}: {
  title: string;
  palette: Palette;
}) {
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-l-[6px] border-base-border p-[12px] hyphens-auto [overflow-wrap:anywhere]"
      style={{
        backgroundColor: palette.background,
        borderLeftColor: palette.accent,
        color: ink(palette.background),
      }}
    >
      <div className="@container min-w-0 flex-1 basis-36">
        <span className="text-[length:1rem]">
          <span className="@max-[8rem]:hidden">Предпросмотр</span>
          <span className="@min-[8rem]:hidden">Превью</span>
        </span>
        <Typography.Title
          className="[overflow-wrap:anywhere] max-sm:text-lg max-sm:leading-6 sm:text-2xl sm:leading-8"
          style={{ color: palette.primary }}
        >
          {title}
        </Typography.Title>
      </div>
    </div>
  );
}
