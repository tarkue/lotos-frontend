"use client";
import { File } from "@/src/entity/files/models/file";
import { downloadFile } from "@/src/shared/ui/private-file";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { Typography } from "@/src/shared/ui/typography";

export const MaterialPresentationViewer = ({
  presentations,
}: {
  presentations: File[];
}) => {
  return (
    <ul className="w-full flex flex-col gap-6">
      {presentations.map((el, key) => (
        <li key={key} className="w-full flex items-center gap-7">
          <Icon glyph="presentation" color="black" />
          <div className="flex min-w-0 w-full items-center">
            <Typography.Body className="min-w-0 w-full [overflow-wrap:anywhere]">
              {el.file.original_filename}
            </Typography.Body>
            <Button
              aria-label={`Скачать ${el.file.original_filename}`}
              variant="ghost"
              onClick={() => downloadFile(el.file)}
            >
              <Icon glyph="download" color="black" size="20" />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
};
