import { defineEval } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description:
    "Verbal left-wing cutback produces validated Goalkeeper JSON via validate_script.",
  async test(t) {
    await t.send(
      "Situace: míč je vlevo na kraji vápna. Útočník zleva nahrává šikmo dovnitř před malé vápno. Brankář stojí uprostřed a udělá dva kroky doleva dopředu. Jeden obránce cloní střed, druhý je víc vpravo. Druhý útočník nabíhá na dorážku od pokutového bodu. Vrať JSON skript pro Goalkeeper.",
    );
    t.succeeded();
    t.calledTool("validate_script");
  },
});
