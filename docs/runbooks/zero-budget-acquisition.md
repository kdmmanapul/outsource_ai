# Zero-budget agency acquisition workflow

Start with prospects and reviewed messages, not another application build. The current operator context is in [client acquisition context](../client-acquisition-context.md); private research, drafts and the income goal are under the ignored `.private/acquisition/` directory. Existing discovery and proposal tools remain useful, but their public-source listings are not automatically verified agency buyers and browser-local records do not sync across devices.

## Files and current boundaries

Import `.private/acquisition/tracker.csv` into Google Sheets, or review it with any CSV editor you already have. The Markdown report and individual text drafts need no API/account connection. Preserve the private directory or its deliverable ZIP outside Git; a fresh Git clone will not contain contacts or financial context.

The first 14 CSV fields are: Agency, Website, Country, Contact, Contact source, Demand evidence, Evidence URL, Research date, Subject, Draft message, Status, Last contacted, Next follow-up, Notes. Operational columns add Prospect ID, Verification, Review approved, Gmail draft ID, Thread ID, Sent message ID, Draft created, Reply checked, Reply detected and Operation ID.

Verification definitions:

- `UNVERIFIED_CANDIDATE`: identity/service/contact hints only, or first-party checks blocked. No Gmail draft automation is allowed.
- `VERIFIED_CONTACT`: first-party agency/contact/location checked, but no current demand established. The draft must ask whether help is useful, never imply the agency is hiring. Requires explicit operator review.
- `VERIFIED_DEMAND`: first-party agency/contact and explicit published contractor/developer/overflow request checked. Record the precise evidence and its date; an undated careers page is not proof of an active vacancy.
- `VERIFIED_PUBLIC_REQUEST`: an accessible requester's own public post contains the request and contact, but independent agency identity/site checks may remain incomplete. Label these limits and review legitimacy/location before approving.

A public directory's “Verified” badge does not establish a vacancy or our verification of business demand. Contact-source and evidence URLs must show exactly where each fact came from. Never guess `hello@`, `info@` or employee addresses. Phone/form-only contacts remain ineligible for Gmail drafts. Preserve budget currency and scope; a published amount is not verified payment or willingness to hire offshore.

## Daily operation

1. Prioritize small Australian web agencies with explicit contractor/hiring/overflow requests. Verify the agency's own contact/careers pages, publication date, whether the request is still open, location requirements and offshore/independent eligibility. Mark uncertainty instead of inventing it.
2. Review a short draft that names the actual published evidence. Introduce the operator as an independent Philippines-based developer. Ask about one scoped paid web fix, integration or backlog task. USD 300–500 is a scope-dependent starting hypothesis; agree price/timing only after assessing requirements. Do not include financial urgency, fabricated credentials or past-client claims.
3. Keep `Review approved` FALSE until that row and its contact are checked. Use the appropriate published channel and respect any no-solicitation instructions; a public address alone is not confirmed consent to an outreach message. Use one active approach per agency. Send no messages during research/setup.
4. After connecting your own Gmail, create up to five approved review drafts per Manila calendar day. Inspect each draft in Gmail, including recipient, signature, price wording, evidence and suitability. Sending remains a deliberate manual action by the operator.
5. Keep the tracker Subject aligned with the final initial message. After sending manually, run **Check manual sends and replies**. It only marks contacted after finding a matching sent subject/recipient/time. If you change the subject, update the tracker or record the contact/thread manually rather than assuming automatic detection succeeded.
6. Before any follow-up, run reply checks again that day. All incoming replies—including an out-of-office or colleague reply in the tracked thread—stop follow-up reminders. Mark declines `DECLINED` and opt-outs `DO_NOT_CONTACT`. Check Gmail manually when matching is uncertain. Do not send further outreach after a reply/decline without reviewing the conversation.
7. **Show due follow-ups** counts only CONTACTED rows with a successful reply check today and a due date. This package does not generate or send follow-up messages. A suggested interval is five weekdays, excluding weekends but not country-specific holidays; edit it if the conversation warrants. The operator handles responses, meetings, scope and closing.

## Connect personal Gmail and Sheets

No Gmail account is connected to this Codex chat, and no Gmail action has been performed here. The optional connector uses the operator's existing personal Google account; it requires no purchased subscription or API key. Current official Google allowances still need verification before activation; do not depend on remembered numeric limits.

