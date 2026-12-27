import type { Meta } from "@storybook/nextjs-vite";
import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, spyOn, userEvent, within } from "storybook/test";
import { api } from "@/src/shared/api";
import { AuthProvider } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import {
  getClientSideCookie,
  deleteClientSideCookie,
  setCookie,
} from "@/src/shared/libs/cookie";
import { LessonMedia } from "@/src/features/media";
import { MaterialContent } from "@/src/entity/material/content";
import { Header } from "@/src/widgets/header";
import { ModuleSidebar } from "@/src/pages/course/module-sidebar";
import {
  MaterialAction,
  FooterContentMaterialAction,
  NavigationMaterialAction,
} from "@/src/features/material-action";
import { Container } from "@/src/shared/ui/container";
import { ModalProvider } from "@/src/shared/ui/modal";
import { SidebarProvider } from "@/src/shared/ui/sidebar";
import { Footer } from "@/src/widgets/footer";

const courseModule = {
  id: 71,
  course_id: 717,
  title: "Гидросфера",
  position: 1,
};
const materials = [
  {
    id: 701,
    position: 1,
    title: "Круговорот воды",
    type: "presentation",
    module: courseModule,
  },
  {
    id: 702,
    position: 2,
    title: "Видеоурок",
    type: "video",
    module: courseModule,
  },
];
const route = "/catalog/courses/717/71/";

