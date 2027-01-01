import React from "react";
import { Material } from "../../models/material";

export interface MaterialListProps extends React.HTMLAttributes<HTMLDivElement> {
  materials?: Material[];
  version?: string;
  courseId?: number;
  currentId?: number;
  moduleId?: number;
  linkToHeading?: boolean;
}
