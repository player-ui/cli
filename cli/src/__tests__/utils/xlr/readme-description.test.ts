import { test, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import type { NamedType } from "@xlr-lib/xlr";
import { ReadmeDescriptions } from "../../../utils/xlr/readme-description";

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "xlr-readme-"));
  fs.writeFileSync(path.join(dir, "package.json"), "{}");
  fs.writeFileSync(
    path.join(dir, "README.md"),
    "# Pkg\n\nPackage text.\n\n## Other\n\nText for Other.\n",
  );
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

/** A converted type that already has a description, so the tests can see it replaced */
const type = (name: string) =>
  ({ type: "object", name, description: "old" }) as NamedType;

test("finds the README from a file nested below the package", () => {
  const file = path.join(dir, "dist", "types", "types.d.ts");

  expect(new ReadmeDescriptions().apply(file, type("Foo")).description).toBe(
    "Package text.",
  );
});

test("uses the heading named after the type when there is one", () => {
  const file = path.join(dir, "src", "types.ts");

  expect(new ReadmeDescriptions().apply(file, type("Other")).description).toBe(
    "Text for Other.",
  );
});

test("two types that resolve to the same section throw", () => {
  const file = path.join(dir, "src", "types.ts");
  const readme = new ReadmeDescriptions();

  readme.apply(file, type("Foo"));

  expect(() => readme.apply(file, type("Bar"))).toThrow(/both use/);
});

test("the same type seen twice is fine", () => {
  const file = path.join(dir, "src", "types.ts");
  const readme = new ReadmeDescriptions();

  readme.apply(file, type("Foo"));

  expect(() => readme.apply(file, type("Foo"))).not.toThrow();
});

test("a package without a README throws", () => {
  fs.rmSync(path.join(dir, "README.md"));

  expect(() =>
    new ReadmeDescriptions().apply(path.join(dir, "src", "t.ts"), type("Foo")),
  ).toThrow(/README not found/);
});

test("a README with no intro paragraph throws", () => {
  fs.writeFileSync(path.join(dir, "README.md"), "# Pkg\n\n## Next\n\ntext\n");

  expect(() =>
    new ReadmeDescriptions().apply(path.join(dir, "src", "t.ts"), type("Foo")),
  ).toThrow(/No description/);
});

test("stops looking after three levels above the file", () => {
  const three = path.join(dir, "a", "b", "c", "t.ts");
  const four = path.join(dir, "a", "b", "c", "d", "t.ts");

  expect(() =>
    new ReadmeDescriptions().apply(three, type("Foo")),
  ).not.toThrow();
  expect(() => new ReadmeDescriptions().apply(four, type("Foo"))).toThrow(
    /No package.json within 3 levels/,
  );
});

test("a type declared under node_modules is left alone", () => {
  const file = path.join(dir, "node_modules", "dep", "types.d.ts");

  const foo = type("Foo");

  expect(new ReadmeDescriptions().apply(file, foo)).toBe(foo);
});
