"use client";
import { cn } from "@/src/shared/libs/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { DefaultFormModalProps } from "../models/form-modal-props";
import { ModalContainer } from "../ui/container";
import { DefaultFormModal } from "../ui/form";
import { ModalContext, ModalIdContext } from "./context";

const MAX_MODALS = 2 as const;

export const ModalProvider = ({ children }: { children?: React.ReactNode }) => {
  const [modals, setModals] = useState<DefaultFormModalProps[]>([]);
  const nextModalId = useRef(0);
  const drafts = useRef(new Set<number>());
  const [dirtyIds, setDirtyIds] = useState<ReadonlySet<number>>(new Set());

  const setDraftDirty = useCallback((id: number, dirty: boolean) => {
    if (drafts.current.has(id) === dirty) return;
    if (dirty) drafts.current.add(id);
    else drafts.current.delete(id);
    setDirtyIds(new Set(drafts.current));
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
    setDraftDirty(id, false);
    setModals((prevModals) => prevModals.filter((modal) => modal.id !== id));
  };

  const requestClose = (id: number) => {
    if (
      drafts.current.has(id) &&
      !window.confirm("Изменения не сохранены. Закрыть форму без сохранения?")
    )
      return;
    removeModal(id);
  };

  return (
    <ModalContext.Provider
      value={{ modals, addModal, removeModal, clear, dirtyIds, setDraftDirty, requestClose }}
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
    </ModalContext.Provider>
  );
};
