"use client";
import { Button } from "@/src/shared/ui/button";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { useRouter } from "next/navigation";
import type { MaterialActionProps } from "../models/material-action";
export function StartTest({ material, courseId }: MaterialActionProps) {
  const router = useRouter();
  const moduleId = material.module?.id ?? material.module_id;
  const testId = material.tests?.[0]?.id;
  if (!testId || !moduleId) return <p role="status">Тест пока недоступен</p>;
  return (
    <Button
      variant="primary"
      onClick={() =>
        router.push(
          formatEndpoint(Endpoint.TEST, [
            Number(courseId),
            moduleId,
            material.id,
            testId,
          ]),
        )
      }
    >
      Открыть тест
    </Button>
  );
}
