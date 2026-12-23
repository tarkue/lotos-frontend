// Local Next stand only. Test images stay in memory for the lifetime of the demo session.
import { randomInt, randomUUID } from "node:crypto";
const sessions = new Map();
const chunks = new WeakMap();
const coursesById = new Map();
export function filesFixture(req, res, path, send) {
  if (
    path === "/api/students/courses" &&
    req.headers.authorization === "Bearer access_token-test" &&
    new URL(req.url, "http://localhost").searchParams.get("search") ===
      "files-broken"
  ) {
    const courses = [
      "/api/files/41/download?token=obsolete",
      "https://old.example/api/files/42/download",
      "/api/files/43/download",
      "/api/files/44/download",
      "https://cdn.example/files/photo.png",
    ].map((img_url, i) => ({
      id: i + 41,
      title: "Курс " + i,
      img_url,
      created_at: "2026-01-01T00:00:00Z",
    }));
    send(200, {
      courses,
      total_pages: 1,
      page: 1,
      page_size: 10,
      total: courses.length,
    });
    return true;
  }
  if (path === "/api/files-demo") {
    res.writeHead(302, {
      "Set-Cookie": [
        "access_token=files-demo; Path=/",
        "role=2; Path=/",
        `files_demo_id=${randomUUID()}; Path=/`,
        "refresh_token=files-demo; Path=/",
      ],
      Location: "/catalog/all?q=files-demo",
    });
    res.end();
    return true;
  }
  if (req.headers.authorization !== "Bearer files-demo") return false;
  const owner = req.headers.cookie?.match(/files_demo_id=([a-f0-9-]+)/)?.[1];
  if (owner && req.method === "POST" && path === "/api/teacher/courses") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const { title, description, img_url } = JSON.parse(body);
        if (
          img_url &&
          ![...sessions.values()].some(
            (s) => s.owner === owner && s.file?.file_url === img_url,
          )
        )
          return send(403, {});
        const id = randomInt(100000, 1000000000);
        const course = {
          id,
          title,
          description,
          img_url,
          created_at: new Date().toISOString(),
        };
        coursesById.set(id, course);
        send(201, course);
      } catch {
        send(422, {});
      }
    });
    return true;
  }
  const match = path.match(
    /^\/api\/teacher\/courses\/(\d+)(?:\/(editors|applications|students))?$/,
  );
  if (
    req.method === "GET" &&
    match &&
    (match[1] === "41" || coursesById.has(Number(match[1])))
  ) {
    if (match[2]) {
      send(200, {
        [match[2]]: [],
        page: 1,
        page_size: 10,
        total: 0,
        total_pages: 0,
      });
      return true;
    }
    if (match[1] !== "41") {
      send(200, { ...coursesById.get(Number(match[1])), modules: [] });
      return true;
    }
  }
  if (req.method === "GET" && path === "/api/teacher/courses/41") {
    send(200, {
      id: 41,
      title: "Закрытая обложка",
      img_url: "/api/files/41/download",
      description: "Курс без доступной обложки",
      modules: [],
      created_at: "2026-01-01T00:00:00Z",
    });
    return true;
  }
  function quota() {
    const mine = [...sessions.values()].filter((s) => s.owner === owner);
    const used = mine.reduce(
      (n, s) => (s.status === "completed" ? n + s.total_bytes : n),
      0,
    );
    const reserved = mine.reduce(
      (n, s) => (s.status === "completed" ? n : n + s.total_bytes),
      2097152,
    );

    return {
      available_bytes: 12582912 - reserved - used,
      limit_bytes: 12582912,
      reserved_bytes: reserved,
      used_bytes: used,
      over_quota: false,
    };
  }
  if (path === "/api/files/storage") {
    send(200, quota());
    return true;
  }
  if (
    owner &&
    req.method === "GET" &&
    /^\/api\/files\/\d+\/download$/.test(path) &&
    path !== "/api/files/41/download"
  ) {
    const session = [...sessions.values()].find(
      (s) => s.owner === owner && s.file?.file_url === path,
    );
    if (
      !session ||
      !["image/png", "image/jpeg", "image/webp"].includes(session.mime_type)
    )
      send(404, {});
    else
      res
        .writeHead(200, {
          "Content-Type": session.mime_type,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        })
        .end(Buffer.concat(chunks.get(session)));
    return true;
  }
  if (path === "/api/files/41/download") {
    send(403, {});
    return true;
  }
  if (path === "/api/uploads" && req.method === "POST") {
    const total = Number(req.headers["upload-length"]);
    const usage = quota();
    if (!Number.isSafeInteger(total) || total <= 0) {
      send(400, {});
      return true;
    }
    if (total > usage.available_bytes) {
      send(413, {
        detail: {
          code: "storage_quota_exceeded",
          message: "Storage quota exceeded",
          ...usage,
        },
      });
      return true;
    }
    const id = randomUUID();
    const metadata = Object.fromEntries(
      (req.headers["upload-metadata"] || "").split(",").map((pair) => {
        const [key, value] = pair.trim().split(" ");
        return [key, Buffer.from(value || "", "base64").toString()];
      }),
    );
    sessions.set(id, {
      owner,
      session_id: id,
      original_filename: metadata.filename || "cover.png",
      mime_type: metadata.filetype || "application/octet-stream",
      expires_at: new Date(Date.now() + 3600000).toISOString(),
      error_code: null,
      upload_url: "/api/uploads/" + id,
      complete_url: "/api/uploads/" + id + "/complete",
      file: null,
      total_bytes: total,
      uploaded_bytes: 0,
      max_chunk_size: Math.max(1, Math.ceil(total / 8)),
      status: "uploading",
    });
    chunks.set(sessions.get(id), []);
    setTimeout(() => sessions.delete(id), 3600000).unref();
    res.writeHead(201, { Location: "/api/uploads/" + id }).end();
    return true;
  }
  if (!path.startsWith("/api/uploads/")) return false;
  const id = path.split("/")[3];
  const state = sessions.get(id);
  if (!state || state.owner !== owner) send(404, {});
  else if (path === state.complete_url) {
    if (req.method !== "POST") send(405, {});
    else if (state.uploaded_bytes !== state.total_bytes) send(409, {});
    else {
      state.status = "completed";
      state.expires_at = null;
      const fileId = [...sessions.values()].some(
        (s) => s.owner === owner && s.file?.id === 42,
      )
        ? randomInt(100000, 1000000000)
        : 42;
      state.file ??= {
        id: fileId,
        filename: "cover.png",
        original_filename: state.original_filename,
        file_url: `/api/files/${fileId}/download`,
        file_size: state.total_bytes,
        mime_type: state.mime_type,
        uploaded_at: new Date().toISOString(),
      };
      send(200, state.file);
    }
  } else if (path === state.upload_url + "/status" && req.method === "GET") {
    const status = { ...state };
    delete status.owner;
    delete status.mime_type;
    send(200, status);
  } else if (path !== state.upload_url) send(404, {});
  else if (req.method === "DELETE") {
    if (state.status === "completed") {
      send(409, {});
      return true;
    }
    sessions.delete(id);
    res.writeHead(204).end();
  } else if (req.method === "PATCH") {
    const parts = [];
    const length = Number(req.headers["content-length"]);
    if (
      !Number.isSafeInteger(length) ||
      length <= 0 ||
      length > state.max_chunk_size
    ) {
      send(413, {});
      return true;
    }
    req.on("data", (part) => parts.push(part));
    req.on("end", () =>
      setTimeout(() => {
        if (res.destroyed) return;
        if (Number(req.headers["upload-offset"]) !== state.uploaded_bytes)
          return send(409, {});
        if (state.uploaded_bytes + length > state.total_bytes)
          return send(413, {});
        chunks.get(state).push(...parts);
        state.uploaded_bytes += length;
        if (state.uploaded_bytes === state.total_bytes)
          state.status = "uploaded";
        res.writeHead(204, { "Upload-Offset": state.uploaded_bytes }).end();
      }, 900),
    );
  } else send(405, {});
  return true;
}
