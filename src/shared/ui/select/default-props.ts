/* eslint-disable @typescript-eslint/no-explicit-any */
import { cn } from "@/src/shared/libs/utils";

const selectStyles = {
  input: (base: any) => ({
    ...base,
    "input:focus": {
      boxShadow: "none",
    },
  }),
};

const selectClassNames = {
  control: ({ isFocused, isDisabled, selectProps }: any) =>
    cn(
      "text-field flex min-h-12 w-full rounded-lg border px-3 text-base/6 font-ui",
      isFocused && "outline-none",
      isDisabled && "select-disabled",
      (selectProps.invalid || selectProps["aria-invalid"] === true || selectProps["aria-invalid"] === "true") && "select-invalid",
    ),
  option: ({ isFocused, isSelected }: any) =>
    cn(
      "flex px-[16px] py-1 text-[16px] rounded-[8px] hover:bg-base-sunken cursor-pointer",
      isFocused && "bg-base-sunken",
      isSelected && "font-semibold",
    ),
  menu: () =>
    "flex flex-col w-full rounded-[10px] bg-white p-1 mt-1 elevation border-base-border border",
  singleValue: () => "text-dark-gray",
  input: () => "text-black",
  placeholder: () => "text-dark-gray",
  dropdownIndicator: () => "text-dark-gray",
};

export const defaultProps = {
  styles: selectStyles,
  classNames: selectClassNames,
};
