import { DefaultFormModalProps } from "../models/form-modal-props";

export interface ModalContextType {
  modals: DefaultFormModalProps[];
  addModal: (modal: Omit<DefaultFormModalProps, "id">) => number;
  removeModal: (id: number) => void;
  clear: () => void;
  busyIds: ReadonlySet<number>;
  setBusy: (id: number, busy: boolean) => void;
  dirtyIds: ReadonlySet<number>;
  setDraftDirty: (id: number, dirty: boolean) => void;
  setSaveButton: (id: number, button: HTMLButtonElement | null) => void;
  requestClose: (id: number) => void;
}
