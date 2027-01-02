import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import type { Palette } from "./palette";

export function ThemePreview({
  title,
  palette,
}: {
  title: string;
  palette: Palette;
}) {
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-base-border p-[12px] hyphens-auto [overflow-wrap:anywhere]"
      style={{ backgroundColor: palette.background }}
    >
      <div className="@container min-w-0 flex-1 basis-36">
        <span className="text-[length:1rem]">
          <span className="@max-[8rem]:hidden">Предпросмотр</span>
          <span className="@min-[8rem]:hidden">Превью</span>
        </span>
        <Typography.Title className="[overflow-wrap:anywhere] max-sm:text-lg max-sm:leading-6 sm:text-2xl sm:leading-8">
          {title}
        </Typography.Title>
      </div>
      <div inert className="flex min-w-0 flex-wrap gap-2">
        <Button
          type="button"
          className="h-auto min-h-11 max-w-full whitespace-normal px-3"
        >
          Действие
        </Button>
        <Button
          type="button"
          variant="danger"
          className="h-auto min-h-11 max-w-full whitespace-normal px-3"
        >
          Удалить
        </Button>
      </div>
    </div>
  );
}
