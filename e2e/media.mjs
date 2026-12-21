// Isolated course for manual Browser QA and server-rendered Playwright pages.
export function mediaFixture(req, res, path, send) {
  if (path === "/api/media-demo") {
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=media-teacher; Path=/",
        "refresh_token=refresh_token-test; Path=/",
        "role=2; Path=/",
        "media_retry=; Max-Age=0; Path=/",
      ],
      Location: "/catalog/courses/717/71/701",
    });
    res.end();
    return true;
  }
  const demo = req.headers.authorization === "Bearer media-teacher";
  if (!demo && req.headers.authorization !== "Bearer access_token-test")
    return false;
  const reply = (data, status = 200) => {
    send(status, data);
    return true;
  };
  if (demo && path === "/api/users/profile")
    return reply({
      id: 2,
      first_name: "Анна",
      last_name: "Лотова",
      email: "anna@example.test",
      role_id: 2,
      created_at: "2026-01-01T00:00:00Z",
    });
  const file = (id, name) => ({
    id,
    file_id: id,
    file: {
      id,
      original_filename: name,
      file_url: `/api/files/${id}/download`,
    },
  });
  const materials = [
    {
      id: 701,
      module_id: 71,
      title: "Круговорот воды",
      type: "presentation",
      position: 1,
      files: [
        file(711, "Лекция.mp3"),
        file(712, "Облака.pptx"),
        file(713, "Практикум.pdf"),
      ],
    },
    {
      id: 702,
      module_id: 71,
      title: "Видеоурок",
      type: "video",
      position: 2,
      files: [file(714, "Осадки.mp4")],
      transcript: "Прежний текст",
    },
  ];
  const courseModule = {
    id: 71,
    course_id: 717,
    title: "Гидросфера",
    position: 1,
    materials,
  };
  const match = path.match(
    /^\/api\/(?:teacher\/courses|students\/my-courses)\/717\/modules\/71(?:\/materials\/(701|702)(?:\/(comments|homework))?)?$/,
  );
  if (match)
    return reply(
      match[2] === "comments"
        ? { comments: [], total_pages: 1 }
        : match[2] === "homework"
          ? []
          : match[1]
            ? materials.find((m) => m.id === Number(match[1]))
            : courseModule,
    );
  const task_id = "12345678-1234-4567-8123-123456789012";
  const done = { status: "done", task_id };
  if (
    req.method === "POST" &&
    /^\/api\/jobs\/files\/71[1-4]\/inspect$/.test(path)
  )
    return reply({ ...done, status: "pending" }, 202);
  if (path === "/api/jobs/" + task_id) return reply(done);
  if (req.method === "POST" && path === "/api/jobs/" + task_id + "/retry") {
    res.setHeader("Set-Cookie", "media_retry=1; Path=/; HttpOnly");
    return reply({ ...done, status: "pending" }, 202);
  }
  if (
    path === "/api/files/713/document" &&
    req.headers.cookie?.includes("media_retry=1")
  )
    return reply(done);
  if (path === "/api/files/713/document")
    return reply({
      ...done,
      status: "failed",
      error: "Не удалось прочитать документ.",
    });
  if (path === "/api/files/713/document/result") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Выпишите виды облаков.");
    return true;
  }
  if (path === "/api/files/712/presentation") return reply(done);
  if (path === "/api/files/712/presentation/pdf") {
    res.writeHead(200, { "Content-Type": "application/pdf" });
    res.end("%PDF-1.4\n%%EOF");
    return true;
  }
  if (!/^\/api\/files\/(711|714)\//.test(path)) return false;
  if (path.endsWith("/transcription") || path.endsWith("/summary"))
    return reply(done);
  if (path.endsWith("/transcription/result"))
    return reply({
      text: "Вода испаряется.",
      segments: [
        { start: 0, text: "Вода испаряется с поверхности океана." },
        { start: 13, text: "В атмосфере пар охлаждается и образует облака." },
      ],
    });
  if (path.endsWith("/summary/result"))
    return reply({
      title: "Вода в природе",
      summary: "Вода меняет своё состояние.",
      key_points: ["Испарение"],
      chapters: [
        {
          start: 13,
          title: "Облака",
          summary: "Водяной пар конденсируется.",
          key_points: ["Конденсация"],
        },
      ],
    });
  if (path.includes("/subtitles.")) {
    if (path.endsWith(".vtt")) {
      res.writeHead(200, { "Content-Type": "text/vtt" });
      res.end("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nВода");
      return true;
    }
    res.writeHead(200, { "Content-Type": "application/x-subrip" });
    res.end("1\n00:00:00,000 --> 00:00:01,000\nВода");
    return true;
  }
  return false;
}
