# Last Drive

**Codegeist 2026 · Apps for Specialized Industries · Automotive**

At 09:00, the only EU prototype running software 4.2 on H3 leaves in 45 minutes. Which infotainment defects can the team still reproduce? Last Drive compares two schedules, shows who loses a test window and prepares a proposal for a Jira project.

## Primary demo in Jira

Follow the [Jira installation hand-off, agent prompts and live checks](JIRA-DEMO.md). The primary flow uses hosted Forge Custom UI, Jira requests, Teamwork Graph and Rovo. Central setup owns registration and deployment. See the [unpublished Marketplace draft](MARKETPLACE.md).

### Empty Jira projects

Choose **Explore sample data** for a complete 30-request demo with no writes. In a private test project, **Create a practice shift in this project** runs read-only checks, then previews four Tasks, one Bug and a Relates link. Only the separate confirmation writes. See [judge instructions and submission draft](SUBMISSION.md) for access requirements, duplicate limits and recovery. An expandable manual guide supplies copy-ready fields if automatic setup is unavailable.

## Run locally

Use Node 22.14 or newer in the Node 22 line and npm. In PowerShell:

```powershell
Set-Location 'F:\github\hackathons\jira-hack\last-drive'
npm.cmd ci
npm.cmd run dev
```

Open [Last Drive](http://127.0.0.1:5175/). No token, Jira tenant or network service is required after installation. The server binds to loopback and fails if 5175 is occupied. The scenario clock stays fixed at 09:00. Sample edits persist in browser storage when available. Reset restores the initial scenario after confirmation.

## First minute

1. **Compare** shows 24 of 30 scheduled versus 22 for priority-first. Priority-first gives flexible IVI-101 the departing car. Last Drive moves it to VX-02, protecting IVI-103 navigation freeze on VX-01. Inspect the other changes too. Some tests fare worse.
2. **Schedule → Remove VX-01** drops coverage to 21. IVI-102 and IVI-103 lose eligibility. IVI-104 moves to VX-02, displacing IVI-107. The unassigned list explains each result.
3. **Restore for 20 min** recovers IVI-102 at 09:00–09:20. IVI-103 cannot start before 09:15 and needs 15 minutes. Coverage becomes 22. Select **Save both tests · 35 min** to try the shortest tested window that recovers both exclusive tests.
4. Select a vehicle name, a timeline block or any row in **Requests** to edit and replan. Try changing IVI-102 to 25 minutes. **Review plan** previews the proposal. Sample mode cannot publish.

## How it works

The pure scheduler enumerates five-minute starts within the intersection of each request and vehicle window. Region, hardware and software must match unless a request permits any value. Windows are half-open, so adjacent tests are valid. A diamond means only one vehicle fits before booking, even if several start times work.

Both strategies use P1, P2, P3 in order, then the earliest free start and vehicle ID. Priority-first breaks priority ties by numeric issue key. Last Drive first prefers requests with one eligible vehicle, then fewer feasible starts, then issue key. A final pass tries to recover each unscheduled single-vehicle test by relocating at most one booking without dropping another. If priority-first matches or exceeds this candidate on P1, single-vehicle and total counts and improves at least one, Last Drive selects priority-first. Every proposal is checked for duplicate assignments, configuration, duration, availability and overlap.

**No slot** means no legal candidate exists even on an empty schedule. **Tradeoff** means other bookings occupy the candidates. This deterministic greedy approach can miss a better solution. The numbers describe one synthetic fixture. They do not measure real fleet savings. There is no tester capacity, travel time, equipment sharing or automatic reservation. Include setup in the duration.

## Verify

With the dev server running, use another terminal in this directory:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run check:forge
npm.cmd run test:ui
```

The browser tests use installed Google Chrome, or set `$env:BROWSER_CHANNEL = 'msedge'` for installed Edge. They cover desktop edits, persistence, reset, mobile width, sample isolation and the packaged iframe with the real Forge bridge SDK and a simulated host. The Node suites include 100 seeded variations under both strategies, corrupted allocations, request validation, permission failures and comment payload checks. Forge validation uses the local manifest package and built resources.

## Forge development path

Central setup registered the app. Preserve the existing manifest ID. Installation, distribution and live writes remain unverified.

1. Central setup manages the authenticated Forge installation following [Forge setup](https://developer.atlassian.com/platform/forge/getting-started/). See JIRA-DEMO.md for the hand-off.
2. Open **Last Drive** in the [Jira project page](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-project-page/). The project page automatically loads Jira. Empty or inaccessible projects offer explicit sample mode. To test live import, prepare issues in one project with two labels each, for example `last-drive` and `ld-20-eu-42-h3-0-45`.
3. Label tokens after `ld` are duration minutes, region (eu/us/any), software (41/42/any), hardware (h2/h3/any), earliest start and latest finish in minutes after 09:00. Use multiples of five in the two-hour horizon. Use standard English priorities Highest/High → P1, Medium → P2, Low/Lowest → P3. Unsupported priorities, incomplete pages and malformed configurations fail the whole import.
4. Initial load and **Load Jira** run [enhanced JQL search](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-search/) as the current user through [requestJira](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestJira/). The project ID comes from Forge context. The query selects up to one page of 100 labeled issues. Fleet details start with synthetic defaults. Check them before use. Draft edits stay in memory and do not edit Jira fields. Reloading discards a live draft.
5. **Review plan** lets the coordinator choose an imported issue and site-local shift date. Check that all plan identifiers and times may be shared with everyone who can read that issue. **Confirm & post** sends a single [ADF comment](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-comments/) using the user's permissions. No bulk updates or automatic retries. Verify uncertain responses in Jira before retrying. Repeated confirmations can post duplicate comments. Reimport if Jira changed during planning. Exit draft returns to the saved sample.

### Read-only MCP tool

The [Rovo MCP](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) GET action simulate-withdrawal takes vehicleId and a numeric projectId string, or explicit sample mode. Last Drive Coordinator also invokes explain-test to evaluate unassigned requests and alternative allocations. Neither action writes to Jira or reads unsaved edits. Deployment and live discovery remain unverified.

The pinned @forge/manifest 13.11.0 rejects app.rovo. Atlassian lists January 5, 2027 as the enforcement date. When using a supporting CLI, add the following under app per the [metadata reference](https://developer.atlassian.com/platform/forge/manifest-reference/), update the local validator, and revalidate before deployment.

```yaml
rovo:
  tag: lastdrv
  description: Simulate prototype withdrawal in a sample infotainment test fleet.
  keywords: [automotive, scheduling, withdrawal]
```

## Submission readiness

The [event rules](https://codegeist2026.devpost.com/rules) require an installable Forge app, judge access and setup instructions, a description and a public YouTube demo. Keep the video under five minutes. Before submission, verify a clean installation, live import, cancellation, denied permissions, a confirmed comment and MCP discovery on a sandbox site. The local demo alone is insufficient. See [sprint evidence](EVIDENCE.md) for the local controls and open proof gaps.
