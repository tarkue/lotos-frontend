import { Button } from "../../button";
import { Icon } from "../../icon";

export function CloseModal({
  close,
  disabled,
}: {
  close: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      disabled={disabled}
      type="button"
      aria-label="Закрыть"
      variant="ghost"
      size="none"
      className="z-10 size-11 shrink-0 rounded-lg enabled:hover:bg-base-sunken enabled:active:bg-border-disabled disabled:opacity-50"
      onClick={close}
    >
      <Icon glyph="close" size="24" color="black" />
    </Button>
  );
}
