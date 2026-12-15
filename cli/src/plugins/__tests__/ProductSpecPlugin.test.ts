import { PlayerLanguageService } from "@player-lang/json-language-service";
import { TextDocument } from "vscode-languageserver-textdocument";
import { DiagnosticSeverity } from "vscode-languageserver-types";
import { describe, expect, test } from "vitest";
import {
  ProductSpecPlugin,
  lookupName,
  type ProductSpec,
} from "../ProductSpecPlugin";

const spec: ProductSpec = {
  specVersion: 1,
  product: "test",
  publishFunctions: ["publish", "publishEvent"],
  targets: {
    web: {
      platform: "web",
      externalStates: { loadWidget: {}, preloadWidget: {} },
      channels: { openURL: {}, forceDoNext: {} },
      closed: [],
    },
    ios: {
      platform: "ios",
      externalStates: { loadWidget: {} },
      channels: { openURL: {}, OPEN_WIDGET: {}, forceDoNext: {} },
      closed: ["externalStates"],
    },
    android: {
      platform: "android",
      externalStates: { loadWidget: {}, "pmec/forge": {} },
      channels: { OPEN_WIDGET: {}, forceDoNext: {} },
      closed: ["externalStates"],
    },
  },
};

/** A flow with the given navigation states, in order, ending in END */
function flow(
  states: Array<Record<string, unknown>>,
  flowProps: Record<string, unknown> = {},
): string {
  const named: Record<string, unknown> = {};
  states.forEach((state, i) => {
    named[`STATE_${i}`] = {
      ...state,
      transitions: { "*": i + 1 < states.length ? `STATE_${i + 1}` : "END" },
    };
  });

  return JSON.stringify(
    {
      id: "test-flow",
      views: [],
      navigation: {
        BEGIN: "FLOW",
        FLOW: {
          startState: states.length ? "STATE_0" : "END",
          ...flowProps,
          ...named,
          END: { state_type: "END", outcome: "done" },
        },
      },
    },
    null,
    2,
  );
}

const external = (ref: unknown) => ({ state_type: "EXTERNAL", ref });
const action = (exp: string) => ({ state_type: "ACTION", exp });

/** Runs the language service with the plugin and returns only product-spec findings */
async function validate(content: string) {
  const lsp = new PlayerLanguageService();
  await new ProductSpecPlugin({ spec }).onCreateLanguageService(lsp);
  const diagnostics =
    (await lsp.validateTextDocument(
      TextDocument.create("file:///test.json", "json", 1, content),
    )) ?? [];

  return diagnostics
    .filter((d) => d.message.startsWith("[product-spec]"))
    .map((d) => ({ severity: d.severity, message: d.message, range: d.range }));
}

const severities = (findings: Array<{ severity?: DiagnosticSeverity }>) =>
  findings.map((f) => f.severity);

describe("EXTERNAL refs", () => {
  test("a ref every target handles has no findings", async () => {
    expect(await validate(flow([external("loadWidget")]))).toEqual([]);
  });

  test("a ref missing on complete lists is a Warning naming the targets", async () => {
    const [finding, ...rest] = await validate(
      flow([external("preloadWidget")]),
    );

    expect(rest).toEqual([]);
    expect(finding.severity).toBe(DiagnosticSeverity.Warning);
    expect(finding.message).toBe(
      "[product-spec] EXTERNAL ref 'preloadWidget' is not handled on ios, android. Supported on: web.",
    );
  });

  test("a ref also missing on an open list adds Information", async () => {
    const findings = await validate(flow([external("pmec/forge")]));

    expect(severities(findings)).toEqual([
      DiagnosticSeverity.Warning,
      DiagnosticSeverity.Information,
    ]);
    expect(findings[1].message).toContain("not listed for web");
  });

  test("the finding points at the ref", async () => {
    const content = flow([external("loadWidget"), external("preloadWidget")]);
    const [finding] = await validate(content);

    expect(content.split("\n")[finding.range.start.line]).toContain(
      '"ref": "preloadWidget"',
    );
  });

  test("a ref that isn't a plain string is Information", async () => {
    const findings = await validate(flow([external({ name: "loadWidget" })]));
    expect(severities(findings)).toEqual([DiagnosticSeverity.Information]);
  });
});

describe("pub/sub channels", () => {
  test("a channel every target subscribes to has no findings", async () => {
    expect(
      await validate(flow([action("publishEvent('forceDoNext', 'Next')")])),
    ).toEqual([]);
  });

  test("a channel some open lists lack is Information", async () => {
    const [finding, ...rest] = await validate(
      flow([action("publish('openURL', 'https://example.com')")]),
    );

    expect(rest).toEqual([]);
    expect(finding.severity).toBe(DiagnosticSeverity.Information);
    expect(finding.message).toBe(
      "[product-spec] pub/sub channel 'openURL' is not listed for android, whose list is not complete, so it may still be handled there. Supported on: web, ios.",
    );
  });

  test("a channel no target lists is a Warning", async () => {
    const [finding] = await validate(flow([action("publish('OPEN_WIDGT')")]));

    expect(finding.severity).toBe(DiagnosticSeverity.Warning);
    expect(finding.message).toBe(
      "[product-spec] pub/sub channel 'OPEN_WIDGT' is not listed by any target.",
    );
  });

  test("a subscriber to a prefix handles the dotted channel", async () => {
    expect(
      await validate(flow([action("publish('OPEN_WIDGET.consent', {})")])),
    ).toEqual([
      expect.objectContaining({ severity: DiagnosticSeverity.Information }),
    ]);
  });

  test("publish calls in flow onStart and @[ ]@ templates are found", async () => {
    const findings = await validate(
      flow([], {
        onStart: ["publish('OPEN_WIDGT')", '@[ publishEvent("nope") ]@'],
      }),
    );

    expect(findings.map((f) => f.message)).toEqual([
      "[product-spec] pub/sub channel 'OPEN_WIDGT' is not listed by any target.",
      "[product-spec] pub/sub channel 'nope' is not listed by any target.",
    ]);
  });

  test("a channel that isn't a quoted string is Information", async () => {
    const findings = await validate(
      flow([action("publish({{local.channel}}, 'x')")]),
    );

    expect(severities(findings)).toEqual([DiagnosticSeverity.Information]);
    expect(findings[0].message).toContain("not a quoted string");
  });

  test("other expressions are ignored", async () => {
    expect(
      await validate(flow([action("{{local.publishCount}} = 1")])),
    ).toEqual([]);
  });
});

describe("lookupName", () => {
  test("matches EXTERNAL refs exactly", () => {
    expect(lookupName(spec, "externalStates", "loadwidget")).toEqual({
      supported: [],
      missingClosed: ["ios", "android"],
      missingOpen: ["web"],
    });
  });

  test("matches a channel by its dotted prefixes", () => {
    expect(lookupName(spec, "channels", "OPEN_WIDGET.x.y").supported).toEqual([
      "ios",
      "android",
    ]);
  });
});
