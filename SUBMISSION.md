# Last Drive · submission draft

**Category** — Apps for Specialized Industries · automotive validation

**Pitch** — When a prototype leaves in 45 minutes, which infotainment tests will lose their last chance to run? Last Drive turns Jira requests into a vehicle schedule, shows who loses a slot, and calculates how much time to ask for.

## What we built

A coordinator matches Jira test requests against region, hardware, software, test duration and available windows. Last Drive gives single-vehicle tests priority within their priority tier, tries one relocation to recover blocked tests and compares the result against priority-first scheduling. It uses priority-first when that improves a coverage count without reducing another. The comparison shows P1, single-vehicle and total coverage separately.

Removing a car distinguishes an impossible configuration or window from a booking conflict. Teamwork Graph finds linked work and Jira supplies visible issue details. The coordinator can ask Last Drive Coordinator in Rovo to explain the selected scenario or use the read-only MCP tool to simulate withdrawal. A proposed shift can be posted as one reviewed Jira comment. The app does not reserve vehicles or reassign issues.

## Evidence and limits

Central testing on the seeded AUTO Jira project verified 24 scheduled against 22 for priority-first. Removing VX-01 left 21. A 20-minute return scheduled 22. A 35-minute return scheduled 23, recovering both exclusive requests while AUTO-7 remained displaced. These are results for a synthetic test fleet and seeded Jira issues. No measured customer savings or global optimum is claimed.

On 2.5.0 central setup posted the reviewed 35-minute proposal for the synthetic 2026-12-17 shift to AUTO-1. The green receipt matched Jira comment **84901**. Central setup checked the header and all 30 request entries, including unassigned work. The separate SHOP check stopped at the practice preview with no issues created.

The five reference vehicles are editable. The shift runs 09:00–11:00 in five-minute increments. Rovo uses saved requests and the reference fleet with the selected supported VX-01 window. Unsupported draft changes disable the AI shortcut. The app uses a single search page up to 100 visible requests. The [local sensitivity study](EVIDENCE.md) includes cases where priority-first schedules more work.

## Judge setup on a clean Jira Cloud site

An administrator opens the judge installation link supplied with the submission, selects a Jira Cloud test site, reviews access and installs Last Drive. If the site has no projects, create a private Jira test project first. A judge with Browse Projects access opens a project with no requests labeled `last-drive`, then chooses **Last Drive** from the project navigation or **More**. Approve the user consent prompt if shown. No localhost, API key, AUTO access or separate service is needed. If tagged work loads automatically, switch to an empty test project for the walkthrough below.

### No Jira writes after installation

1. Select **Explore sample data**. Check for **Sample data**, five vehicles and 30 requests. Open **Compare** to see 24 scheduled against 22 for priority-first, then return to **Schedule**.
2. Choose **Remove VX-01**. Expect 21 scheduled. **Restore for 20 min** brings the count to 22. **Save both tests · 35 min** brings it to 23. CarPlay and navigation recover, while Bluetooth reconnect remains displaced. Open **Review plan** and **Close**. Posting is disabled in sample mode. Sample edits may be saved in this browser.
3. To inspect the optional setup without writing, reopen Last Drive in the empty project. Select **Create a practice shift in this project** and, if the checks pass, inspect the five proposed issues and select **Cancel**. Skip this step if you only need the sample.

### Optional Jira practice shift with real writes

1. Use a private, otherwise empty sandbox project with one coordinator. Select **Create a practice shift in this project**. This first step is read-only. The app checks for visible work labeled `last-drive` or `last-drive-practice`, Browse Projects, Create Issues, Link Issues, the Relates link type, and standard Task and Bug create fields. Use English High and Medium priorities, editable Summary, Labels and Priority, and no additional required fields without defaults.
2. Review all five summaries, priorities, labels and the proposed link. Check the visibility warning and acknowledge that only one person is setting up. **Confirm 5 issues and 1 link** creates four Tasks, one Bug and a Relates link between the new CarPlay Task and Bug. Jira notifications and automation may run. The app never deletes practice issues or changes existing work during setup. Keep the returned keys.
3. Choose **Load Jira** once search has indexed the new tasks. Expect four requests, not the 30-request AUTO benchmark. The Bug is linked separately and may be unassigned. Inspect Linked work, remove VX-01 and try the two recovery options. The local fixture gives 4 scheduled, then 2, 3 and 4. Test the agent with the project number shown in this installation.
4. If setup checks fail, use **Copy setup fields for manual creation** or stay in the sample. A permissions failure during initial search offers the sample and a reload, never practice writes. If a write fails, inspect confirmed keys and search `labels = "last-drive-practice"` in the project before manually completing missing work. An uncertain response may have succeeded. Do not attempt a second setup.

### Optional integrations and delivery

