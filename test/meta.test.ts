import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { createServerInstance } from "../src/server.ts";

let server: Server;
let base: string;

async function request(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${base}${path}`, init);
}

describe("GET /meta", () => {
  before(async () => {
    server = createServerInstance();
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");
    base = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  it("returns 200 with the exact service metadata", async () => {
    const res = await request("/meta");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /application\/json/);
    assert.deepEqual(await res.json(), { service: "literate-lamp", version: "1.0.0" });
  });
});
