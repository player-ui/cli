/** What one host (target) supports */
export interface ProductSpecTarget {
  /** Platform the target runs on, e.g. `web`, `ios`, `android` */
  platform: string;

  /** EXTERNAL state refs the target handles, keyed by ref */
  externalStates?: Record<string, Record<string, unknown>>;

  /**
   * Pub/sub channels the target subscribes to, keyed by channel.
   * A subscriber to `a.b` also receives `a.b.c`.
   */
  channels?: Record<string, Record<string, unknown>>;

  /**
   * Kinds whose list is complete for this target: `externalStates`, `channels`.
   * A name missing from a closed kind is a real gap; a name missing from an open kind may still be handled.
   */
  closed?: Array<string>;
}

/** What each host of a product supports, as published by the product's spec package */
export interface ProductSpec {
  /** Version of this format */
  specVersion: 1;

  /** Product the spec describes */
  product: string;

  /** Expression names that publish to a pub/sub channel; the first argument is the channel */
  publishFunctions?: Array<string>;

  /** Targets keyed by id, e.g. `tto-web`, `ttu-ios` */
  targets: Record<string, ProductSpecTarget>;
}
