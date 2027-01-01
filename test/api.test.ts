import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { createServerInstance } from "../src/server.ts";

let server: Server;
let base: string;

async function request(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${base}${path}`, init);
}

async function createBook(title: string, author: string) {
  const res = await request("/books", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title, author }),
  });
  assert.equal(res.status, 201);
  return res.json() as Promise<{ id: string; title: string; author: string; borrowed: boolean }>;
}

describe("Lamp Library API", () => {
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

  it("GET /health returns 200 JSON", async () => {
    const res = await request("/health");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /application\/json/);
    const body = await res.json();
    assert.equal(typeof body, "object");
  });

  it("GET /health returns status, stored count and numeric uptime", async () => {
    const before = ((await (await request("/books")).json()) as unknown[]).length;
    const res = await request("/health");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /application\/json/);
    const body = (await res.json()) as { status: string; count: number; uptime: number };
    assert.equal(body.status, "ok");
    assert.equal(body.count, before);
    assert.equal(typeof body.uptime, "number");
    assert.ok(Number.isFinite(body.uptime) && body.uptime >= 0);

    await createBook("Health Count Probe", "Probe Author");
    const afterBody = (await (await request("/health")).json()) as {
      status: string;
      count: number;
      uptime: number;
    };
    assert.equal(afterBody.status, "ok");
    assert.equal(afterBody.count, before + 1);
    assert.equal(typeof afterBody.uptime, "number");
    assert.ok(afterBody.uptime >= 0);
  });

  it("POST /books creates a book with borrowed:false (201)", async () => {
    const book = await createBook("The Left Hand of Darkness", "Ursula K. Le Guin");
    assert.equal(book.title, "The Left Hand of Darkness");
    assert.equal(book.author, "Ursula K. Le Guin");
    assert.equal(book.borrowed, false);
    assert.equal(typeof book.id, "string");
    assert.ok(book.id.length > 0);
  });

  it("GET /books lists all books", async () => {
    const res = await request("/books");
    assert.equal(res.status, 200);
    const books = (await res.json()) as Array<{ title: string }>;
    assert.ok(Array.isArray(books));
    assert.ok(books.some((b) => b.title === "The Left Hand of Darkness"));
  });

  it("GET /books?q= filters case-insensitively over title and author", async () => {
    await createBook("Dune", "Frank Herbert");
    await createBook("Foundation", "Isaac Asimov");

    const byTitle = await (await request("/books?q=DUNE")).json();
    assert.deepEqual(
      (byTitle as Array<{ title: string }>).map((b) => b.title),
      ["Dune"],
    );

    const byAuthor = await (await request("/books?q=asimov")).json();
    assert.deepEqual(
      (byAuthor as Array<{ title: string }>).map((b) => b.title),
      ["Foundation"],
    );

    const noMatch = await (await request("/books?q=zzzz")).json();
    assert.deepEqual(noMatch, []);
  });

  it("GET /books/:id returns the book", async () => {
    const created = await createBook("Kindred", "Octavia E. Butler");
    const res = await request(`/books/${created.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), created);
  });

  it("GET /books/:id returns 404 for an unknown id", async () => {
    const res = await request("/books/no-such-id");
    assert.equal(res.status, 404);
  });

  it("PATCH /books/:id borrows and returns a book", async () => {
    const created = await createBook("Neuromancer", "William Gibson");

    const borrowedRes = await request(`/books/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ borrowed: true }),
    });
    assert.equal(borrowedRes.status, 200);
    assert.equal((await borrowedRes.json()).borrowed, true);

    const returnedRes = await request(`/books/${created.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ borrowed: false }),
    });
    assert.equal(returnedRes.status, 200);
    assert.equal((await returnedRes.json()).borrowed, false);

    const fetched = await (await request(`/books/${created.id}`)).json();
    assert.equal((fetched as { borrowed: boolean }).borrowed, false);
  });

  it("PATCH /books/:id returns 400 when borrowed is not a boolean", async () => {
    const created = await createBook("Ancillary Justice", "Ann Leckie");
    for (const bad of [{ borrowed: "yes" }, { borrowed: 1 }, {}, { borrowed: null }]) {
      const res = await request(`/books/${created.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(bad),
      });
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(bad)}`);
    }
  });

  it("PATCH /books/:id returns 404 for an unknown id", async () => {
    const res = await request("/books/no-such-id", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ borrowed: true }),
    });
    assert.equal(res.status, 404);
  });

  it("GET /books paginates with limit and offset and reports X-Total-Count", async () => {
    const before = ((await (await request("/books")).json()) as unknown[]).length;
    await createBook("Pagination One", "Pager");
    await createBook("Pagination Two", "Pager");
    await createBook("Pagination Three", "Pager");
    const total = before + 3;

    const all = await request("/books?q=Pagination");
    assert.equal(all.status, 200);
    assert.equal(((await all.json()) as unknown[]).length, 3);

    const first = await request("/books?q=Pagination&limit=2&offset=0");
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("x-total-count"), "3");
    assert.deepEqual(
      ((await first.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Pagination One", "Pagination Two"],
    );

    const second = await request("/books?q=Pagination&limit=2&offset=2");
    assert.equal(second.status, 200);
    assert.equal(second.headers.get("x-total-count"), "3");
    assert.deepEqual(
      ((await second.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Pagination Three"],
    );

    // limit alone and offset alone also work.
    const limitOnly = await request("/books?q=Pagination&limit=1");
    assert.deepEqual(
      ((await limitOnly.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Pagination One"],
    );
    const offsetOnly = await request("/books?q=Pagination&offset=1");
    assert.equal(offsetOnly.headers.get("x-total-count"), "3");
    assert.deepEqual(
      ((await offsetOnly.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Pagination Two", "Pagination Three"],
    );

    // Without pagination params the shape is unchanged: no header, all books.
    const unpaginated = await request("/books?q=Pagination");
    assert.equal(unpaginated.headers.get("x-total-count"), null);
    assert.equal(((await unpaginated.json()) as unknown[]).length, 3);
    assert.equal(((await (await request("/books")).json()) as unknown[]).length, total);
  });

  it("GET /books?sort=title|author returns books in ascending order", async () => {
    await createBook("Zebra Tales", "Alice Sorter");
    await createBook("Apple Orchard", "Zoe Sorter");
    await createBook("Mango Memoirs", "Mike Sorter");

    const byTitle = await request("/books?q=Sorter&sort=title");
    assert.equal(byTitle.status, 200);
    assert.deepEqual(
      ((await byTitle.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Apple Orchard", "Mango Memoirs", "Zebra Tales"],
    );

    const byAuthor = await request("/books?q=Sorter&sort=author");
    assert.equal(byAuthor.status, 200);
    assert.deepEqual(
      ((await byAuthor.json()) as Array<{ title: string; author: string }>)
        .map((b) => b.author),
      ["Alice Sorter", "Mike Sorter", "Zoe Sorter"],
    );

    // Sorting composes with q and limit/offset; X-Total-Count is the
    // filtered (pre-pagination) count.
    const page = await request("/books?q=Sorter&sort=title&limit=2&offset=0");
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("x-total-count"), "3");
    assert.deepEqual(
      ((await page.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Apple Orchard", "Mango Memoirs"],
    );

    const last = await request("/books?q=Sorter&sort=author&limit=1&offset=2");
    assert.equal(last.status, 200);
    assert.equal(last.headers.get("x-total-count"), "3");
    assert.deepEqual(
      ((await last.json()) as Array<{ title: string }>).map((b) => b.title),
      ["Apple Orchard"],
    );
  });

  it("GET /books rejects invalid sort values with 400 JSON", async () => {
    for (const qs of ["sort=date", "sort=year", "sort=Title", "sort=", "sort=title%20"]) {
      const res = await request(`/books?${qs}`);
      assert.equal(res.status, 400, `expected 400 for ?${qs}`);
      assert.match(res.headers.get("content-type") ?? "", /application\/json/);
      assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    }
  });

  it("GET /books rejects invalid limit/offset with 400 JSON", async () => {
    for (const qs of ["limit=0", "limit=-1", "limit=abc", "limit=1.5", "limit=", "offset=-1", "offset=abc", "offset=1.5", "offset="]) {
      const res = await request(`/books?${qs}`);
      assert.equal(res.status, 400, `expected 400 for ?${qs}`);
      assert.match(res.headers.get("content-type") ?? "", /application\/json/);
      assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    }
    // Offset past the end is valid and returns an empty page with the total.
    const res = await request("/books?limit=5&offset=999999");
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), []);
    assert.ok(Number(res.headers.get("x-total-count")) >= 0);
  });

  it("POST /books returns 400 on invalid input", async () => {
    const badBodies: unknown[] = [
      { title: "", author: "Someone" },
      { title: "   ", author: "Someone" },
      { title: "Title", author: "" },
      { title: "Title" },
      { author: "Someone" },
      { title: 42, author: "Someone" },
      { title: "Title", author: null },
      {},
    ];
    for (const body of badBodies) {
      const res = await request("/books", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`);
    }

    const malformed = await request("/books", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    assert.equal(malformed.status, 400);
  });

  it("POST /books returns 400 JSON error for malformed JSON and creates nothing", async () => {
    const before = ((await (await request("/books")).json()) as unknown[]).length;
    for (const body of ["{not json", '{"title":', "not json at all", "{'title': 'Dune'}", "[1,"]) {
      const res = await request("/books", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      assert.equal(res.status, 400, `expected 400 for ${body}`);
      assert.match(res.headers.get("content-type") ?? "", /application\/json/);
      assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    }
    const after = ((await (await request("/books")).json()) as unknown[]).length;
    assert.equal(after, before);
  });

  it("POST /books returns 400 for an empty body", async () => {
    const res = await request("/books", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "",
    });
    assert.equal(res.status, 400);
    assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
  });

  it("PATCH /books/:id returns 400 JSON error for malformed JSON and leaves the book unchanged", async () => {
    const created = await createBook("The Dispossessed", "Ursula K. Le Guin");
    for (const body of ["{borrowed: true", '{"borrowed":']) {
      const res = await request(`/books/${created.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body,
      });
      assert.equal(res.status, 400, `expected 400 for ${body}`);
      assert.match(res.headers.get("content-type") ?? "", /application\/json/);
      assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    }
    assert.equal((await (await request(`/books/${created.id}`)).json() as { borrowed: boolean }).borrowed, false);
  });

  it("DELETE /books/:id removes a known book with 204 and no body", async () => {
    const created = await createBook("Delete Me", "Deletion Author");
    const before = ((await (await request("/books")).json()) as unknown[]).length;
    const healthBefore = (await (await request("/health")).json()) as { count: number };

    const res = await request(`/books/${created.id}`, { method: "DELETE" });
    assert.equal(res.status, 204);
    assert.equal(await res.text(), "");

    const fetched = await request(`/books/${created.id}`);
    assert.equal(fetched.status, 404);

    const list = (await (await request("/books")).json()) as Array<{ id: string }>;
    assert.equal(list.length, before - 1);
    assert.ok(!list.some((b) => b.id === created.id));

    // Other endpoints still work after a deletion.
    const health = await request("/health");
    assert.equal(health.status, 200);
    assert.equal(((await health.json()) as { count: number }).count, healthBefore.count - 1);
  });

  it("DELETE /books/:id returns 404 for an unknown id", async () => {
    const res = await request("/books/no-such-id", { method: "DELETE" });
    assert.equal(res.status, 404);
    assert.match(res.headers.get("content-type") ?? "", /application\/json/);
    assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    // Deleting the same unknown id again is still 404, and GET /books still works.
    assert.equal((await request("/books/no-such-id", { method: "DELETE" })).status, 404);
    assert.equal((await request("/books")).status, 200);
  });

  it("unknown routes return 404 JSON errors", async () => {
    for (const [method, path, init] of [
      ["GET", "/nope", undefined],
      ["GET", "/books/abc/extra", undefined],
      ["GET", "/", undefined],
      ["POST", "/nope", { headers: { "content-type": "application/json" }, body: "{}" }],
      ["DELETE", "/books", undefined],
      ["PUT", "/health", undefined],
      ["DELETE", "/books/some-id", undefined],
    ] as const) {
      const res = await request(path, { method, ...(init ?? {}) });
      assert.equal(res.status, 404, `expected 404 for ${method} ${path}`);
      assert.match(res.headers.get("content-type") ?? "", /application\/json/);
      assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    }
  });
  it("POST /books rejects a title over 200 characters with 400 JSON", async () => {
    const before = ((await (await request("/books")).json()) as unknown[]).length;
    const res = await request("/books", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "t".repeat(201), author: "Someone" }),
    });
    assert.equal(res.status, 400);
    assert.match(res.headers.get("content-type") ?? "", /application\/json/);
    assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    assert.equal(((await (await request("/books")).json()) as unknown[]).length, before);
  });

  it("POST /books accepts a title of exactly 200 characters with 201", async () => {
    const book = await createBook("t".repeat(200), "Someone");
    assert.equal(book.title, "t".repeat(200));
    assert.equal(book.author, "Someone");
  });

  it("POST /books rejects an author over 200 characters with 400 JSON", async () => {
    const before = ((await (await request("/books")).json()) as unknown[]).length;
    const res = await request("/books", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Title", author: "a".repeat(201) }),
    });
    assert.equal(res.status, 400);
    assert.match(res.headers.get("content-type") ?? "", /application\/json/);
    assert.equal(typeof (await res.json() as { error?: unknown }).error, "string");
    assert.equal(((await (await request("/books")).json()) as unknown[]).length, before);
  });

  it("POST /books accepts an author of exactly 200 characters with 201", async () => {
    const book = await createBook("Title", "a".repeat(200));
    assert.equal(book.title, "Title");
    assert.equal(book.author, "a".repeat(200));
  });

});
