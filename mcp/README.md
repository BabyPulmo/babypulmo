# MCP servers

Partner systems and AI assistants can use Baby Pulmo's rules, guidance search and health worker
routing through three MCP servers. They are online, and no partner uses them yet.

| Server | Address | Tools |
|---|---|---|
| Rules | `https://babypulmo.com/api/mcp/rules` | `check_child` |
| Guidance | `https://babypulmo.com/api/mcp/guidance` | `search_guidance`, `list_guidance` |
| Routing | `https://babypulmo.com/api/mcp/routing` | `nearest_health_worker` (demo workers) |

To try one in Claude Code:

```bash
claude mcp add --transport http babypulmo-rules https://babypulmo.com/api/mcp/rules
```

Then ask: "Check a 10-month-old with a cough, 53 breaths a minute and no danger signs."

**Limits.** This is a prototype and not a medical device. No clinician has reviewed the rules or the
sample passages. The servers have no login, so they are read-only, limited to 60 requests a minute,
and store nothing. Guidance questions go to an outside AI service, so never include patient details.
Add a login before connecting real health workers or patient data.

The code is in `lib/mcp-public.ts`. The three folders here are earlier versions that run on your own
computer. They also include the classifier, which returns a sample result until a model is trained.
