import { Typography } from "@/src/shared/ui/typography";
import Image from "next/image";
import { useState } from "react";
import { ink, type Palette } from "./palette";

function Logo({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <span role="status" className="text-[length:1rem]">
        Логотип недоступен
      </span>
    );
  return (
    <Image
      unoptimized
      width={56}
      height={56}
      alt="Логотип курса"
      src={src}
      className="size-14 rounded-lg object-contain"
      onError={() => setFailed(true)}
    />
  );
}

export function ThemePreview({
  title,
  palette,
  logo,
  caption,
}: {
  caption?: string;
  title: string;
  palette: Palette;
  logo?: string | null;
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
      {logo && <Logo key={logo} src={logo} />}
      <div className="@container min-w-0 flex-1 basis-36">
        <span className="text-[length:1rem]">
          {caption ?? (
            <>
              <span className="@max-[8rem]:hidden">Предпросмотр</span>
              <span className="@min-[8rem]:hidden">Превью</span>
            </>
          )}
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
