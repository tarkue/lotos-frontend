"use client";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MaterialActionProps } from "../models/material-action";

export const MaterialComplete = ({
  material,
  nextMaterial,
  courseId,
}: MaterialActionProps) => {
  const [isCompleted, setIsCompleted] = useState<boolean>(
    material.is_completed ? material.is_completed : false,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const handle = async () => {
    if (!material.module || pending) return;
    setPending(true);
    setError("");
    try {
      const ids = [Number.parseInt(courseId), material.module.id];
      await api.student.completeMaterial(ids[0], ids[1], material.id);
      setIsCompleted(true);
      if (nextMaterial !== undefined) {
        router.push(
          formatEndpoint(Endpoint.MATERIAL, [...ids, nextMaterial.id]),
        );
      }
    } catch (error) {
      setError(getApiErrorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
      <Button
        loading={pending}
        onClick={handle}
        variant={isCompleted ? "primary" : "secondary"}
        className="min-h-11 group font-semibold"
        disabled={isCompleted}
      >
        {isCompleted ? "Изучено" : "Отметить изученным"}
        <Icon
          size="20"
          glyph="done"
          color="dark-gray"
          className="duration-300 transition group-hover:bg-black group-disabled:group-hover:bg-gray"
        />
      </Button>
    </div>
  );
};
