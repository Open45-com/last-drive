# Last Drive

**How much longer do we need the prototype?** At 09:00, VX-01 is the only car in the fleet that can run two infotainment tests. The team has 45 minutes before it leaves. Last Drive shows what an earlier pickup would cost and finds the shortest window that protects both tests.

![Five prototype vehicles with 24 of 30 tests scheduled across the morning shift](docs/images/fleet.png)

## Negotiate a pickup time

Open **Simulate a withdrawal** and select **VX-01**. Each bar represents a fresh schedule for a different pickup time.

| Pickup | Tests scheduled | What changes |
| --- | ---: | --- |
| 09:00 | 21 of 30 | Both tests that require VX-01 lose their slots. |
| 09:35 | 23 of 30 | IVI-102 and IVI-103 both fit. IVI-107 loses its slot. |
| 09:45 | 24 of 30 | Every original booking fits. |

![Withdrawal simulation highlighting 09:35 and the revised schedule with one lost booking](docs/images/recovery.png)

Choose **Suggested window · 35 min** to inspect the proposed moves. Apply the change, then try adding a spare EU prototype with software 4.2 and H3 hardware. Run the simulation again to see how the spare changes the pickup decision.

## Plan a Jira shift

Open **Last Drive** in a Jira project. The Forge app imports issues with the `last-drive` label and a scheduling label such as `ld-20-eu-42-h3-0-45`. That example requests 20 minutes on an EU vehicle with software 4.2 and H3 hardware between 09:00 and 09:45.

The scheduler considers priority, compatible vehicles and feasible start times in five-minute increments. **Compare** puts the result alongside a priority-first schedule. Ask **Last Drive Coordinator** in Rovo to explain a missed test or simulate a withdrawal. The app checks linked Jira issue titles through Teamwork Graph.

In **Review plan**, choose a shift date and an issue. **Confirm & post** rechecks the scheduling inputs, posts the proposal as a Jira comment and retrieves the comment to verify the receipt.

[Set up the Jira project and try the Rovo prompts](JIRA-DEMO.md)

## Run locally

```sh
npm ci
npm run dev
```

Open [the sample fleet](http://127.0.0.1:5175/). With the server running, use a second terminal for the checks.

```sh
npm test
npm run build
npm run check:forge
npm run test:ui
```
