// Local Next stand only. No file content is stored.
import { randomUUID } from "node:crypto";
const sessions = new Map();
export function filesFixture(req, res, path, send) {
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
  if (path === "/api/files/storage") {
    const mine = [...sessions.values()].filter((s) => s.owner === owner);
    const used = mine.reduce(
      (n, s) => (s.status === "completed" ? n + s.total_bytes : n),
      0,
    );
    const reserved = mine.reduce(
      (n, s) => (s.status === "completed" ? n : n + s.total_bytes),
      2097152,
    );

    send(200, {
      available_bytes: 12582912 - reserved - used,
      limit_bytes: 12582912,
      reserved_bytes: reserved,
      used_bytes: used,
      over_quota: false,
    });
    return true;
  }
  if (path === "/api/files/41/download") {
    send(403, {});
    return true;
  }
  if (path === "/api/uploads") {
    const total = Number(req.headers["upload-length"]);
    if (total > 10485760) {
      send(413, {});
      return true;
    }
    const id = randomUUID();
    sessions.set(id, {
      owner,
      total_bytes: total,
      uploaded_bytes: 0,
      max_chunk_size: Math.max(1, Math.ceil(total / 8)),
      status: "uploading",
    });
    res.writeHead(201, { Location: "/api/uploads/" + id }).end();
    return true;
  }
  if (!path.startsWith("/api/uploads/")) return false;
  const id = path.split("/")[3];
  const state = sessions.get(id);
  if (!state || state.owner !== owner) send(404, {});
  else if (req.method === "DELETE") {
    if (state.status === "completed") {
      send(409, {});
      return true;
    }
    sessions.delete(id);
    res.writeHead(204).end();
  } else if (req.method === "PATCH") {
    req.resume();
    setTimeout(() => {
      if (res.destroyed) return;
      if (Number(req.headers["upload-offset"]) !== state.uploaded_bytes)
        return send(409, {});
      state.uploaded_bytes += Number(req.headers["content-length"]);
      res.writeHead(204, { "Upload-Offset": state.uploaded_bytes }).end();
    }, 900);
  } else if (path.endsWith("/complete")) {
    state.status = "completed";
    state.file = {
      id: 42,
      file_url: "/api/files/42/download",
      original_filename: "cover.png",
    };
    send(200, state.file);
  } else send(200, state);
  return true;
}
