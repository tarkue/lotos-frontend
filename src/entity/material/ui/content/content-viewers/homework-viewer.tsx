import { CodeExamples } from "@/src/entity/homework/code-examples";
import { H5pActivity } from "@/src/shared/ui/markdown-content/h5p";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";
import { HomeworkHeader } from "../homework-header";

export const MaterialHomeWorkViewer = ({
  homework,
}: {
  homework: HomeworkStudentItemResponseDTO;
}) => {
  const context = { courseId: homework.course_id, homeworkId: homework.id };
  return (
    <div className="w-full flex flex-col gap-4">
      <HomeworkHeader homework={homework} />
      <MarkdownContent
        allowH5p={!homework.h5p_activity}
        h5pContext={context}
        content={homework.description}
        taskScope={`homework:${homework.id}`}
      />
      {homework.h5p_activity && (
        <H5pActivity
          activity={{ type: "lumi", ...homework.h5p_activity }}
          context={context}
        />
      )}
      {homework.code_config && <CodeExamples config={homework.code_config} />}
    </div>
  );
};
