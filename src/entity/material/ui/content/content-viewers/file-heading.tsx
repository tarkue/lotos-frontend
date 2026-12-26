"use client";
import { Download, FileAudio, FileText, Presentation } from "lucide-react";
import { useState } from "react";
import { downloadFile } from "@/src/shared/ui/private-file";
import { Button } from "@/src/shared/ui/button";
import { Typography } from "@/src/shared/ui/typography";

export function MaterialFileHeading({
  id,
  name,
}: {
  id: number;
  name: string;
}) {
  const [saving, setSaving] = useState(false);
  const FileIcon = /\.pptx?$/i.test(name)
    ? Presentation
    : /\.(mp3|wav)$/i.test(name)
      ? FileAudio
      : FileText;
  return (
    <div className="mb-1 flex flex-wrap items-center gap-2 sm-2:gap-6">
      <div className="flex items-center gap-2 min-w-0 sm-2:w-72">
        <FileIcon aria-hidden size={22} className="shrink-0 text-primary" />
        <Typography.Subtitle component="h2" className="min-w-0">
          {name}
        </Typography.Subtitle>
      </div>
      <Button
        type="button"
        size="small"
        variant="ghost"
        className="min-h-11 max-sm:w-full text-primary-hover hover:bg-primary-subtitle"
        aria-label={`Скачать оригинал ${name}`}
        aria-busy={saving}
        aria-disabled={saving}
        onClick={async () => {
          if (saving) return;
          setSaving(true);
          try {
            await downloadFile({ id, original_filename: name });
          } finally {
            setSaving(false);
          }
        }}
      >
        <Download aria-hidden size={18} />
        {saving ? "Скачиваем…" : "Скачать оригинал"}
      </Button>
    </div>
  );
}
