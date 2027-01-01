import React from "react";
import { Module } from "../../models/module";

export interface ModuleContentProps extends React.HTMLAttributes<HTMLDivElement> {
  module: Module;
  version?: string;
  moduleAction?: React.ReactNode;
  action?: React.FC<Module>;
  defaultChecked?: boolean;
}
