"use client";
import { createContext } from "react";
import { ModalContextType } from "./types";

export const ModalContext = createContext<ModalContextType>(
  {} as ModalContextType
);

export const ModalIdContext = createContext<number | null>(null);
