# Jira-first demo and live verification

The working package is a Forge Custom UI project page. The primary demo requires a Jira Cloud test project, Forge installation, Rovo access and a user allowed to see the test requests. Registration, deployment, installation, permissions and data creation belong to central setup. No live proof has been collected.

## Hand-off to central setup

1. Use Node 22.14+ or 24 and run `npm ci`, `npm run build`, `npm run check:forge`. The manifest serves relative assets from dist. The development server is not part of the deployment. Central setup registered the app. Preserve the existing app ID. Central setup handles authenticated Forge lint, development deployment and Jira installation or an upgrade with scope consent.
2. In an isolated Jira project prepare tagged requests. Run `node tools-demo.mjs` to print 30 issue field sets locally. Supply the project and a valid issue type in the central seeding workflow. Do not paste the array directly into a bulk-create endpoint. Preserve order and use standard English priority names. For a quick check, the first four entries cover audio, CarPlay, navigation and DAB. Link the CarPlay request to a separate Bug and assign a test owner to that Bug. Keep the Bug outside the last-drive label.
3. Check that the presenter can browse the project, see linked issues and add a comment to the chosen destination. Check a second account with restricted visibility. A site administrator may need to enable Rovo or approve app access. Record the real issue keys. Synthetic IVI keys in local screenshots do not necessarily match the tenant.
4. Validate [Rovo Chat launch](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/), [agent discovery](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) and [MCP tool discovery](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/). The installed Forge CLI 16.2.0 uses manifest 13.11.0. Its bundled validator accepts the current manifest and rejects app.rovo as an additional property. Recheck the metadata requirement before deployment and again before January 5, 2027.

## First minute in product

- **0–10 seconds.** Jira → target project/space → Last Drive (look under More if hidden) → Load Jira. Show the Jira draft badge, project number and departure window. The default sample is an onboarding path.
- **10–20 seconds.** Open the CarPlay request. Show the linked Bug and owner under Teamwork Graph. Cancel the editor. Jira search supplies issue link IDs. [Teamwork Graph direct object queries](https://developer.atlassian.com/platform/teamwork-graph/direct-object-querying/) retrieve the visible request and up to five linked items using [requestTeamworkGraph](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/) as the viewer. Graph failures hide context while preserving the scheduler. No registered Cypher query or external endpoint is needed.
- **20–35 seconds.** Remove VX-01. Show which requests move or lose eligibility. Select Ask Rovo and send its prefilled prompt. The [agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) calls a read-only Forge action on the user's behalf. If launch fails, open Rovo Chat → Agents → Last Drive Coordinator. Replace 10001 below with the displayed numeric project ID.
- **35–50 seconds.** Restore for 20 min. Compare the result with the Rovo answer and the priority-first view. The 20-minute CarPlay request fits. A navigation test needing 15 minutes from 09:15 cannot fit by 09:20.
- **50–60 seconds.** Review plan → choose an issue and date → inspect the full proposal. Cancel to demonstrate the guard. Only an authorized sandbox presenter should confirm the single comment. Verify exactly one comment in Jira and unchanged issue assignments.

### Live Rovo prompt

> Use simulate-withdrawal for projectId 10001 and vehicleId VX-01. Then call explain-test for the same project and vehicle with window 20. Which tests lose eligibility, which are displaced, and what can we recover? Give exact issue keys, times and the cost of any deferral. Do not post anything.

### MCP and control cases

- From an enabled Atlassian MCP client or Rovo Studio, discover Last Drive → Simulate prototype withdrawal. Run `{"projectId":"10001","vehicleId":"VX-01"}`. Compare results with the unedited imported fleet. Check the issue histories for no writes.
- Explicit synthetic control: `{"projectId":"sample","vehicleId":"VX-01"}`. Expect 20 scheduled, two lost eligibility, one moved and one displaced. For explain-test use window withdrawn and issueKey IVI-107 to inspect a tested deferral.
- Both actions reload only visible tagged Jira requests and use five reference vehicles. They exclude browser draft changes. At most 10 explanations and 30 changes are returned with total counts. A tradeoff search tests up to eight individual blockers in lower-urgency-first order, reports the first working deferral and shows up to five secondary changes. This is advisory, never a booking.
- Confirm an unreadable project returns an error or no visible requests without synthetic substitution. Denied Graph access must show unavailable context without exposing cached names. Confirm a forbidden comment leaves the draft intact.
- Capture live evidence of the actual agent tool call, answer, Graph results, MCP invocation and consented comment. Local mocks exercise the contract only. No local AI response is presented as a live Rovo result.

See [Marketplace preparation](MARKETPLACE.md) for the separate listing and review-ticket requirements.
