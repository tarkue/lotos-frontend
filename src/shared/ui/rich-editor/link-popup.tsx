import { Link2, Unlink2 } from "lucide-react";
import { Icon } from "../icon";
import { Button } from "../button";
import { EditorInputPopup, popupActionClass } from "./editor-input-popup";

export function normalizeLink(value: string): string | undefined {
  const text = value.trim();
  if (!text || /[\s<>\\]/.test(text)) return;
  if (/^\/(?!\/)/.test(text)) return text;
  if (/^mailto:[^@]+@[^@]+$/i.test(text)) return text;
  if (/^https?:\/\//i.test(text)) {
    return URL.canParse(text) ? text : undefined;
  }
  if (!/^[^:/?#@]+\.[^:/?#@]+(?::\d+)?(?:[/?#].*)?$/.test(text)) return;
  const href = `https://${text}`;
  return URL.canParse(href) ? href : undefined;
}

export function LinkPopup({
  initialValue,
  existing,
  getAnchorRect,
  onApply,
  onClose,
}: {
  initialValue: string;
  existing: boolean;
  getAnchorRect: () => { top: number; bottom: number; left: number };
  onApply: (href: string | null) => void;
  onClose: (restoreFocus: boolean) => void;
}) {
  return (
    <EditorInputPopup
      icon={Link2}
      label={existing ? "Редактировать ссылку" : "Вставить ссылку"}
      inputLabel="Адрес ссылки"
      placeholder="https://example.org"
      applyLabel="Применить ссылку"
      initialValue={initialValue}
      getAnchorRect={getAnchorRect}
      normalize={normalizeLink}
      onApply={onApply}
      onDismiss={() => onClose(false)}
    >
      {existing && (
        <Button
          type="button"
          variant="ghost"
          size="none"
          aria-label="Удалить ссылку"
          title="Удалить ссылку"
          className={popupActionClass}
          onClick={() => onApply(null)}
        >
          <Unlink2 size={15} aria-hidden />
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="none"
        aria-label="Закрыть редактор ссылки"
        title="Закрыть"
        className={popupActionClass}
        onClick={() => onClose(true)}
      >
        <Icon glyph="close" size="20" color="black" />
      </Button>
    </EditorInputPopup>
  );
}
