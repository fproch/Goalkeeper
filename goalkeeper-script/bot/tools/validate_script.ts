import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { validateScriptInput } from "../lib/validateScript.js";

export default defineTool({
  description:
    "Validate a Goalkeeper training JSON script (ball/gk/def*/att* keyframes). Call this before sending the final script to the user. Returns ok, pretty JSON, or structured errors.",
  effect: "read",
  execution: "server",
  inputSchema: z.object({
    scriptJson: z
      .string()
      .describe(
        "Full JSON script text (optional ```json fence allowed). Must include objects.ball and objects.gk.",
      ),
  }),
  async execute({ scriptJson }) {
    const result = validateScriptInput(scriptJson);
    if (!result.ok) {
      return {
        ok: false as const,
        error: result.error,
        details: result.details,
      };
    }
    return {
      ok: true as const,
      prettyJson: result.prettyJson,
      name: result.script.name ?? null,
      duration: result.script.duration,
      objectKeys: Object.keys(result.script.objects),
      warnings: result.warnings,
    };
  },
});
