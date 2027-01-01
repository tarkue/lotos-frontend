import { useId, type ComponentProps } from "react";
import { Checkbox } from "@/src/shared/ui/checkbox";

export function NoticeCheckbox({
  field,
  ...props
}: Omit<ComponentProps<typeof Checkbox>, "id"> & { field: string }) {
  const id = useId();
  return (
    <div className="relative flex min-w-0 items-center">
      <Checkbox id={id} {...props} />
      <label
        htmlFor={id}
        className="relative -ml-5 flex min-h-11 flex-1 cursor-pointer items-center pl-8"
      >
        {field}
      </label>
    </div>
  );
}