1. Create a private Google Sheet with your own existing Google account. Import `tracker.csv` with its header row; preserve text rather than auto-converting contacts/IDs. Rename that sheet tab exactly **Acquisition**. Keep it private.
2. In **Extensions → Apps Script**, copy `scripts/gmail-acquisition/Code.gs` into the script's Code file. The project must be bound to this Sheet, not an unrelated spreadsheet.
3. Show `appsscript.json` in the project settings and paste the supplied manifest. Add the **Gmail API v1** advanced service if it is not already enabled. With a default Apps Script Cloud project the advanced-service setup normally enables its API; a separately managed Cloud project may need the API enabled there too. Do not enable billing or buy an upgrade to follow this workflow. If a billing requirement appears, stop and use manual CSV/text drafts until reviewed.
4. Save the project, reopen the Sheet, and use **Acquisition → Set up tracker and settings**. It preserves existing rows and settings. Fill your real **Sender name** in Settings. Do not paste passwords, API keys or OAuth tokens into the Sheet/script.
5. Review the current official documentation before setting **Quota reviewed** TRUE:
   - Apps Script quotas: https://developers.google.com/apps-script/guides/services/quotas
   - Gmail API quota limits: https://developers.google.com/workspace/gmail/api/reference/quota
   - Gmail sending limits: https://support.google.com/mail/answer/22839
   - Advanced services: https://developers.google.com/apps-script/guides/services/advanced
6. The current Cloud network blocked those official documentation hosts during preparation, so their live numeric limits were not verified by the agent. Quota reviewed defaults FALSE and Gmail operations refuse to run until reviewed. Five draft attempts/day and bounded mailbox scans are application caps, not Google quota guarantees. If Google reports a quota/rate error, stop and follow its current reset guidance; no account/proxy rotation is used.
7. Review the requested permissions, select your own intended Gmail account, and authorize your own bound script only if appropriate. `gmail.readonly` supports message/thread metadata checks, `gmail.compose` supports draft creation, and spreadsheet access is limited to the bound document. **Google's compose scope also permits sending/deleting drafts; it cannot be restricted to draft creation alone. This code contains no send/delete operation.** Review the source and do not authorize a different script/account blindly.
8. Upgrade a row's Verification only after real research, set Status to `READY_FOR_REVIEW` or `VERIFIED_NOT_CONTACTED`, and mark `Review approved` TRUE. Choose **Create approved Gmail drafts**. Unverified candidates, phone contacts, prior sent history, duplicate addresses/agencies, stopped statuses and already reserved/drafted/contacted rows are skipped.
9. Open Gmail Drafts and inspect the result. Nothing is sent by the script. Run **Check manual sends and replies** after your own send and before later follow-ups. There are no installed triggers, background schedules or automatic sending; checks run when you invoke them.

## Duplicate prevention and recovery

The script takes a document lock, checks existing sent history, deduplicates normalized contact addresses and agency website hosts, and reserves an Operation ID in the Sheet before attempting Gmail draft creation. The daily cap counts attempts, including uncertain failures. A draft is never treated as sent or delivered simply because it exists.

If the response or Sheet update is uncertain, the row remains `DRAFT_PENDING`. **Do not erase its Operation ID or rerun it as a new lead.** Reconcile pending draft IDs: the script inspects up to 25 existing drafts and reconnects a unique operation-header/recipient/subject match. It does not recreate or delete drafts. If the match is outside that bounded scan, was edited, or cannot be proved, inspect Gmail manually; unresolved rows stay blocked. A manually deleted draft also does not silently regenerate.

Reply checks use the stored thread plus an exact-contact fallback for new threads. They cannot guarantee discovery of replies from another person on an unrelated thread. Existing aliases, changed subjects or independent conversations can require manual review. A mailbox-check failure clears the follow-up reminder so incomplete verification cannot trigger a reminder. Stopped statuses remain suppressed. No full message bodies, contact addresses or credentials are logged by the script.

## Validation and limits

Local fixture tests exercise draft creation, duplicate suppression, uncertain-operation reconciliation, quota gating/caps, matching manual sent mail, same-thread and new-thread replies, decline stops, subject encoding and header/placeholder rejection. These tests use fictional `.test` addresses; they do not establish a live Gmail connection, account authorization or actual quota availability.

Public prospect research is read-only. No agency has been contacted, no paid service purchased, and no income outcome promised. Private financial details stay outside drafts and the tracked repository. Domain-policy changes saved in the Cloud draft must be applied before blocked primary sites can be verified; saving a draft alone does not apply access.
