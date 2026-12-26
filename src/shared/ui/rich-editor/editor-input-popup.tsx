import { Check, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "../button";
import { useEditorPopupPosition } from "./popup-position";

export const popupActionClass =
  "size-7 any-pointer-coarse:size-11 shrink-0 rounded-md text-dark-gray hover:bg-base-sunken focus-visible:ring-1 focus-visible:ring-primary";

export function EditorInputPopup({
  icon: Icon,
  label,
  inputLabel,
  applyLabel,
  placeholder,
  initialValue,
  getAnchorRect,
  normalize,
  onApply,
  onDismiss,
  children,
}: {
  icon: LucideIcon;
  label: string;
  inputLabel: string;
  applyLabel: string;
  placeholder: string;
  initialValue: string;
  getAnchorRect: () => { top: number; bottom: number; left: number };
  normalize: (value: string) => string | undefined;
  onApply: (value: string) => void;
  onDismiss: () => void;
  children?: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialValue);
  const normalized = normalize(value);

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
      if (event.target instanceof Node && !popup.current?.contains(event.target))
        onDismiss();
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [onDismiss]);

  return (
    <div
      ref={popup}
      role="group"
      aria-label={label}
      className="absolute z-30 flex items-center gap-1 overflow-y-auto rounded-lg border border-base-border bg-base p-1 shadow-md"
    >
      <Icon aria-hidden size={15} className="ml-1 shrink-0 text-dark-gray" />
      <input
        ref={input}
        aria-label={inputLabel}
        placeholder={placeholder}
        autoCapitalize="none"
        spellCheck={false}
        className="h-7 any-pointer-coarse:h-11 min-w-0 flex-1 rounded-md bg-base-raised px-2 font-ui text-sm outline-none focus:ring-1 focus:ring-inset focus:ring-primary"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (normalized) onApply(normalized);
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="none"
        aria-label={applyLabel}
        title={applyLabel}
        className={popupActionClass}
        disabled={!normalized}
        onClick={() => normalized && onApply(normalized)}
      >
        <Check size={16} aria-hidden />
      </Button>
      {children}
    </div>
  );
}
