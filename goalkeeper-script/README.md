# goalkeeper-script

Agent SDK bot that turns a **video** or **verbal description** into a JSON script for the [Goalkeeper](https://goalkeeper.apps.grok.bot) angles trainer.

## Local

```bash
cd goalkeeper-script
npm install
npx --yes "@grok/agent-sdk@0.7.5" validate --dir .
npx --yes "@grok/agent-sdk@0.7.5" tool call validate_script --dir . --input '{"scriptJson":"{\"name\":\"Test\",\"duration\":5,\"objects\":{\"ball\":[{\"t\":0,\"x\":34,\"y\":20}],\"gk\":[{\"t\":0,\"x\":34,\"y\":2.5}]}}"}'
npx --yes "@grok/agent-sdk@0.7.5" dev
```

Playground accepts chat + attachments (video). Paste the JSON reply into Goalkeeper → Load paste.

## Deploy

Push this folder with the Goalkeeper repo, then deploy the agent with Agent SDK (`deploy` / Cursor hosted agents) when ready.
