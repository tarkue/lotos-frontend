import { Button } from "../../../button";
import { Icon } from "../../../icon";
import { ArrowProps } from "./props";

const Arrow = ({ onClick, disabled, variant }: ArrowProps) => (
  <Button
    type="button"
    variant="ghost"
    size="small"
    aria-label={
      variant === "left" ? "Предыдущая страница" : "Следующая страница"
    }
    disabled={disabled}
    onClick={onClick}
  >
    <Icon glyph={`arrow-${variant}`} />
  </Button>
);

export default Arrow;
