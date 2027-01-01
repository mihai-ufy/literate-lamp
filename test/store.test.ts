import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BookStore } from "../src/store.ts";

let dir: string;
let file: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "lamp-store-"));
  file = join(dir, "data.json");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("BookStore persistence", () => {
  it("persists on create and a fresh store loads the saved data", () => {
    const first = new BookStore(file);
    assert.deepEqual(first.list(), []);
    const created = first.create("Dune", "Frank Herbert");

    assert.ok(existsSync(file), "create should write data.json");
    const onDisk = JSON.parse(readFileSync(file, "utf8")) as Array<{ id: string }>;
    assert.deepEqual(onDisk.map((b) => b.id), [created.id]);

    const fresh = new BookStore(file);
    assert.deepEqual(fresh.list(), [created]);
    assert.deepEqual(fresh.getById(created.id), created);
  });

  it("persists borrow/return mutations and reloads them", () => {
    const first = new BookStore(file);
    const created = first.create("Kindred", "Octavia E. Butler");
    first.setBorrowed(created.id, true);

    assert.equal(new BookStore(file).getById(created.id)?.borrowed, true);

    first.setBorrowed(created.id, false);
    assert.equal(new BookStore(file).getById(created.id)?.borrowed, false);
  });

  it("starts empty when the file does not exist and writes on first mutation", () => {
    const store = new BookStore(file);
    assert.deepEqual(store.list(), []);
    assert.equal(existsSync(file), false);
    store.create("Foundation", "Isaac Asimov");
    assert.ok(existsSync(file));
    assert.equal(new BookStore(file).list().length, 1);
  });

  it("starts empty (rather than throwing) when the file is corrupt", () => {
    writeFileSync(file, "{not json", "utf8");
    const store = new BookStore(file);
    assert.deepEqual(store.list(), []);
    const created = store.create("Neuromancer", "William Gibson");
    assert.deepEqual(new BookStore(file).list(), [created]);
  });

  it("persists delete and reports unknown ids", () => {
    const first = new BookStore(file);
    const created = first.create("To Delete", "Someone");
    const kept = first.create("To Keep", "Someone");

    assert.equal(first.delete(created.id), true);
    assert.equal(first.getById(created.id), undefined);
    assert.equal(first.delete(created.id), false);
    assert.equal(first.delete("no-such-id"), false);

    const fresh = new BookStore(file);
    assert.deepEqual(fresh.list(), [kept]);
    assert.equal(fresh.getById(created.id), undefined);
  });

  it("stays in-memory when no file path is given", () => {
    const store = new BookStore();
    store.create("Ancillary Justice", "Ann Leckie");
    assert.equal(store.list().length, 1);
    assert.equal(existsSync(file), false);
  });
});
