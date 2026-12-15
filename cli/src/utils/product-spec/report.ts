import type {
  ASTNode,
  ValidationContext,
} from "@player-lang/json-language-service";
import { DiagnosticSeverity } from "vscode-languageserver-types";
import type { ProductSpecLookup } from "./lookup";

/**
 * Turns one lookup into findings on `node`:
 * - Missing on a target whose list is complete: Warning
 * - Not listed by any target: Warning
 * - Otherwise missing only on open lists: Information
 */
export function reportLookup(
  validation: ValidationContext,
  node: ASTNode,
  label: string,
  { supported, missingClosed, missingOpen }: ProductSpecLookup,
): void {
  const supportedText = supported.length ? supported.join(", ") : "none";

  if (missingClosed.length) {
    validation.addViolation({
      node,
      severity: DiagnosticSeverity.Warning,
      message: `[product-spec] ${label} is not handled on ${missingClosed.join(", ")}. Supported on: ${supportedText}.`,
    });
  } else if (!supported.length) {
    validation.addViolation({
      node,
      severity: DiagnosticSeverity.Warning,
      message: `[product-spec] ${label} is not listed by any target.`,
    });
    return;
  }

  if (missingOpen.length && supported.length) {
    validation.addViolation({
      node,
      severity: DiagnosticSeverity.Information,
      message: `[product-spec] ${label} is not listed for ${missingOpen.join(", ")}, whose list is not complete, so it may still be handled there. Supported on: ${supportedText}.`,
    });
  }
}
