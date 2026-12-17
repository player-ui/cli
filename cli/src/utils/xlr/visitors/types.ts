import type { TsConverter } from "@xlr-lib/xlr-converters";
import type ts from "typescript";
import type { ReadmeDescriptions } from "../readme-description";

export interface VisitorProps {
  /** The source file to process */
  sourceFile: ts.SourceFile;

  /** An instance of a typescript type checker */
  checker: ts.TypeChecker;

  /**  An instance of a XLR converter */
  converter: TsConverter;

  /** Where to write converted XLRs to */
  outputDirectory: string;

  /** When set, descriptions come from READMEs instead of JSDoc */
  readme?: ReadmeDescriptions;
}