- With Jira requests loaded, open **Linked work**. Graph needs a visible link and site access. A Jira REST badge identifies fallback. The Bug may have no owner.
- Where Rovo is enabled, select the 35-minute return, choose **Ask Rovo** and send the prefilled prompt. Alternatively open **Rovo Chat → Agents → Last Drive Coordinator** and replace PROJECT_ID in “Call explain-test for projectId PROJECT_ID, vehicleId VX-01 and window "35". Compare with withdrawal, list recovered keys and identify anything still missing from the original 45-minute plan.” Use the numeric project ID shown in Last Drive. With MCP enabled, find **Simulate prototype withdrawal** in Rovo Studio and supply that project ID and VX-01. These read-only actions use saved requests. Neither is needed for scheduling.
- For a proposal preview, select **Review plan**, choose an imported destination and a shift date, then **Close**. Today and Tomorrow use the browser calendar. Only an authorized tester with Add Comments permission should **Confirm & post** after checking the site date and who can read every request key. The comment is visible to readers of the destination. Use **Open comment** to inspect the returned ID. If delivery is uncertain, check Jira directly and do not resend. Duplicate protection applies to identical proposals in the same browser only.

**Practice duplicate limits.** The app rechecks permissions, metadata and visible labels before creating. A browser lock serializes attempts across same-origin tabs. A site/project attempt marker is saved before the first create. Retries stay blocked in that browser, including after a partial failure. This is not a distributed lock. Hidden issues, another browser, cleared storage or simultaneous coordinators can defeat local protection. Use one coordinator in an isolated project. Automatic setup needs browser storage and Web Locks. If either is unavailable use the sample or the manual fields. No new Forge scopes are requested.

## 90-second recording plan

| Time | Product shot | Narration |
| --- | --- | --- |
| 00–09 | Open Last Drive in AUTO. Frame the departing VX-01 and two exclusive tests. | “This is our last EU H3 prototype on software 4.2. It leaves in 45 minutes. Two defects need this exact car.” |
| 09–20 | Compare the plans. Show the two VX-01 slots and the flexible audio test on VX-02. | “Priority-first puts flexible work on the scarce car. Moving it protects navigation. This shift fits 24 tests instead of 22.” |
| 20–33 | Remove VX-01. Show Tests at risk, the moved request and AUTO-7. | “Three bookings disappear. Two tests lose their only car. A third is displaced when another test moves. The existing backlog is separate.” |
| 33–44 | Open a verified Graph-linked Bug for AUTO-2 or AUTO-3. Show the actual source badge and owner if visible. | “The coordinator can see which defect is affected and who owns it. Jira permissions still apply.” |
| 44–57 | Restore 20 minutes, then select Save both tests · 35 min. | “Twenty minutes saves CarPlay. Navigation needs another 15. Asking for 35 recovers both, but Bluetooth still needs a slot.” |
| 57–71 | Open Ask Rovo at 09:35. Show the real action result and its withdrawal baseline. | “Rovo uses the selected window and checks the schedule. We recover two requests compared with losing the car.” |
| 71–80 | Show the read-only withdrawal call in Rovo Studio and its returned keys. | “The same simulation is available through MCP. It separates new losses from requests already waiting.” |
| 80–90 | Preview the proposed plan, choose the destination and date. With authorization, show existing AUTO-1 comment 84901 without reposting. | “The coordinator reviews the plan before sharing it. The team gets one Jira comment and retains control of assignments.” |

Record actual product footage. If an action is unavailable, omit the claim or show the failure honestly. Keep the final video under five minutes and publish it publicly on YouTube only after approval.

## Bonus evidence and release gaps

| Bonus | Evidence available | Still needed |
| --- | --- | --- |
| Best Agents | Forge rovo:agent with scheduling actions. Central testing verified the live 35-minute answer including displaced AUTO-7. | Record the 35-minute response and its comparison with withdrawal. |
| Atlassian MCP | Central testing reported a successful Rovo Studio invocation. Local regression tests separate new losses from backlog. | Capture the current tool output and check that the AI explanation preserves that distinction. |
| Teamwork Graph | Central testing confirmed Graph-linked results for AUTO-2 and AUTO-3. AUTO-7 used Jira REST fallback. | Show a positive Graph result in the recording. Do not present fallback as Graph evidence. |
| Marketplace | [Listing copy and checklist](MARKETPLACE.md) prepared. | Actual published listing URL or Marketplace review ticket URL. No qualifying evidence yet. |

**Before submission** — Supply the judge installation URL, public video URL and any eligible Marketplace evidence. Verify a full cross-site installation and optional practice creation in a fresh sandbox. Practice writes have only mock coverage. The 2.5.0 comment verification was on the development site. This draft has not been submitted.
