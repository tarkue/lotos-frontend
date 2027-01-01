import React from "react";
import type { InlineMaterial } from "@/src/entity/material";
export type InlineModule = Pick<Module, "title" | "position"> & {
  inline: InlineMaterial[];
};
import { Module } from "../../models/module";

export interface ModuleContentProps
  extends React.HTMLAttributes<HTMLDivElement> {
  module: Module | InlineModule;
  action?: React.FC<Module>;
  defaultChecked?: boolean;
}
