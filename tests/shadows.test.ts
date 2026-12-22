import { expect, test } from "bun:test";
import * as THREE from "three";
import { pcssChunk } from "../src/lib/shadows";

test("soft shadows replace three.js's basic lookup, and only that one", () => {
  const before = THREE.ShaderChunk.shadowmap_pars_fragment;
  const after = pcssChunk(before);
  expect(after).not.toBeNull();
  const heads = (s: string) => s.match(/float getShadow\([^)]*\)/g) ?? [];
  expect(heads(after!)).toEqual(heads(before));
  // The filtered (PCF) and VSM lookups stay as three wrote them; the blocker search is in the last.
  const last = after!.lastIndexOf("float getShadow(");
  expect(after!.indexOf("pcssDisc( i, 9.0")).toBeGreaterThan(last);
  expect(after!.split("{").length).toBe(after!.split("}").length);
});
