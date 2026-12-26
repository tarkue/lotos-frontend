"use client";
import { cn } from "@/src/shared/libs/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { DefaultFormModalProps } from "../models/form-modal-props";
import { ModalContainer } from "../ui/container";
import { DefaultFormModal } from "../ui/form";
import { UnsavedChangesDialog } from "../ui/unsaved-changes";
import { ModalContext, ModalIdContext } from "./context";

const MAX_MODALS = 2 as const;

export const ModalProvider = ({ children }: { children?: React.ReactNode }) => {
  const [modals, setModals] = useState<DefaultFormModalProps[]>([]);
  const nextModalId = useRef(0);
  const drafts = useRef(new Set<number>());
  const saveButtons = useRef(new Map<number, HTMLButtonElement>());
  const [pendingClose, setPendingClose] = useState<{ id: number; hasSave: boolean; canSave: boolean } | null>(null);
  const [dirtyIds, setDirtyIds] = useState<ReadonlySet<number>>(new Set());

  const setDraftDirty = useCallback((id: number, dirty: boolean) => {
    if (drafts.current.has(id) === dirty) return;
    if (dirty) drafts.current.add(id);
    else drafts.current.delete(id);
    setDirtyIds(new Set(drafts.current));
  }, []);

  const setSaveButton = useCallback(
    (id: number, button: HTMLButtonElement | null) => {
      if (button) saveButtons.current.set(id, button);
      else saveButtons.current.delete(id);
    },
    [],
  );

  const [busyIds, setBusyIds] = useState<ReadonlySet<number>>(new Set());
  const setBusy = useCallback((id: number, busy: boolean) => {
    setBusyIds((previous) => {
      if (previous.has(id) === busy) return previous;
      const next = new Set(previous);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const hasDirtyDrafts = dirtyIds.size > 0;
  useEffect(() => {
    if (!hasDirtyDrafts) return;
    function confirmUnload(event: BeforeUnloadEvent) {
      if (!drafts.current.size) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", confirmUnload);
    return () => window.removeEventListener("beforeunload", confirmUnload);
  }, [hasDirtyDrafts]);

  useEffect(() => {
    if (modals.length > 0) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
      document.body.style.overflowX = "hidden";
    }
  }, [modals]);

  const clear = () => {
    setPendingClose(null);
    drafts.current.clear();
    setDirtyIds(new Set());
    setModals([]);
  };

  const addModal = (modal: Omit<DefaultFormModalProps, "id">) => {
    const id = nextModalId.current++;
    const newModal = {
      id,
      isOpen: true,
      ...modal,
    };

    setModals((prevModals) => [...prevModals, newModal].slice(-MAX_MODALS));
    return id;
  };

  const removeModal = (id: number) => {
    setPendingClose((pending) => (pending?.id === id ? null : pending));
    setDraftDirty(id, false);
    setModals((prevModals) => prevModals.filter((modal) => modal.id !== id));
  };

  const requestClose = (id: number) => {
    if (busyIds.has(id)) return;
    if (!drafts.current.has(id)) {
      removeModal(id);
      return;
    }
    const saveButton = saveButtons.current.get(id);
    setPendingClose({ id, hasSave: !!saveButton, canSave: Boolean(saveButton && !saveButton.matches(":disabled")) });
  };

  return (
    <ModalContext.Provider
      value={{
        modals,
        addModal,
        removeModal,
        clear,
        busyIds,
        setBusy,
        dirtyIds,
        setDraftDirty,
        setSaveButton,
        requestClose,
      }}
    >
      {children}
      {modals.map((modal) => (
        <ModalIdContext.Provider key={modal.id} value={modal.id}>
          <ModalContainer
            id={modal.id}
            maxWidth={modal.maxWidth}
            fullScreen={modal.fullScreen}
            title={modal.title}
          >
            <DefaultFormModal
              {...modal}
              className={cn("w-full", modal.className)}
            />
          </ModalContainer>
        </ModalIdContext.Provider>
      ))}
      {pendingClose !== null && (
        <UnsavedChangesDialog
          canSave={pendingClose.canSave}
          onCancel={() => setPendingClose(null)}
          onDiscard={() => removeModal(pendingClose.id)}
          onSave={pendingClose.hasSave ? () => {
            setPendingClose(null);
            saveButtons.current.get(pendingClose.id)?.click();
          } : undefined}
        />
      )}
    </ModalContext.Provider>
  );
};
