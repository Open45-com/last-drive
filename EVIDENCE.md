# Last Drive · release evidence

## Judge review

The [Codegeist rules](https://codegeist2026.devpost.com/rules) weight five criteria equally. These are engineering assessments, not predicted scores.

| Criterion | Evidence in this build | Remaining risk |
| --- | --- | --- |
| Technological implementation | Two deterministic schedulers, a bounded relocation pass, assignment validation, real Jira SDK, Rovo actions, Graph resolver and read-only MCP handler. | Fresh-site consent, practice creation and delivery failure cases still need live verification. |
| Design | Jira-first entry, explicit source labels, compact 850px timeline, editable requests, distinct loss and recovery states. | Browser tests simulate the iframe. Check actual project navigation and dialog height. |
| Potential impact | The coordinator can request 35 minutes instead of guessing whether 20 will be enough. The planner names the affected tests and displaced bookings. | Reference fleet and seeded data only. No measured labor, defect-cost or delivery savings. |
| Innovation | Compute the shortest successful five-minute return window, then model a separate withdrawal for every available car. The comparison shows gains and losses. | The heuristic does not prove a global optimum or handle concurrent technicians. |
| Presentation | [One-minute walkthrough and prompts](JIRA-DEMO.md) include a negative control, recovery and explicit confirmation. | Live recording, public video, judge install link and submission remain outstanding. |

## Controlled local results

The fixture uses the same 30 requests and windows on each side. Each cell is Last Drive / priority-first. Counts of tests eligible on just one vehicle can change when a vehicle is removed. This is a sensitivity check, not a real-world benchmark.

| Fleet | Single-vehicle tests scheduled | P1 scheduled | All scheduled |
| --- | --- | --- | --- |
| All five | 10 / 9 | 8 / 8 | 24 / 22 |
| Without VX-01 | 10 / 9 | 7 / 7 | 21 / 20 |
| Without VX-02 | 11 / 11 | 8 / 8 | 17 / 16 |
| Without VX-03 | 10 / 8 | 6 / 6 | 18 / 18 |
| Without VX-04 | 13 / 12 | 8 / 8 | 19 / 18 |
| Without VX-05 | 11 / 10 | 6 / 6 | 18 / 19 |

Without VX-05, one more exclusive request fits at the cost of one fewer test overall. Both plans cover six P1 requests. The product exposes that tradeoff in Compare. With VX-01 restored for 20 minutes the total is 22. Both original exclusive requests fit at 35 minutes. Increasing navigation duration by five minutes moves that threshold to 40. When no tested return can fit all required work, the app offers no guarantee.

## Selection safeguard

For each input, construct the unchanged priority-first schedule and the scarcity-oriented schedule with relocation. Select priority-first only if it is at least as good on P1, single-vehicle and total counts, and strictly better on one or more. Otherwise keep the scarcity-oriented plan. Compare highlights when this safeguard selected priority-first. This compares two heuristics and does not establish global optimality.

The local 30-request fixture covers 16 availability subsets of the other four vehicles crossed with VX-01 withdrawn or available for 5 through 45 minutes in five-minute increments. All 160 inputs are equally weighted, including empty fleets. Priority-first replaced the original candidate 30 times.

| Selected vs priority-first | More | Equal | Fewer |
| --- | ---: | ---: | ---: |
| P1 tests | 32 | 128 | 0 |
| Single-vehicle tests | 53 | 107 | 0 |
| All scheduled tests | 37 | 101 | 22 |

In all 22 cases with lower overall coverage, at least one other measure improved. The tests also change vehicle IDs, fleet size, hardware, priority, duration and region on 100 additional generated inputs. These comparisons use local synthetic data. They are not live tenant measurements.

## Reproduce locally

In the repository, run `npm ci`, `npm test`, `npm run build` and `npm run dev`. In a second terminal run `npm run test:ui` with installed Chrome. The packaged test intercepts every browser request locally and exercises the actual Forge bridge bundle under a simulated host, with 30 synthetic AUTO-style requests and linked IDs. These IDs do not attest to tenant contents. The standalone test uses port 5175.

- The Node tests exercise both exported action handlers through the Forge API boundary with a mocked viewer. They also invoke the resolver through the actual Forge resolver wrapper with a simulated authenticated principal and HTTP response. Permission failures discard partial Graph data.
- The hosted UI test covers the 850px project view, comparison, confirmation and rejection, a duration edit, reload, no results, denied import, REST fallback and Rovo sidebar launch. No real tenant call or AI response is simulated as proof of eligibility.
- **Central retest** after rebuilding and deploying the new resolver binding, open the project and inspect Linked work. A successful Graph call logs last-drive.graph with status 200, reason success and a count. Confirm a positive count and match the linked key and owner to the source issue. A zero count means no visible nodes. HTTP, GraphQL, missing-context and transport failures are distinct. Logs use allowlisted fields and classifications only. They exclude issue IDs, summaries, owners, ARIs, raw errors, query text and payloads.
- The [Forge viewer API](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/) uses api.asUser().requestTeamworkGraph in the backend. The resolver requests only data.jiraWorkItemHierarchy.edges[].node.id, accepts same-site issue ARIs or numeric IDs, deduplicates up to five results and uses one viewer-scoped [Jira bulk fetch](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/#api-rest-api-3-issue-bulkfetch-post) for summary, type and assignee. The count is the number of visible hydrated results. Graph failures and hydration failures use distinct static reasons. The strip, editor and at-risk rows share one lookup per issue per import. Reload to refresh the snapshot. It builds the ARI from invocation context and the numeric Jira issue ID. No direct object lookup, browser gateway fetch or app impersonation is used.

## Central development-site results

**2.5.0 · Confirmed proposal.** Central setup reviewed the 35-minute VX-01 return for the synthetic 2026-12-17 shift and posted through Last Drive to AUTO-1. The app showed a green verified receipt. Central setup inspected Jira comment **84901** and confirmed its plan header and all 30 request entries. Those entries include 23 scheduled requests and seven unassigned in the reference calculation. The comment proposes a shift and reserves no vehicles.

**Practice preview.** Central setup independently verified the read-only preview in SHOP, a project without tagged requests, and deliberately stopped before creating any issues. This confirms the preview path only. The earlier 2.4.0 development check also stopped at preview.

**Integrations.** Live Rovo correctly described the 35-minute return, including displaced AUTO-7. Graph supplied linked results for AUTO-2 and AUTO-3. AUTO-7 used Jira REST fallback. This does not establish a full cross-site installation. Central setup separately verified remote-backed Forge CLI 16.2.0 lint and deployment with app.rovo in a scratch copy.

Local tests exercise date shortcuts, stale imports, duplicate confirmation, ambiguous transport failures, exact Jira comment ID and body verification, and the focused comment link in an 850px mock host. The local 35-minute regression checks all request keys at 30 and 100 rows, rejects a read-back missing the final row and verifies a subsequent complete read without a second POST. Practice creation, partial failures, duplicate protection and the focused comment link still need independent live checks.

## Bonus evidence still needed

1. **Best Agents** — show Last Drive Coordinator selected in Rovo, a real action invocation and a correct recovery explanation.
2. **Atlassian MCP** — discover simulate-withdrawal through the Atlassian MCP server, run it with projectId 10203 and verify no Jira mutations. Calling the JavaScript function alone is insufficient.
3. **Teamwork Graph** — demonstrate API consumption with a linked defect, owner and successful resolver count. A Graph explorer query or Jira REST fallback alone is insufficient.
4. **Marketplace** — provide the published listing URL or actual Marketplace review ticket URL after a separately authorized submission. The [draft](MARKETPLACE.md) does not qualify.

The [Rovo MCP documentation](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) announces app.rovo enforcement on January 5, 2027. Central testing reported a successful earlier MCP invocation with incorrect AI attribution of backlog items. Recheck the new structured loss fields and agent prompt after redeployment. Central setup owns CLI compatibility checks, credentials, consent, deployment and all external changes.
