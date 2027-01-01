import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { Typography } from "@/src/shared/ui/typography";
import { Material } from "../../models/material";

import { MediaHeading } from "./media-heading";
import { MaterialTextViewer } from "./content-viewers/text-viewer";

import { cn } from "@/src/shared/libs/utils";
import { Suspense } from "react";
import { MaterialHomeWorkViewer } from "./content-viewers/homework-viewer";
import {
  HomeworkStudentItemResponseDTO,
  TestWithQuestionsResponseDTO,
} from "@/src/shared/api/exports";
import { MaterialTestViewer } from "./test-viewer";

export const MaterialContent = ({
  material,
  bodyAction,
  readOnly,
  media,
  headerAction,
  homework,
  test,
}: {
  material: Material;
  media?: React.ReactNode;
  readOnly?: boolean;
  bodyAction?: React.ReactNode;
  headerAction?: React.ReactNode;
  homework?: HomeworkStudentItemResponseDTO;
  test?: TestWithQuestionsResponseDTO;
}) => {
  if (!material) {
    return <></>;
  }
  return (
    <section className="w-full flex flex-col gap-6 pb-4">
      <div
        className={
          "flex flex-col gap-2 md:flex-row w-full items-center justify-between"
        }
      >
        {material.title &&
          (media ? (
            <MediaHeading
              key={material.id}
              lesson
              name={material.title}
              className="w-full"
            />
          ) : (
            <Typography.Heading
              id="lesson-heading"
              className="w-full min-w-0 scroll-mt-[calc(var(--header-height)+2.25rem)] [overflow-wrap:anywhere]"
            >
              {material.title}
            </Typography.Heading>
          ))}
        {headerAction}
      </div>
      <div
        className={cn(
          "rounded-2xl bg-white w-full min-w-0",
          media ? "p-4 md:p-6" : "p-6",
        )}
      >
        {media}
        {material.type === MaterialType.TEXT && material.text_content && (
          <MaterialTextViewer
            content={material.text_content}
            materialId={readOnly ? undefined : material.id}
          />
        )}
        {homework && (
          <Suspense>
            <MaterialHomeWorkViewer homework={homework} />
          </Suspense>
        )}
        {test && (
          <Suspense>
            <MaterialTestViewer test={test} />
          </Suspense>
        )}
        {bodyAction}
      </div>
    </section>
  );
};
