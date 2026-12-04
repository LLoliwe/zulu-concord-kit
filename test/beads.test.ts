/**
 * Tests for apps/shared/beads.ts (Isigqoko strand grammar).
 * 15 canonical noun classes -> 15 distinct, deterministic strands.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  strandFor,
  strandRow,
  beadAt,
  beadHex,
  strandLabel,
  CANONICAL_CLASSES,
  BEAD_HEX,
} from "../apps/shared/beads.ts";

test("there are 15 canonical noun classes", () => {
  assert.equal(CANONICAL_CLASSES.length, 15);
});

test("the 15 canonical classes get 15 unique strands (no orientation/pair/rhythm collision)", () => {
  const strands = CANONICAL_CLASSES.map((id) => strandFor(id));
  const keys = new Set(
    strands.map((s) => `${s.orientation}|${s.a}|${s.b}|${s.rhythm}`)
  );
  assert.equal(keys.size, 15, "every canonical class must own a distinct strand");
});

test("strandFor is deterministic: same class, same strand, every time", () => {
  for (const id of CANONICAL_CLASSES) {
    const one = strandFor(id);
    const two = strandFor(id);
    assert.deepEqual(one, two);
  }
  for (let i = 0; i < 25; i++) {
    assert.deepEqual(strandFor("9"), strandFor("9"));
  }
});

test("strandFor returns a strand carrying its class id", () => {
  const s = strandFor("7");
  assert.equal(s.classId, "7");
});

test("non-canonical ids still map deterministically (person concords, unknowns)", () => {
  for (const id of ["1sg", "2sg", "1pl", "2pl", "nonsense"]) {
    assert.deepEqual(strandFor(id), strandFor(id));
    const s = strandFor(id);
    assert.ok(s.orientation === "up" || s.orientation === "down");
    assert.ok(s.rhythm in { ab: 1, aab: 1, abb: 1, aabb: 1 });
  }
  // a non-canonical id must never collide with a canonical strand
  const canon = new Set(CANONICAL_CLASSES.map((id) => {
    const s = strandFor(id);
    return `${s.orientation}|${s.a}|${s.b}|${s.rhythm}`;
  }));
  for (const id of ["1sg", "2sg", "1pl", "2pl"]) {
    const s = strandFor(id);
    const key = `${s.orientation}|${s.a}|${s.b}|${s.rhythm}`;
    assert.ok(!canon.has(key), `${id} must not reuse a canonical strand`);
  }
});

test("every strand colour is a flat palette colour with a hex value", () => {
  for (const id of CANONICAL_CLASSES) {
    const s = strandFor(id);
    for (const c of [s.a, s.b]) {
      assert.match(BEAD_HEX[c], /^#[0-9A-F]{6}$/i);
      assert.notEqual(c, undefined);
    }
    assert.notEqual(s.a, s.b, "a strand's pair must be two different colours");
  }
});

test("beadAt honours the rhythm: ab alternates, aabb repeats the pair per period", () => {
  const ab = { classId: "t", orientation: "up", a: "royal", b: "white", rhythm: "ab" } as const;
  assert.equal(beadAt(ab, 0), "royal");
  assert.equal(beadAt(ab, 1), "white");
  assert.equal(beadAt(ab, 2), "royal");

  const aabb = { classId: "t", orientation: "up", a: "green", b: "yellow", rhythm: "aabb" } as const;
  assert.equal(beadAt(aabb, 0), "green");
  assert.equal(beadAt(aabb, 1), "green");
  assert.equal(beadAt(aabb, 2), "yellow");
  assert.equal(beadAt(aabb, 3), "yellow");
  assert.equal(beadAt(aabb, 4), "green");
});

test("strandRow returns count beads with hex fills, and flip inverts orientation", () => {
  const s = strandFor("11");
  const row = strandRow(s, 7);
  assert.equal(row.length, 7);
  for (const b of row) assert.match(b.fill, /^#[0-9A-F]{6}$/i);
  const flipped = strandRow(s, 7, true);
  assert.equal(flipped[0].flip, !row[0].flip);
});

test("beadHex and strandLabel work for every colour and strand", () => {
  for (const c of ["royal", "signal", "green", "yellow", "ink", "white", "pink"]) {
    assert.match(beadHex(c), /^#/);
  }
  assert.match(strandLabel(strandFor("2")), /class 2/);
});
