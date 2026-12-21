"use client";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { MaterialActionProps } from "./models/material-action";
import { MaterialComplete } from "./ui/complete";
import { DeleteMaterial } from "./ui/delete";
import { StartTest } from "./ui/start-test";
import { PrevMaterialAction } from "./ui/prev";
import { NextMaterialAction } from "./ui/next";
import {
  MaterialType,
  type HomeworkResponseDTO,
} from "@/src/shared/api/exports";
import { UpdateMaterial } from "./ui/update-material";

export const MaterialAction = (props: MaterialActionProps) => {
  const { role } = useAuth();

  if (role === RoleType.STUDENT) {
    return null;
  }

  if (role === RoleType.ADMIN || role === RoleType.TEACHER) {
    return (
      <div className="w-full flex justify-end gap-2 flex-col md:flex-row">
        <DeleteMaterial {...props} />
      </div>
    );
  }

  return <></>;
};

export const FooterContentMaterialAction = (
  props: MaterialActionProps & { homework?: HomeworkResponseDTO },
) => {
  const { role } = useAuth();

  if (role === RoleType.STUDENT) {
    const Action = props.material.has_tests ? StartTest : MaterialComplete;
    return <Action {...props} />;
  }

  if (role === RoleType.ADMIN || role === RoleType.TEACHER) {
    return (
      <div className="w-full flex justify-end gap-2 flex-col md:flex-row">
        {(props.material.has_tests ||
          props.material.type === MaterialType.VIDEO ||
          props.material.type === MaterialType.PRESENTATION ||
          props.material.type === MaterialType.TEXT ||
          props.homework) && <UpdateMaterial {...props} />}
      </div>
    );
  }

  return <></>;
};

export const NavigationMaterialAction = (props: MaterialActionProps) => (
  <div className="flex justify-between items-center">
    <PrevMaterialAction {...props} />
    <NextMaterialAction {...props} />
  </div>
);
