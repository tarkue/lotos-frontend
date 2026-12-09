import { cn } from "@/src/shared/libs/utils";
import { Typography } from "@/src/shared/ui/typography";
import { forwardRef } from "react";
import { CommentCardProps } from "./props";

export const CommentCard = forwardRef<HTMLDivElement, CommentCardProps>(
  ({ className, action, comment, ...props }, ref) => {
    const Act = action;
    return (
      <div
        className={cn(
          "flex w-full items-center justify-between gap-3",
          className,
        )}
        ref={ref}
        {...props}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <Typography.Body bold>{comment.author_name}</Typography.Body>
            <Typography.Caption className="text-light-gray">
              {new Date(comment.created_at)
                .toLocaleDateString("ru-RU", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
                .replace(/\sг\.$/, "")}
            </Typography.Caption>
          </div>
          <Typography.Body className="break-words">
            {comment.content}
          </Typography.Body>
        </div>
        {Act && <Act comment={comment} />}
      </div>
    );
  },
);
CommentCard.displayName = "CommentCard";
