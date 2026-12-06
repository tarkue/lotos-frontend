import { CodeExamples } from "@/src/entity/homework/code-examples";
import { MarkdownContent } from "@/src/shared/ui/markdown-content";
import { HomeworkStudentItemResponseDTO } from "@/src/shared/api/exports";
import { HomeworkHeader } from "../homework-header";

export const MaterialHomeWorkViewer = ({
  homework,
}: {
  homework: HomeworkStudentItemResponseDTO;
}) => {
  return (
    <div className="w-full flex flex-col gap-4">
      <HomeworkHeader homework={homework} />
      <MarkdownContent allowH5p content={homework.description} />
      {homework.code_config && <CodeExamples config={homework.code_config} />}
    </div>
  );
};
