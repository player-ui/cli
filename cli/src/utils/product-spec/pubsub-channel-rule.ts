import type {
  PlayerLanguageService,
  PlayerLanguageServicePlugin,
  StringASTNode,
  ValidationContext,
} from "@player-lang/json-language-service";
import { DiagnosticSeverity } from "vscode-languageserver-types";
import { lookupName } from "./lookup";
import { reportLookup } from "./report";
import type { ProductSpec } from "./types";

/** Escapes a string for use inside a RegExp */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Checks the channel of every publish call (`publish('channel', ...)`, `publishEvent(...)`)
 * in any string of the content against each target of the spec.
 * A channel that isn't a quoted string is reported as Information, since it can't be checked.
 */
export class PubSubChannelRule implements PlayerLanguageServicePlugin {
  name = "product-spec/pubsub-channel";

  private readonly spec: ProductSpec;

  private readonly call: RegExp | undefined;

  constructor(spec: ProductSpec) {
    this.spec = spec;
    const names = spec.publishFunctions ?? [];
    this.call = names.length
      ? new RegExp(
          `\\b(${names.map(escapeRegExp).join("|")})\\(\\s*(?:(['"])(.*?)\\2|([^\\s,)][^,)]*))`,
          "g",
        )
      : undefined;
  }

  apply(service: PlayerLanguageService): void {
    service.hooks.validate.tap(this.name, async (_ctx, validation) => {
      validation.useASTVisitor({
        StringNode: (node) => this.checkString(node, validation),
      });
    });
  }

  private checkString(node: StringASTNode, validation: ValidationContext) {
    const isKey =
      node.parent?.type === "property" && node.parent.keyNode === node;
    if (!this.call || isKey) {
      return;
    }

    for (const match of node.value.matchAll(this.call)) {
      const [, fn, , channel, other] = match;

      if (channel === undefined) {
        validation.addViolation({
          node,
          severity: DiagnosticSeverity.Information,
          message: `[product-spec] ${fn}(${other.trim()}, ...): the channel is not a quoted string, so it can't be checked against the targets.`,
        });
        continue;
      }

      reportLookup(
        validation,
        node,
        `pub/sub channel '${channel}'`,
        lookupName(this.spec, "channels", channel),
      );
    }
  }
}
