"use client";
import { cn } from "@/src/shared/libs/utils";
import { useEffect, useRef, useState } from "react";
import { DefaultFormModalProps } from "../models/form-modal-props";
import { ModalContainer } from "../ui/container";
import { DefaultFormModal } from "../ui/form";
import { ModalContext } from "./context";

const MAX_MODALS = 2 as const;

export const ModalProvider = ({ children }: { children?: React.ReactNode }) => {
  const [modals, setModals] = useState<DefaultFormModalProps[]>([]);
  const nextModalId = useRef(0);

  useEffect(() => {
    if (modals.length > 0) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
      document.body.style.overflowX = "hidden";
    }
  }, [modals]);

  const clear = () => setModals([]);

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
    setModals((prevModals) => prevModals.filter((modal) => modal.id !== id));
  };

  return (
    <ModalContext.Provider value={{ modals, addModal, removeModal, clear }}>
      {children}
      {modals.map((modal) => (
        <ModalContainer
          key={modal.id}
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
      ))}
    </ModalContext.Provider>
  );
};
