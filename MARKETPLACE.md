# Marketplace preparation · unpublished draft

## Listing copy

**Last Drive for Jira**

**Tagline**
Plan infotainment tests around prototype availability and see what a vehicle withdrawal puts at risk.

**Overview**
A prototype is leaving the test fleet in 45 minutes. Last Drive helps an automotive validation coordinator decide which Jira requests to run before it goes. Match tests against vehicle region, software, hardware and available time. Compare priority-first coverage across individual vehicle withdrawals. Find the shortest tested return window that protects the departing car’s exclusive tests, then review the consequences before posting a proposal.

**Feature highlights**

- **Protect scarce test windows.** See which requests depend on a single eligible car and which have alternatives.
- **Explain the impact.** Trace moved and displaced tests, inspect visible linked defects and owners, and ask Last Drive Coordinator in Rovo to evaluate a different window.
- **Keep the decision with the coordinator.** Preview the proposed schedule and post one confirmed Jira comment. No issue assignment changes.

**Scope**
Designed for a two-hour validation shift, five editable reference vehicles and up to one Jira search page of labeled requests. Rovo, MCP and Teamwork Graph capabilities depend on site access. An optional, separately confirmed practice shift creates four Tasks, one Bug and a link in an empty test project. The assistant uses saved Jira request data and the reference fleet. It cannot see unsaved changes. Scheduling is heuristic. No real-world improvement claim is made.

## Release checklist

- [ ] Confirm app name availability, publisher identity, vendor account, approved support contacts, pricing and licensing. Select Jira Cloud and the relevant categories.
- [ ] Check [Forge listing guidance](https://developer.atlassian.com/platform/marketplace/listing-forge-apps/) and [app approval guidelines](https://developer.atlassian.com/platform/marketplace/app-approval-guidelines/). Confirm eligibility of preview modules and the production distribution path with Atlassian.
- [ ] Review [cloud app security requirements](https://developer.atlassian.com/platform/marketplace/security-requirements/), dependency notices, scoped permissions, incident response, vulnerability intake, least privilege and cross-project comment visibility. No independent security certification is claimed.
- [ ] Supply actual support, documentation, privacy policy and terms URLs. Complete the Privacy & Security tab. Review AI disclosures, logs, residency and retention with the publisher before making commitments.
- [ ] Describe data flow accurately. Sample edits and a per-site, per-project practice attempt flag use browser storage. The flag has no issue contents. Proposal duplicate protection stores a hash of the site, project, destination and message with a pending marker or Jira comment ID in browser storage until cleared. It stores no proposal text. Practice issues and their link persist in Jira and may trigger notifications or automation. Jira drafts stay in browser memory. The Forge resolver processes visible linked issue and owner details on demand. Only sanitized Graph status, reason, error classification, field path or success count are intentionally logged. Confirmed comments persist in Jira. A Rovo prompt includes a project identifier and window. Rovo and MCP results include Jira keys and scheduling information. Review Atlassian conversation retention separately. There is no configured external analytics endpoint.
- [ ] Verify production installation, upgrades, uninstall, user consent, Rovo and MCP discovery, Graph access controls, and denial paths on a separate test site. Confirm no comments are written on cancel. Verify mobile and desktop accessibility with keyboard and screen reader.
- [ ] Capture original logo, banner, product screenshots and captions in the approved test tenant using synthetic names. Prepare reviewer setup, test fixture, supported locales, known limitations, release notes and a public demo under five minutes.
- [ ] After separate authorization, submit through the Marketplace partner workflow. Keep the resulting review ticket URL or published listing URL. The [Codegeist bonus](https://codegeist2026.devpost.com/rules) requires that evidence. A draft does not qualify.

No Marketplace submission, review ticket, listing, support URL or production installation exists as part of this work.
