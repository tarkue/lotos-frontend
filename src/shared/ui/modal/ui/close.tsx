import { Button } from "../../button";
import { Icon } from "../../icon";

export const CloseModal = ({ close, disabled }: { close: () => void; disabled?: boolean }) => {
  return (
    <Button
      disabled={disabled}
      type="button"
      aria-label="Закрыть"
      variant="ghost"
      size="none"
      className="z-10 size-11 shrink-0 rounded-lg"
      onClick={close}
    >
      <Icon glyph="close" size="20" color="black" />
    </Button>
  );
};
