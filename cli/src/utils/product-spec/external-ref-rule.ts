import type {
  FlowStateASTNode,
  PlayerLanguageService,
  PlayerLanguageServicePlugin,
  ValidationContext,
} from "@player-lang/json-language-service";
import { DiagnosticSeverity } from "vscode-languageserver-types";
import { lookupName } from "./lookup";
import { reportLookup } from "./report";
import type { ProductSpec } from "./types";

/** Checks the `ref` of every EXTERNAL navigation state against each target of the spec */
export class ExternalRefRule implements PlayerLanguageServicePlugin {
  name = "product-spec/external-ref";

  private readonly spec: ProductSpec;

  constructor(spec: ProductSpec) {
    this.spec = spec;
  }

  apply(service: PlayerLanguageService): void {
    service.hooks.validate.tap(this.name, async (_ctx, validation) => {
      validation.useASTVisitor({
        FlowStateNode: (state) => this.checkState(state, validation),
      });
    });
  }

  private checkState(
    state: FlowStateASTNode,
    validation: ValidationContext,
  ): void {
    const property = (key: string) =>
      state.properties.find((p) => p.keyNode.value === key)?.valueNode;

    const stateType = property("state_type");
    if (stateType?.type !== "string" || stateType.value !== "EXTERNAL") {
      return;
    }

    const refNode = property("ref");
    if (!refNode) {
      return;
    }

    if (refNode.type !== "string") {
      validation.addViolation({
        node: refNode,
        severity: DiagnosticSeverity.Information,
        message:
          "[product-spec] EXTERNAL ref is not a plain string, so it can't be checked against the targets.",
      });
      return;
    }

    reportLookup(
      validation,
      refNode,
      `EXTERNAL ref '${refNode.value}'`,
      lookupName(this.spec, "externalStates", refNode.value),
    );
  }
}
