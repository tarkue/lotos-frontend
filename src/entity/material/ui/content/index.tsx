import { MaterialType } from "@/src/shared/api/enum/material-type.enum";
import { Typography } from "@/src/shared/ui/typography";
import { Material } from "../../models/material";
import { MaterialPresentationViewer } from "./content-viewers/presentation-viewer";
import { MaterialTextViewer } from "./content-viewers/text-viewer";
import { MaterialVideoViewer } from "./content-viewers/video-viewer";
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
  showTranscript = true,
  headerAction,
  homework,
  test,
}: {
  material: Material;
  showTranscript?: boolean;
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
        {material.title && (
          <Typography.Heading
            className={cn("w-full", !headerAction && "text-center")}
          >
            {material.title}
          </Typography.Heading>
        )}
        {headerAction}
      </div>
      <div className="p-6 rounded-2xl bg-white w-full">
        {material.type === MaterialType.VIDEO &&
          material.files &&
          material.files.length > 0 && (
            <div id={`lesson-player-${material.files[0].file_id}`}>
              <MaterialVideoViewer
                fileId={material.files[0].file.id}
                filename={material.files[0].file.original_filename}
                transcript={showTranscript ? material.transcript : undefined}
              />
            </div>
          )}
        {material.type === MaterialType.PRESENTATION && material.files && (
          <MaterialPresentationViewer presentations={material.files} />
        )}
        {material.type === MaterialType.TEXT && material.text_content && (
          <MaterialTextViewer
            content={material.text_content}
            materialId={material.id}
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
