/* eslint-disable @typescript-eslint/no-explicit-any */
import { Props, default as ReactSelect } from "react-select";
import { AsyncProps, default as ReactSelectAsync } from "react-select/async";
import { defaultProps } from "./default-props";
import { Pair } from "./pair";

type SelectPropsType = Props<Pair<string, string>, false> & {
  invalid?: boolean;
};

type MultiSelectPropsType = Props<Pair<string, string>, true> & {
  invalid?: boolean;
};

type AsyncSelectPropsType<T extends boolean> = AsyncProps<
  Pair<string, string>,
  T,
  any
> & {
  invalid?: boolean;
};

export const Select = (props: SelectPropsType) => (
  <ReactSelect unstyled {...defaultProps} {...props} aria-invalid={props["aria-invalid"] ?? props.invalid} />
);

export const MultiSelect = (props: MultiSelectPropsType) => (
  <ReactSelect unstyled {...defaultProps} {...props} isMulti aria-invalid={props["aria-invalid"] ?? props.invalid} />
);

export const AsyncSelect = (props: AsyncSelectPropsType<false>) => (
  <ReactSelectAsync unstyled {...defaultProps} {...props} aria-invalid={props["aria-invalid"] ?? props.invalid} />
);

export const AsyncMultiSelect = (props: AsyncSelectPropsType<true>) => (
  <ReactSelectAsync unstyled {...defaultProps} {...props} isMulti aria-invalid={props["aria-invalid"] ?? props.invalid} />
);
