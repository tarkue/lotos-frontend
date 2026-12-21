import { Typography } from "@/src/shared/ui/typography";
import Image from "next/image";
import { ink, type Palette } from "./palette";

export function ThemePreview({
  title,
  palette,
  logo,
  preview = true,
}: {
  preview?: boolean;
  title: string;
  palette: Palette;
  logo?: string | null;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-4 rounded-2xl border border-base-border p-5"
      style={{
        backgroundColor: palette.background,
        color: ink(palette.background),
      }}
    >
      {logo && (
        <Image
          unoptimized
          width={56}
          height={56}
          alt="Логотип курса"
          src={logo}
          className="size-14 rounded-lg object-contain"
        />
      )}
      <div className="min-w-0 flex-1 basis-36">
        <span className="text-sm">{preview ? "Предпросмотр" : "Обзор"}</span>
        <Typography.Title
          className="text-lg/6 font-semibold [overflow-wrap:anywhere]"
          style={{ color: palette.primary }}
        >
          {title}
        </Typography.Title>
      </div>
      <span
        className="rounded-lg px-4 py-2 font-semibold"
        style={{ backgroundColor: palette.accent, color: ink(palette.accent) }}
      >
        Курс
      </span>
    </div>
  );
}
