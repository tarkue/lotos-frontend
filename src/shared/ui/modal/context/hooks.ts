"use client";
import { useContext, useEffect } from "react";
import { ModalContext, ModalIdContext } from "./context";

export const useModals = () => useContext(ModalContext);

export function useModal(id: number) {
  const { dirtyIds, requestClose } = useModals();
  return { close: () => requestClose(id), dirty: dirtyIds.has(id) };
}

export function useModalDraft(dirty: boolean) {
  const id = useContext(ModalIdContext);
  const { clear, removeModal, setDraftDirty } = useModals();

  useEffect(() => {
    if (id === null) return;
    setDraftDirty(id, dirty);
    return () => setDraftDirty(id, false);
  }, [dirty, id, setDraftDirty]);

  return () => (id === null ? clear() : removeModal(id));
}