export default {
  title: "Media/Lesson",
  beforeEach: mockMedia,
  parameters: {
    layout: "fullscreen",
    nextjs: { navigation: { pathname: route + "701" } },
    docs: { story: { inline: false } },
  },
} satisfies Meta;
function Frame({
  video,
  long,
  children,
}: {
  video?: boolean;
  long?: boolean;
  children: ReactNode;
}) {
  const [client] = useState(() => new QueryClient());
  const lessons = long
    ? [
        {
          ...materials[0],
          title:
            "Круговорот воды · Как связаны процессы испарения, переноса влаги в атмосфере и выпадения осадков на территории Урала и Западной Сибири в разные сезоны года",
        },
        materials[1],
      ]
    : materials;
  const material = lessons[video ? 1 : 0];
  const actions = { courseId: "717", material };
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ModalProvider>
          <div className="min-h-screen bg-base-gray text-black">
            <Header />
            <div className="pt-(--header-height)">
              <SidebarProvider>
                <ModuleSidebar
                  module={{ ...courseModule, materials: lessons }}
                  currentId={material.id}
                  collapseManagement
                />
                <Container
                  component="main"
                  className="flex flex-col gap-6 items-center px-2.5 pb-4 min-h-[calc(100dvh-var(--footer-height-and-padding))] h-max"
                >
                  <div className="w-full min-h-full flex flex-col mt-9 gap-6">
                    <MaterialContent material={material} media={children} />
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:[&>div]:w-auto">
                      <MaterialAction
                        {...actions}
                        nextMaterial={video ? undefined : materials[1]}
                      />
                      <FooterContentMaterialAction {...actions} />
                    </div>
                    <NavigationMaterialAction
                      {...actions}
                      prevMaterial={video ? materials[0] : undefined}
                      nextMaterial={video ? undefined : materials[1]}
                    />
                  </div>
                </Container>
                <Footer />
              </SidebarProvider>
            </div>
          </div>
        </ModalProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function file(id: number, name: string) {
  return {
    id,
    file_id: id,
    file: {
      id,
      filename: name,
      original_filename: name,
      file_url: `/api/files/${id}/download`,
      file_size: 1024,
      mime_type: "application/octet-stream",
      uploaded_at: "2026-01-01T00:00:00Z",
    },
  };
}
function mockMedia({ id }: { id: string }) {
  const previousRole = getClientSideCookie("role");
  const session = spyOn(api, "isAuthenticated").mockReturnValue(true);
  const profile = spyOn(api.users, "getMyProfile").mockResolvedValue({
    id: 717,
    email: "demo@example.com",
    first_name: "Анна",
    last_name: "Иванова",
    created_at: "2026-01-01T00:00:00Z",
    role_id: id.endsWith("--video") ? RoleType.STUDENT : RoleType.TEACHER,
  });
  const complete = spyOn(api.student, "completeMaterial").mockResolvedValue({
    id: 1,
    lesson_id: 702,
    completed_at: "2026-01-01T00:00:00Z",
  });
  let retried = false;
  const done = { status: "done" };
  const mock = spyOn(api, "request").mockImplementation(
    async ({ url, method }) => {
      if (url?.endsWith("/unread-count")) return { unread: 0 };
      if (url === "/organization")
        return { features: { lecture_summaries: true } };
      if (url === "/files/711/download")
        return (
          await fetch(new URL("../e2e/media/sample.mp3", import.meta.url))
        ).blob();
      if (url === "/files/712/download")
        return (
          await fetch(new URL("../e2e/media/sample.pptx", import.meta.url))
        ).blob();
      if (url === "/files/714/download")
        return (await fetch("/fixtures/player-sample.mp4")).blob();
      if (url?.endsWith("/pdf") || url === "/files/713/download")
        return (await fetch("/fixtures/document.pdf")).blob();
      if (url?.endsWith("/download")) throw new Error("Файл недоступен");
      if (url?.includes("subtitles.vtt"))
        return new Blob(
          [
            "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nВода испаряется.\n\n00:00:02.000 --> 00:00:05.000\nОбразуются облака.",
          ],
          { type: "text/vtt" },
        );
      if (url?.includes("subtitles.srt"))
        return new Blob(
          [
            "1\n00:00:00,000 --> 00:00:02,000\nВода испаряется.\n\n2\n00:00:02,000 --> 00:00:05,000\nОбразуются облака.",
          ],
          { type: "application/x-subrip" },
        );
      if (url?.endsWith("/transcription/result"))
        return {
          text: "Вода испаряется.",
          segments: [
            { start: 0, text: "Вода испаряется с поверхности океана." },
            {
              start: 2,
              text: "В атмосфере пар охлаждается и образует облака.",
            },
          ],
        };
      if (url?.endsWith("/summary/result"))
        return {
          title: "Вода в природе",
          summary: "Вода меняет своё состояние.",
          key_points: ["Испарение"],
          chapters: [],
        };
      if (url?.endsWith("/document/result")) return "Выпишите виды облаков.";
      if (url?.endsWith("/document")) {
        if (method === "POST") retried = true;
        return retried
          ? done
          : { status: "failed", error_code: "invalid_document" };
      }
      if (url?.endsWith("/inspect")) return done;
      if (
        url?.endsWith("/transcription") ||
        url?.endsWith("/summary") ||
        url?.endsWith("/presentation")
      )
        return done;
      throw new Error("Неизвестная операция");
    },
  );
  return () => {
    mock.mockRestore();
    complete.mockRestore();
    profile.mockRestore();
    session.mockRestore();
    if (previousRole) setCookie("role", previousRole);
    else deleteClientSideCookie("role");
  };
}

export const Teacher = () => (
  <Frame>
    <LessonMedia
      manage
      material={{
        type: "presentation",
        files: [
          file(711, "Лекция.mp3"),
          file(712, "Облака.pptx"),
          file(713, "Практикум.pdf"),
        ],
      }}
    />
  </Frame>
);
export const Video = {
  parameters: { nextjs: { navigation: { pathname: route + "702" } } },
  render: () => (
    <Frame video>
      <LessonMedia
        manage={false}
        material={{
          type: "video",
          transcript: "Прежний текст",
          files: [file(714, "Осадки.mp4")],
        }}
      />
    </Frame>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("link", { name: "Вернуться к курсу" }),
    ).toHaveAttribute("href", "/catalog/courses/717");
    await expect(
      await canvas.findByRole("link", { name: "Назад" }),
    ).toHaveAttribute("href", route + "701#lesson-heading");
    await expect(
      await canvas.findByRole("button", { name: "Отметить изученным" }),
    ).toBeEnabled();
    await userEvent.click(
      await canvas.findByRole("button", { name: "Открыть · Расшифровка" }),
    );
    await expect(
      await canvas.findByText("Вода испаряется с поверхности океана."),
    ).toBeVisible();
  },
};
const reportName =
  "Многолетние_наблюдения_за_атмосферными_осадками_в_Свердловской_области_";
export const LongFilename = {
  render: () => (
    <Frame long>
      <LessonMedia
        manage
        material={{
          type: "presentation",
          files: [
            file(711, reportName + "Лекция.mp3"),
            file(712, reportName + "Облака.pptx"),
            file(713, reportName + "Практикум.pdf"),
          ],
        }}
      />
    </Frame>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const pdf = canvas.getByRole("region", {
      name: /Обработка файла .*Практикум.pdf/,
    });
    const toggle = await within(pdf).findByRole("button", {
      name: "Показать полное имя файла",
    });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(within(pdf).getByRole("heading")).toHaveTextContent(
      reportName + "Практикум.pdf",
    );
    await userEvent.keyboard("{Escape}");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  },
};
export const Empty = () => (
  <Frame>
    <LessonMedia manage material={{ type: "presentation", files: [] }} />
  </Frame>
);
