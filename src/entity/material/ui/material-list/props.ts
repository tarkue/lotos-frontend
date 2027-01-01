import React from "react";
import type { InlineMaterial } from "../card/props";
import { Material } from "../../models/material";

export interface MaterialListProps
  extends React.HTMLAttributes<HTMLDivElement> {
  materials?: Material[];
  inline?: InlineMaterial[];
  courseId?: number;
  currentId?: number;
  moduleId?: number;
  linkToHeading?: boolean;
}
