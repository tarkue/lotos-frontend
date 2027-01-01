import { useId, type KeyboardEvent } from "react";
import { cn } from "@/src/shared/libs/utils";
import { Select } from "./index";
import { defaultProps } from "./default-props";

type Option = { label: string; value: string; isDisabled?: boolean };

type SelectFieldProps = {
  label: string;
  hideLabel?: boolean;
  className?: string;
  name?: string;
  options: Option[];
  initial?: string;
  value?: string;
  disabled?: boolean;
  required?: boolean;
  clearable?: boolean;
  placeholder?: string;
  errorId?: string;
  onChange: (value: string) => void;
};

export function SelectField({
  label,
  hideLabel,
  className,
  name,
  options,
  initial,
  value,
  disabled,
  required,
  clearable,
  placeholder,
  errorId,
  onChange,
}: SelectFieldProps) {
  const id = useId();
  const selected = options.find((option) => option.value === (value ?? initial));
  return (
    <div className={cn("min-w-0 text-base/6", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1 block"}>
        {label}
      </label>
      <Select
        inputId={id}
        instanceId={id}
        name={name}
        options={options}
        defaultValue={value === undefined ? selected : undefined}
        value={value === undefined ? undefined : selected ?? null}
        isDisabled={disabled}
        isClearable={clearable}
        required={required}
        aria-required={required}
        aria-invalid={!!errorId}
        aria-errormessage={errorId}
        placeholder={placeholder}
        isSearchable={false}
        tabSelectsValue={false}
        menuPlacement="auto"
        menuPosition="fixed"
        noOptionsMessage={() => "Нет вариантов"}
        screenReaderStatus={({ count }) => "Вариантов — " + count}
        ariaLiveMessages={{
          guidance: () =>
            "Стрелками выберите вариант, Enter для подтверждения, Escape для закрытия.",
          onChange: ({ label }) => (label ? "Выбрано — " + label : ""),
          onFocus: ({ label, isSelected }) =>
            label + (isSelected ? ", выбран" : ""),
          onFilter: ({ resultsMessage }) => resultsMessage,
        }}
        classNames={{
          ...defaultProps.classNames,
          control: (state) => defaultProps.classNames.control(state) + " h-12",
          menuPortal: () => "z-20!",
          singleValue: () => "text-black",
          option: (state) =>
            defaultProps.classNames.option(state) +
            " min-h-11 items-center [overflow-wrap:anywhere]",
        }}
        onChange={(option) => onChange(option?.value ?? "")}
      />
    </div>
  );
}

// react-select перехватывает Escape даже при закрытом меню.
export function handleSelectEscape(event: KeyboardEvent, close: () => void) {
  if (
    event.key === "Escape" &&
    !event.nativeEvent.isComposing &&
    event.target instanceof HTMLInputElement &&
    event.target.matches('[role="combobox"][aria-expanded="false"]')
  ) {
    event.preventDefault();
    close();
  }
}
