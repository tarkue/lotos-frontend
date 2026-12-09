import { cva } from "class-variance-authority";

export const CourseCardVariant = cva(
  "group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white text-black shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
);
