import type { ProductSpec } from "./types";

/** The kinds of names the spec lists per target */
export type ProductSpecKind = "externalStates" | "channels";

/** Result of looking up one name in every target */
export interface ProductSpecLookup {
  /** Targets that handle the name */
  supported: Array<string>;

  /** Targets that don't list the name and whose list is complete */
  missingClosed: Array<string>;

  /** Targets that don't list the name but may handle it anyway */
  missingOpen: Array<string>;
}

/** Names that handle `channel` on a target: the channel itself and each dotted prefix (`a`, `a.b` for `a.b.c`) */
function channelMatches(channel: string): Array<string> {
  const parts = channel.split(".");
  return parts.map((_, i) => parts.slice(0, i + 1).join("."));
}

/** Looks up a name of the given kind in every target of the spec */
export function lookupName(
  spec: ProductSpec,
  kind: ProductSpecKind,
  name: string,
): ProductSpecLookup {
  const result: ProductSpecLookup = {
    supported: [],
    missingClosed: [],
    missingOpen: [],
  };
  const candidates = kind === "channels" ? channelMatches(name) : [name];

  Object.entries(spec.targets).forEach(([id, target]) => {
    const list = target[kind] ?? {};
    if (candidates.some((c) => Object.prototype.hasOwnProperty.call(list, c))) {
      result.supported.push(id);
    } else if (target.closed?.includes(kind)) {
      result.missingClosed.push(id);
    } else {
      result.missingOpen.push(id);
    }
  });

  return result;
}
