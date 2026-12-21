import { cn } from "@/src/shared/libs/utils";
import { CourseCard } from "../card";
import { CourseListProps } from "./props";

export const CourseList = ({ courses, className, action }: CourseListProps) => {
  return (
    <ul className={cn("w-full", className)}>
      {courses.map((course) => (
        <li key={course.id} className="min-w-0">
          <CourseCard course={course} action={action} />
        </li>
      ))}
    </ul>
  );
};
