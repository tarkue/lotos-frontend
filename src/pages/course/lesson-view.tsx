import { Suspense, type ReactNode, type ComponentProps } from "react";
import { MaterialContent } from "@/src/entity/material/content";
import { NavigationMaterialAction } from "@/src/features/material-action";
import { LessonBody } from "./lesson-body";

type LessonProps = ComponentProps<typeof MaterialContent> &
  ComponentProps<typeof NavigationMaterialAction> & {
    actions?: ReactNode;
    comments?: ReactNode;
  };

export function LessonView({
  courseId,
  version,
  prevMaterial,
  nextMaterial,
  actions,
  comments,
  ...content
}: LessonProps) {
  return (
    <LessonBody>
      <MaterialContent {...content} readOnly={!!version} />
      {actions && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:[&>div]:w-auto">
          {actions}
        </div>
      )}
      <Suspense>
        <NavigationMaterialAction
          courseId={courseId}
          version={version}
          material={content.material}
          prevMaterial={prevMaterial}
          nextMaterial={nextMaterial}
        />
      </Suspense>
      {comments}
    </LessonBody>
  );
}
