import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Operation,
  useOrganizationSession,
  ConfirmedActions,
} from "./session";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { Button } from "@/src/shared/ui/button";
import type { organizationApi } from "./api";
import styles from "./organizations.module.css";
import { FieldError, messageFor } from "./errors";

export const Editing = createContext<{
  client: typeof organizationApi;
  record: (school: number, action: ConfirmedActions) => void;
  busy: boolean;
  begin: ReturnType<typeof useOrganizationSession>["begin"];
  refresh: () => void;
  drafts: ReturnType<typeof useOrganizationSession>["drafts"];
  edit: (action: Operation, data: FormData, revision?: number) => void;
} | null>(null);

export function useEditing() {
  const editing = useContext(Editing);
  if (!editing) throw new Error("Форма находится вне панели организаций.");
  return editing;
}

function reveal(node: HTMLElement | null) {
  if (!node) return;
  const frame = requestAnimationFrame(() => {
    if (document.activeElement !== node) return;
    const rect = node.getBoundingClientRect();
    if (
      rect.top <
        parseFloat(
          getComputedStyle(node).getPropertyValue("--header-height"),
        ) ||
      rect.bottom > innerHeight
    )
      node.scrollIntoView({ block: "center" });
  });
  return () => cancelAnimationFrame(frame);
}
function focusResult(node: HTMLElement | null) {
  node?.focus({ preventScroll: true });
  return reveal(node);
}
type Describe = (name: string) => {
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export function Action({
  operation,
  revision,
  title,
  button,
  children,
  submit,
  resetOnSuccess = false,
  disabled,
  onReset,
}: {
  operation: Operation;
  revision?: number;
  title: string;
  button: string;
  children: (
    describe: Describe,
    initial: Record<string, string>,
    change: (name: string, value: string) => void,
  ) => ReactNode;
  resetOnSuccess?: boolean;
  disabled?: boolean;
  onReset?: () => void;
  submit: (data: FormData) => Promise<string>;
}) {
  const { begin, busy, drafts, edit, refresh } = useEditing();
  const [initial, setInitial] = useState(() => drafts[operation]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<FieldError | undefined>(() =>
    initial?.revision !== undefined && initial.revision !== revision
      ? new FieldError(
          "",
          "Подписка изменилась с момента ввода. Сверьте данные и обновите подписку.",
          true,
        )
      : undefined,
  );
  const [message, setMessage] = useState("");
  const errorId = useId();
  const handledError = useRef<FieldError | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const leftSection = useRef(false);
  const awaitingResult = saving || (busy && !!error);
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!awaitingResult || !form) return;
    // Клик по тексту вне формы и блокировка кнопки оба оставляют фокус на body.
    const section = form.closest("details") ?? form;
    const trackDeparture = (event: Event) => {
      if (event.target instanceof Node && !section.contains(event.target))
        leftSection.current = true;
    };
    document.addEventListener("focusin", trackDeparture, true);
    document.addEventListener("pointerdown", trackDeparture, true);
    return () => {
      document.removeEventListener("focusin", trackDeparture, true);
      document.removeEventListener("pointerdown", trackDeparture, true);
    };
  }, [awaitingResult]);
  const focusError = useCallback(
    (node: HTMLParagraphElement | null) => {
      // Ошибка может появиться до разблокировки общего fieldset.
      if (!node || !error || busy || handledError.current === error) return;
      handledError.current = error;
      if (leftSection.current) return;
      const field = formRef.current?.elements.namedItem(error.field);
      return focusResult(field instanceof HTMLElement ? field : node);
    },
    [busy, error],
  );
  const describe: Describe = (name) =>
    error?.field === name
      ? { "aria-invalid": true, "aria-describedby": errorId }
      : {};
  function saveDraft(data: FormData) {
    setMessage("");
    if (!error?.conflict) setError(undefined);
    edit(operation, data, initial?.revision ?? revision);
  }
  function change(name: string, value: string) {
    if (!formRef.current || busy) return;
    // react-select обновит скрытое поле только после вызова onChange.
    const data = new FormData(formRef.current);
    data.set(name, value);
    saveDraft(data);
  }
  return (
    <form
      ref={formRef}
      aria-label={title}
      onReset={onReset}
      onChange={(event) => saveDraft(new FormData(event.currentTarget))}
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving || disabled || error?.conflict) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        const finish = begin(operation);
        if (!finish) return;
        leftSection.current = false;
        setSaving(true);
        setMessage("");
        setError(undefined);
        try {
          const message = await submit(data);
          finish(message, false);
          if (!form.isConnected) return;
          setInitial(undefined);
          if (resetOnSuccess) form.reset();
          setMessage(message);
        } catch (cause) {
          const error = messageFor(cause, operation, data);
          finish(error.message, true);
          setError(error);
        } finally {
          setSaving(false);
        }
      }}
    >
      <fieldset
        key={initial ? "restored" : "new"}
        className="grid min-w-0 max-w-2xl grid-cols-1 gap-4 [overflow-wrap:anywhere]"
      >
        {children(describe, initial?.fields ?? {}, change)}
        {error && (
          <p
            id={errorId}
            role="alert"
            className="text-sm text-red focus-visible:outline-primary-hover"
            tabIndex={-1}
            ref={focusError}
          >
            {error.message}
          </p>
        )}
        {error?.conflict && (
          <Button
            type="button"
            variant="secondary"
            className={styles.button + " sm:justify-self-start"}
            onClick={refresh}
          >
            Обновить подписку
          </Button>
        )}
        <Button
          type="submit"
          className={styles.button + " sm:justify-self-start"}
          loading={saving}
          disabled={disabled || error?.conflict}
        >
          {button}
        </Button>
        {message && (
          <p
            ref={focusResult}
            tabIndex={-1}
            className="text-green focus-visible:outline-primary-hover"
            role="status"
          >
            {message}
          </p>
        )}
      </fieldset>
    </form>
  );
}

export function Disclosure({
  detailsRef,
  operation,
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  detailsRef?: React.Ref<HTMLDetailsElement>;
  operation: Operation;
  children: ReactNode;
}) {
  const { busy, drafts } = useEditing();
  const [restored] = useState(() => !!drafts[operation]);
  return (
    <details
      ref={detailsRef}
      open={restored}
      className="group min-w-0"
      onKeyDown={(event) => {
        if (busy || event.key !== "Escape" || event.defaultPrevented) return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-disabled={busy}
        onClick={(event) => {
          if (busy) event.preventDefault();
        }}
        className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-lg py-3 font-semibold hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-primary-hover [&::-webkit-details-marker]:hidden"
      >
        <Icon aria-hidden size={20} className="shrink-0 text-dark-gray" />
        {title}
        <ChevronDown
          aria-hidden
          size={20}
          className="ml-auto shrink-0 group-open:rotate-180"
        />
      </summary>
      <div className="pb-5 sm:pl-8">{children}</div>
    </details>
  );
}
