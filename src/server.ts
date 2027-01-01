import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { BookStore } from "./store.ts";

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(payload);
}

/** Parse a non-negative integer query value; undefined when not all digits. */
function parsePaginationInteger(raw: string): number | undefined {
  if (!/^\d+$/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : undefined;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

type JsonBodyResult =
  | { ok: true; value: unknown }
  | { ok: false; reason: "malformed" | "empty" };

async function readJsonBody(req: IncomingMessage): Promise<JsonBodyResult> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (text === "") return { ok: false, reason: "empty" };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, reason: "malformed" };
  }
}

/**
 * Build the Lamp Library request handler backed by a fresh store.
 * Exported so tests can run the real handler on an ephemeral port
 * without starting the entry point.
 */
export function createHandler(store: BookStore = new BookStore()): Handler {
  return async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const method = req.method ?? "GET";
      const segments = url.pathname.split("/").filter(Boolean);

      if (method === "GET" && url.pathname === "/health") {
        sendJson(res, 200, {
          status: "ok",
          count: store.list().length,
          uptime: process.uptime(),
        });
        return;
      }

      if (method === "GET" && url.pathname === "/meta") {
        sendJson(res, 200, { service: "literate-lamp", version: "1.0.0" });
        return;
      }

      if (segments[0] === "books" && segments.length === 1) {
        if (method === "POST") {
          const parsed = await readJsonBody(req);
          if (!parsed.ok) {
            sendJson(res, 400, {
              error:
                parsed.reason === "malformed"
                  ? "malformed JSON"
                  : "request body must be a JSON object",
            });
            return;
          }
          const body = parsed.value;
          if (typeof body !== "object" || body === null || Array.isArray(body)) {
            sendJson(res, 400, { error: "title and author are required" });
            return;
          }
          const { title, author } = body as { title?: unknown; author?: unknown };
          if (!isNonEmptyString(title) || !isNonEmptyString(author)) {
            sendJson(res, 400, { error: "title and author must be non-empty strings" });
            return;
          }
          if (title.length > 200 || author.length > 200) {
            sendJson(res, 400, { error: "title and author must be at most 200 characters" });
            return;
          }
          sendJson(res, 201, store.create(title, author));
          return;
        }
        if (method === "GET") {
          const q = url.searchParams.get("q");
          let all = q === null ? store.list() : store.search(q);
          const sort = url.searchParams.get("sort");
          if (sort !== null) {
            if (sort !== "title" && sort !== "author") {
              sendJson(res, 400, { error: "sort must be one of: title, author" });
              return;
            }
            // Sort after the q filter and before limit/offset pagination.
            all = [...all].sort((a, b) => a[sort].localeCompare(b[sort]));
          }
          const limitRaw = url.searchParams.get("limit");
          const offsetRaw = url.searchParams.get("offset");
          if (limitRaw === null && offsetRaw === null) {
            sendJson(res, 200, all);
            return;
          }
          const limit = limitRaw === null ? undefined : parsePaginationInteger(limitRaw);
          if (limitRaw !== null && (limit === undefined || limit < 1)) {
            sendJson(res, 400, { error: "limit must be a positive integer" });
            return;
          }
          const offset = offsetRaw === null ? 0 : parsePaginationInteger(offsetRaw);
          if (offset === undefined) {
            sendJson(res, 400, { error: "offset must be a non-negative integer" });
            return;
          }
          const page =
            limit === undefined
              ? all.slice(offset)
              : all.slice(offset, offset + limit);
          // Total is the filtered count, before pagination; the body stays
          // a bare array so the existing response shape is unchanged.
          sendJson(res, 200, page, { "x-total-count": String(all.length) });
          return;
        }
      }

      if (segments[0] === "books" && segments.length === 2) {
        const id = decodeURIComponent(segments[1]);
        if (method === "GET") {
          const book = store.getById(id);
          if (!book) {
            sendJson(res, 404, { error: "book not found" });
            return;
          }
          sendJson(res, 200, book);
          return;
        }
        if (method === "PATCH") {
          const parsed = await readJsonBody(req);
          if (!parsed.ok) {
            sendJson(res, 400, {
              error:
                parsed.reason === "malformed"
                  ? "malformed JSON"
                  : "request body must be a JSON object",
            });
            return;
          }
          const body = parsed.value;
          if (
            typeof body !== "object" ||
            body === null ||
            Array.isArray(body) ||
            typeof (body as { borrowed?: unknown }).borrowed !== "boolean"
          ) {
            sendJson(res, 400, { error: "borrowed must be a boolean" });
            return;
          }
          const updated = store.setBorrowed(id, (body as { borrowed: boolean }).borrowed);
          if (!updated) {
            sendJson(res, 404, { error: "book not found" });
            return;
          }
          sendJson(res, 200, updated);
          return;
        }
        if (method === "DELETE") {
          if (!store.delete(id)) {
            sendJson(res, 404, { error: "book not found" });
            return;
          }
          res.writeHead(204);
          res.end();
          return;
        }
      }

      // Unknown routes, and unsupported methods on known paths: JSON 404.
      sendJson(res, 404, { error: "not found" });
    } catch {
      if (!res.headersSent) sendJson(res, 400, { error: "invalid request" });
      else res.end();
    }
  };
}

/** Create a `node:http` server bound to the given handler (fresh store by default). */
export function createServerInstance(handler: Handler = createHandler()): Server {
  return createServer((req, res) => {
    void handler(req, res);
  });
}

// Shared handler/server instances with fresh stores, for consumers that
// prefer to import a ready-made handler or server instead of a factory.
export const handler: Handler = createHandler();
export const server: Server = createServerInstance();
export default server;
