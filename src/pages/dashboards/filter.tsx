import type { ComponentProps } from "react";
import { Select } from "@/src/shared/ui/select";

export function DashboardFilter(props: ComponentProps<typeof Select>) {
  return (
    <Select
      {...props}
      classNamePrefix="dashboard"
      className="[&_.dashboard\_\_control]:min-h-12! [&_[role=option]]:min-h-11 [&_[role=option]]:content-center"
      blurInputOnSelect={false}
    />
  );
}
