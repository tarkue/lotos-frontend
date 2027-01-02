import { Typography } from "@/src/shared/ui/typography";
import { CourseProps } from "../../models/course";

export const CourseDescription = ({
  course,
  children,
  action,
}: CourseProps & {
  action?: React.ReactNode;
  children?: React.ReactNode;
}) => {
  return (
    <section className="flex flex-col gap-4 w-full">
      <div className="@container flex flex-col w-full gap-1">
        <Typography.Heading className="text-black w-full">
          О курсе
        </Typography.Heading>
        <div className="flex flex-col w-full gap-4 bg-white p-[16px] sm:p-6 @max-[8rem]:px-[8px] my-9 rounded-2xl">
          <Typography.Title className="w-full text-wrap [overflow-wrap:anywhere] text-[length:1.5rem] leading-8">
            {course.title}
          </Typography.Title>
          <Typography.Body className="w-full text-wrap">
            {course.description}
          </Typography.Body>
        </div>
        {children}
      </div>
      {action}
    </section>
  );
};
