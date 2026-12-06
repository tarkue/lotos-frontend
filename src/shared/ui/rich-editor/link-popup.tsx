import { Check, Link2, Unlink2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../button";
import { useEditorPopupPosition } from "./popup-position";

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

const actionClass =
  "size-7 shrink-0 rounded-md text-dark-gray hover:bg-base-sunken focus-visible:ring-1 focus-visible:ring-primary";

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
  const popup = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialValue);
  const href = normalizeLink(value);

  useEditorPopupPosition(popup, {
    itemCount: 1,
    getAnchorRect,
    preferredWidth: 320,
  });

  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, []);

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !popup.current?.contains(event.target)
      )
        onClose(false);
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [onClose]);

  return (
    <div
      ref={popup}
      role="group"
      aria-label={existing ? "Редактировать ссылку" : "Вставить ссылку"}
      className="absolute z-30 flex items-center gap-1 overflow-y-auto rounded-lg border border-base-border bg-base p-1 shadow-md"
    >
      <Link2 aria-hidden size={15} className="ml-1 shrink-0 text-dark-gray" />
      <input
        ref={input}
        aria-label="Адрес ссылки"
        placeholder="https://example.org"
        autoCapitalize="none"
        spellCheck={false}
        className="h-7 min-w-0 flex-1 rounded-md bg-base-raised px-2 font-roboto text-sm outline-none focus:ring-1 focus:ring-inset focus:ring-primary"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (href) onApply(href);
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="none"
        aria-label="Применить ссылку"
        title="Применить ссылку"
        className={actionClass}
        disabled={!href}
        onClick={() => href && onApply(href)}
      >
        <Check size={16} aria-hidden />
      </Button>
      {existing && (
        <Button
          type="button"
          variant="ghost"
          size="none"
          aria-label="Удалить ссылку"
          title="Удалить ссылку"
          className={actionClass}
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
        className={actionClass}
        onClick={() => onClose(true)}
      >
        <X size={15} aria-hidden />
      </Button>
    </div>
  );
}
