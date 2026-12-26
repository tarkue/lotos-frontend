import Link from "next/link";
import type { Meta } from "@storybook/nextjs-vite";
import { useState, type ReactNode } from "react";
import { Bell, ArrowLeft } from "lucide-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, spyOn, userEvent, within } from "storybook/test";
import { api } from "@/src/shared/api";
import { LessonMedia } from "@/src/features/media";
import { MaterialList } from "@/src/entity/material";
import { Header } from "@/src/widgets/header";
import {
  HeaderNavigation,
  ProfileRedirect,
} from "@/src/features/header-action";
import { Container } from "@/src/shared/ui/container";
import { SidebarPortal, SidebarProvider } from "@/src/shared/ui/sidebar";
import { Typography } from "@/src/shared/ui/typography";

import { Footer } from "@/src/widgets/footer";

export default {
  title: "Media/Lesson",
  beforeEach: mockMedia,
  parameters: { layout: "fullscreen" },
} satisfies Meta;
function Frame({ video, children }: { video?: boolean; children: ReactNode }) {
  const root = "/catalog/courses/717/71/";
  const pathname = root + (video ? 702 : 701);
  const role = video ? 1 : 2;
  const [client] = useState(() => new QueryClient());
  return (
    <div className="min-h-screen bg-base-gray text-black">
      <Header>
        <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
          <HeaderNavigation pathname={pathname} role={role} />
          <Link href="/notifications" aria-label="Уведомления">
            <Bell className="m-2.5" />
          </Link>
          <ProfileRedirect path={pathname} />
        </div>
      </Header>
      <div className="pt-(--header-height)">
        <SidebarProvider>
          <SidebarPortal>
            <Link
              className="flex gap-2 items-center p-2 rounded-xl bg-base-gray"
              href="/catalog/courses/717"
            >
              <ArrowLeft size={20} />
              <div>
                <span className="text-sm text-dark-gray">Модуль 1</span>
                <Typography.Subtitle>Гидросфера</Typography.Subtitle>
              </div>
            </Link>
            <MaterialList
              currentId={video ? 702 : 701}
              courseId={717}
              moduleId={71}
              materials={[
                {
                  id: 701,
                  position: 1,
                  title: "Круговорот воды",
                  type: "presentation",
                },
                { id: 702, position: 2, title: "Видеоурок", type: "video" },
              ]}
            />
          </SidebarPortal>
          <Container
            component="main"
            className="flex-col gap-4 py-5 md:py-9 md:gap-6"
          >
            <div className="flex items-center flex-wrap gap-2 justify-between">
              <Typography.Heading>
                {video ? "Видеоурок" : "Круговорот воды"}
              </Typography.Heading>
            </div>
            <div className="rounded-2xl bg-white p-4 md:p-6 divide-y divide-base-border">
              <QueryClientProvider client={client}>
                {children}
              </QueryClientProvider>
            </div>
          </Container>
          <Footer />
        </SidebarProvider>
      </div>
    </div>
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
function mockMedia() {
  let retried = false;
  const done = { status: "done" };
  const mock = spyOn(api, "request").mockImplementation(
    async ({ url, method }) => {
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
  return () => mock.mockRestore();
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
    await userEvent.click(
      await canvas.findByRole("button", { name: "Открыть · Расшифровка" }),
    );
    await expect(
      await canvas.findByText("Вода испаряется с поверхности океана."),
    ).toBeVisible();
  },
};
export const LongFilename = () => (
  <Frame>
    <LessonMedia
      manage
      material={{
        type: "presentation",
        files: [
          file(
            713,
            "Практикум_Многолетние_наблюдения_за_атмосферными_осадками_в_Свердловской_области.pdf",
          ),
        ],
      }}
    />
  </Frame>
);
export const Empty = () => (
  <Frame>
    <LessonMedia manage material={{ type: "presentation", files: [] }} />
  </Frame>
);
