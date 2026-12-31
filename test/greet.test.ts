import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { greet } from "../src/index.ts";

describe("greet", () => {
  it('returns "Hello, world!" for "world"', () => {
    assert.equal(greet("world"), "Hello, world!");
  });

  it('returns "Hello, Ada!" for "Ada"', () => {
    assert.equal(greet("Ada"), "Hello, Ada!");
  });
});
