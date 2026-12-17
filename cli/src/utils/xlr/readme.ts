// This reads only what the manifest needs (headings, code fences, the first paragraph),
// which avoids adding a markdown library to the CLI.
const WHEN_TO_USE_HEADING = "when to use";
const FENCE = /^\s*(```|~~~)/;

interface Heading {
  /** Zero-based line number in the README */
  line: number;

  /** Heading depth, 1 for `#` */
  level: number;

  /** Heading text without the leading hashes */
  text: string;
}

/**
 * Lowercase and strip punctuation so a heading like ``## `TopicItemAsset` ``
 * compares equal to the type name `TopicItemAsset`.
 */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

/** Find every heading, skipping fenced code blocks where `# text` is a code comment, not a heading */
function findHeadings(lines: string[]): Heading[] {
  const headings: Heading[] = [];
  let inFence = false;

  lines.forEach((text, line) => {
    if (FENCE.test(text)) {
      inFence = !inFence;
      return;
    }

    const match = !inFence && /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(text);
    if (match) {
      headings.push({ line, level: match[1].length, text: match[2] });
    }
  });

  return headings;
}

/** The first paragraph in a range of lines, with soft line breaks joined */
function firstParagraph(lines: string[]): string | undefined {
  const paragraph: string[] = [];
  let inFence = false;

  for (const text of lines) {
    if (FENCE.test(text)) {
      inFence = !inFence;
    }

    const skip = inFence || FENCE.test(text) || text.trim() === "";

    if (!skip) {
      paragraph.push(text.trim());
    } else if (paragraph.length) {
      break;
    }
  }

  return paragraph.length ? paragraph.join(" ") : undefined;
}

/**
 * Pull a manifest description out of a README.
 *
 * The section is the one whose heading matches the type name. If none matches, it is the top-level `#` heading.
 * The description is the first paragraph of the section, followed by the body of
 * a child heading called "When to use" if there is one.
 *
 * @param markdown - The README contents
 * @param typeName - The type to find a heading for, e.g. `TopicItemAsset`
 * @returns The description and the heading it came from, or undefined if there is no section or paragraph
 */
export function extractReadmeDescription(
  markdown: string,
  typeName: string,
): { description: string; section: string } | undefined {
  const lines = markdown.split(/\r?\n/);
  const headings = findHeadings(lines);

  const section =
    headings.find((h) => slugify(h.text) === slugify(typeName)) ??
    headings.find((h) => h.level === 1);

  if (!section) {
    return undefined;
  }

  const afterSection = headings.slice(headings.indexOf(section) + 1);

  // The section ends at the next heading of the same or a higher level.
  const sectionEnd =
    afterSection.find((h) => h.level <= section.level)?.line ?? lines.length;
  const children = afterSection.filter((h) => h.line < sectionEnd);

  // Only text before the first child heading is the intro, so a child's text never becomes the description.
  const intro = firstParagraph(
    lines.slice(section.line + 1, children[0]?.line ?? sectionEnd),
  );

  if (!intro) {
    return undefined;
  }

  const whenToUse = children.find(
    (h) =>
      h.level === section.level + 1 &&
      h.text.toLowerCase() === WHEN_TO_USE_HEADING,
  );

  let body = "";
  if (whenToUse) {
    const whenEnd =
      children.find(
        (h) => h.line > whenToUse.line && h.level <= whenToUse.level,
      )?.line ?? sectionEnd;

    body = lines
      .slice(whenToUse.line + 1, whenEnd)
      .join("\n")
      .trim();
  }

  return {
    description: body ? `${intro}\n\nWhen to use:\n${body}` : intro,
    section: section.text,
  };
}
