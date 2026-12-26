"use client";
import { useContext, useEffect, useLayoutEffect } from "react";
import { ModalContext, ModalIdContext } from "./context";

export const useModals = () => useContext(ModalContext);

export function useModal(id: number) {
  const { busyIds, dirtyIds, requestClose } = useModals();
  return { busy: busyIds.has(id), close: () => requestClose(id), dirty: dirtyIds.has(id) };
}

export function useModalDraft(dirty: boolean, busy = false) {
  const id = useContext(ModalIdContext);
  const { clear, removeModal, setBusy, setDraftDirty } = useModals();

  useLayoutEffect(() => {
    if (id === null || !busy) return;
    setBusy(id, true);
    return () => setBusy(id, false);
  }, [busy, id, setBusy]);

  useEffect(() => {
    if (id === null) return;
    setDraftDirty(id, dirty);
    return () => setDraftDirty(id, false);
  }, [dirty, id, setDraftDirty]);

  return () => (id === null ? clear() : removeModal(id));
}
