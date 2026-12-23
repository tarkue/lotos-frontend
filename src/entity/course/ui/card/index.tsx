import { cn } from "@/src/shared/libs/utils";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Typography } from "@/src/shared/ui/typography";
import { CourseCardLink } from "./card-link";
import { forwardRef, Suspense } from "react";
import { CourseCardProps } from "./props";
import { CourseCardVariant } from "./variant";
import { FileImage } from "@/src/shared/ui/private-file";

export const CourseCard = forwardRef<HTMLAnchorElement, CourseCardProps>(
  ({ className, course, action, ...props }, ref) => {
    const Act = action;
    return (
      <CourseCardLink
        href={`${Endpoint.COURSES}/${course.id}`}
        className={cn(CourseCardVariant(), className)}
        ref={ref}
        {...props}
      >
        {course.img_url ? (
          <FileImage
            src={course.img_url}
            alt={course.title}
            width={395}
            height={180}
            className="aspect-[2.2] w-full object-cover transition-[filter] group-hover:brightness-90"
          />
        ) : (
          <div
            className="aspect-[2.2] w-full bg-base-sunken"
            aria-hidden="true"
          />
        )}
        <div className="flex w-full min-w-0 flex-1 flex-col gap-1 p-5 pt-3">
          <Typography.Body
            bold
            className="line-clamp-2 min-h-12 w-full break-words text-black"
          >
            {course.title}
          </Typography.Body>
          <Typography.Caption className="line-clamp-4 min-h-20 w-full break-words text-dark-gray">
            {course.description}
          </Typography.Caption>
        </div>
        {Act && (
          <div className={cn(!course.progress && "w-full md:w-auto")}>
            <Suspense>
              <Act course={course} />
            </Suspense>
          </div>
        )}
      </CourseCardLink>
    );
  },
);
CourseCard.displayName = "CourseCard";
