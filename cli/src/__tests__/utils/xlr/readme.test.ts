import { test, expect } from "vitest";
import { extractReadmeDescription } from "../../../utils/xlr/readme";

const readme = `# @scope/choice

A data-collection element that presents options.
It renders as radio buttons or tiles.

## When to use

- Use it to pick one answer.
- Not for multiple answers, see \`multi-select\`.

## Usage

Some usage text.

## ChoiceItem

A single option in a choice.

### When to use

- Inside a choice only.

## Other

Not part of the description.
`;

test("uses the first paragraph after the top level heading", () => {
  const withoutWhen = readme.replace(
    /## When to use[\s\S]*?## Usage/,
    "## Usage",
  );

  expect(extractReadmeDescription(withoutWhen, "Unknown")).toEqual({
    description:
      "A data-collection element that presents options. It renders as radio buttons or tiles.",
    section: "@scope/choice",
  });
});

test("appends the 'When to use' child section", () => {
  expect(extractReadmeDescription(readme, "Unknown")?.description).toBe(
    [
      "A data-collection element that presents options. It renders as radio buttons or tiles.",
      "",
      "When to use:",
      "- Use it to pick one answer.",
      "- Not for multiple answers, see `multi-select`.",
    ].join("\n"),
  );
});

test("a heading named after the type is used instead of the title", () => {
  expect(extractReadmeDescription(readme, "ChoiceItem")).toEqual({
    description:
      "A single option in a choice.\n\nWhen to use:\n- Inside a choice only.",
    section: "ChoiceItem",
  });
});

test("a section without 'When to use' stops at the next heading", () => {
  expect(extractReadmeDescription(readme, "Other")?.description).toBe(
    "Not part of the description.",
  );
});

test("returns undefined when there is no matching or top level heading", () => {
  expect(extractReadmeDescription("no headings here", "Foo")).toBeUndefined();
  expect(extractReadmeDescription("## Only\n\ntext", "Foo")).toBeUndefined();
});

test("returns undefined when the section has no paragraph", () => {
  expect(
    extractReadmeDescription("# Title\n\n## Next\n\ntext", "Foo"),
  ).toBeUndefined();
});

test("ignores headings and paragraphs inside code fences", () => {
  const md = "# Title\n\n```\n# not a heading\n```\n\nReal intro.\n";

  expect(extractReadmeDescription(md, "Foo")?.description).toBe("Real intro.");
});
