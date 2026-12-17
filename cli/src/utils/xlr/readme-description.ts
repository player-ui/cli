import fs from "fs";
import path from "path";
import type { NamedType } from "@xlr-lib/xlr";
import { extractReadmeDescription } from "./readme";

// The search starts in the declaring file's own directory, then goes up this many parents.
// Just a safety cap to make sure we don't go through every folder on a system for no reason.
const MAX_PARENT_LEVELS = 3;

/**
 * Replaces type descriptions with README text.
 *
 * A type's README is the README.md next to the nearest package.json above the file that declares it.
 * In that README, the description comes from the section whose heading matches the type's name.
 * If no heading matches, it comes from the section under the top-level `#` heading.
 */
export class ReadmeDescriptions {
  /** The type match to its README section, keyed by README path and heading */
  private claimed = new Map<string, string>();

  /** Find the directory of the package that declares the type */
  private findPackageDir(declaringFile: string, name: string): string {
    let dir = path.dirname(declaringFile);

    for (let level = 0; level <= MAX_PARENT_LEVELS; level++) {
      if (fs.existsSync(path.join(dir, "package.json"))) {
        return dir;
      }

      dir = path.dirname(dir);
    }

    throw new Error(
      `No package.json within ${MAX_PARENT_LEVELS} levels above ${declaringFile} for ${name}`,
    );
  }

  /**
   * Replace a type's description with text from its package README.
   *
   * @param declaringFile - The file that declares the type
   * @param xlr - The converted type
   * @returns The type with its new description, or unchanged if it is declared under node_modules
   * @throws If there is no README or no description, or another type already uses the same section
   */
  apply<T extends NamedType>(declaringFile: string, xlr: T): T {
    // A README under node_modules describes a dependency, not this repo's type.
    if (declaringFile.split(path.sep).includes("node_modules")) {
      return xlr;
    }

    const name = xlr.name ?? "unknown";
    const readmePath = path.join(
      this.findPackageDir(declaringFile, name),
      "README.md",
    );

    if (!fs.existsSync(readmePath)) {
      throw new Error(`README not found for ${name}: ${readmePath}`);
    }

    const markdown = fs.readFileSync(readmePath, "utf-8");
    const found = extractReadmeDescription(markdown, name);

    if (!found) {
      throw new Error(`No description for ${name} in ${readmePath}`);
    }

    const section = `${readmePath}#${found.section}`;
    const owner = this.claimed.get(section);

    if (owner && owner !== name) {
      throw new Error(
        `${owner} and ${name} both use the "${found.section}" section of ${readmePath}. Add a heading named ${name}`,
      );
    }

    this.claimed.set(section, name);

    return { ...xlr, description: found.description };
  }
}
