import type { PlayerLanguageService } from "@player-lang/json-language-service";
import { ExternalRefRule } from "../utils/product-spec/external-ref-rule";
import { PubSubChannelRule } from "../utils/product-spec/pubsub-channel-rule";
import type { ProductSpec } from "../utils/product-spec/types";
import type { PlayerCLIPlugin } from "./index";

export type {
  ProductSpec,
  ProductSpecTarget,
} from "../utils/product-spec/types";
export {
  lookupName,
  type ProductSpecKind,
  type ProductSpecLookup,
} from "../utils/product-spec/lookup";
export { ExternalRefRule } from "../utils/product-spec/external-ref-rule";
export { PubSubChannelRule } from "../utils/product-spec/pubsub-channel-rule";

/** Options for the {@link ProductSpecPlugin} */
export interface ProductSpecPluginOptions {
  /** The product's spec, usually imported from its spec package */
  spec: ProductSpec;
}

/**
 * Checks content against a product spec: what each host (target) of the product supports.
 * Runs during `json validate`, and so during `dsl compile`.
 * Checks EXTERNAL state refs and pub/sub channels.
 */
export class ProductSpecPlugin implements PlayerCLIPlugin {
  private readonly spec: ProductSpec;

  constructor(options: ProductSpecPluginOptions) {
    this.spec = options.spec;
  }

  async onCreateLanguageService(lsp: PlayerLanguageService): Promise<void> {
    lsp.addLSPPlugin(new ExternalRefRule(this.spec));
    lsp.addLSPPlugin(new PubSubChannelRule(this.spec));
  }
}
