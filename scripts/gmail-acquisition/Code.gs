/** Bound Google Sheets script. Review drafts only: there is no send operation. */
const ACQ_HEADERS = [
  "Agency",
  "Website",
  "Country",
  "Contact",
  "Contact source",
  "Demand evidence",
  "Evidence URL",
  "Research date",
  "Subject",
  "Draft message",
  "Status",
  "Last contacted",
  "Next follow-up",
  "Notes",
  "Prospect ID",
  "Verification",
  "Review approved",
  "Gmail draft ID",
  "Thread ID",
  "Sent message ID",
  "Draft created",
  "Reply checked",
  "Reply detected",
  "Operation ID",
];
const ACQ_STOP = ["REPLIED", "DECLINED", "DO_NOT_CONTACT", "BOUNCED"];
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Acquisition")
    .addItem("1. Set up tracker and settings", "setupTracker")
    .addItem("2. Create approved Gmail drafts", "prepareApprovedDrafts")
    .addItem("3. Check manual sends and replies", "syncContactAndReplies")
    .addItem("4. Reconcile pending draft IDs", "reconcilePendingDrafts")
    .addItem("5. Show due follow-ups", "showDueFollowups")
    .addToUi();
}
function setupTracker() {
  const book = SpreadsheetApp.getActive();
  let sheet = book.getSheetByName("Acquisition");
  if (!sheet) sheet = book.insertSheet("Acquisition");
  const headers = sheet.getLastRow()
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    : [];
  if (
    headers.length &&
    !ACQ_HEADERS.slice(0, 14).every((h) => headers.includes(h))
  )
    throw new Error(
      "Import the supplied tracker CSV with its header row first. Existing data was preserved.",
    );
  const combined = headers.concat(
    ACQ_HEADERS.filter((h) => !headers.includes(h)),
  );
  sheet.getRange(1, 1, 1, combined.length).setValues([combined]);
  sheet.setFrozenRows(1);
  let settings = book.getSheetByName("Settings");
  if (!settings) {
    settings = book.insertSheet("Settings");
    settings.getRange(1, 1, 6, 2).setValues([
      ["Setting", "Value"],
      ["Sender name", ""],
      ["Campaign ID", "au-agency-milestone-v1"],
      ["Daily draft cap", 5],
      ["Quota reviewed", false],
      ["Follow-up weekdays", 5],
    ]);
    settings.setFrozenRows(1);
  }
  book.toast(
    "Tracker ready. Fill Settings, review evidence and approve individual rows. No Gmail action performed.",
  );
}
function config_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName("Settings");
  if (!sheet) throw new Error("Run setupTracker first.");
  const rows = sheet.getDataRange().getValues();
  const values = {};
  rows.slice(1).forEach((r) => (values[r[0]] = r[1]));
  const name = String(values["Sender name"] || "").trim();
  if (!name || /[\r\n<>\[\]]/.test(name))
    throw new Error("Set your real sender name in Settings.");
  if (!true_(values["Quota reviewed"]))
    throw new Error(
      "Review the current official Google quotas and permissions, then set Quota reviewed to TRUE.",
    );
  return {
    name,
    campaign: String(values["Campaign ID"] || "au-agency-milestone-v1"),
    cap: Math.max(1, Math.min(5, Number(values["Daily draft cap"]) || 5)),
    weekdays: Math.max(
      1,
      Math.min(10, Number(values["Follow-up weekdays"]) || 5),
    ),
  };
}
function rows_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName("Acquisition");
  if (!sheet) throw new Error("Run setupTracker first.");
  const values = sheet.getDataRange().getValues(),
    headers = values[0];
  if (!ACQ_HEADERS.every((h) => headers.includes(h)))
    throw new Error(
      "Run setupTracker to add operational columns without replacing your rows.",
    );
  return {
    sheet,
    headers,
    rows: values.slice(1).map((cells, i) => ({
      number: i + 2,
      data: Object.fromEntries(headers.map((h, n) => [h, cells[n]])),
    })),
  };
}
function write_(table, row, updates) {
  Object.keys(updates).forEach((h) => {
    table.sheet
      .getRange(row.number, table.headers.indexOf(h) + 1)
      .setValue(updates[h]);
    row.data[h] = updates[h];
  });
  SpreadsheetApp.flush();
}
function true_(value) {
  return value === true || String(value).toUpperCase() === "TRUE";
}
function email_(value) {
  const email = String(value || "")
    .trim()
    .toLowerCase();
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(
    email,
  )
    ? email
    : "";
}
function host_(value) {
  const match = String(value || "")
    .trim()
    .match(/^https?:\/\/([^/?#:@]+)(?:[/?#]|$)/i);
  return match ? match[1].toLowerCase().replace(/^www\./, "") : "";
}
function subject_(value) {
  let text = String(value || "").replace(
    /=\?utf-8\?([bq])\?([^?]+)\?=/gi,
    (_all, encoding, data) => {
      try {
        return encoding.toLowerCase() === "b"
          ? Utilities.newBlob(Utilities.base64Decode(data)).getDataAsString(
              "UTF-8",
            )
          : decodeURIComponent(
              data.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, "%$1"),
            );
      } catch (_error) {
        return _all;
      }
    },
  );
  return text
    .replace(/^(?:(?:re|fw|fwd):\s*)+/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC")
    .toLowerCase();
}
function headers_(message) {
  const out = {};
  ((message.payload || {}).headers || []).forEach(
    (h) => (out[h.name.toLowerCase()] = h.value),
  );
  return out;
}
function addresses_(value) {
  return (
    String(value || "").match(
      /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi,
    ) || []
  ).map((v) => v.toLowerCase());
}
function date_(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}
function stamp_() {
  return new Date().toISOString();
}
function op_(campaign, row, email) {
  const source = [
    campaign,
    String(row["Prospect ID"]),
    host_(row.Website) || email,
    email,
    "initial",
  ].join("|");
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, source)
    .map((n) => ("0" + ((n + 256) % 256).toString(16)).slice(-2))
    .join("")
    .slice(0, 24);
}
function afterDay_(value) {
  const date = date_(value);
  return date ? Utilities.formatDate(date, "UTC", "yyyy/MM/dd") : "1970/01/01";
}
function nextWeekday_(date, count) {
  const day = Utilities.formatDate(date, "Asia/Manila", "yyyy-MM-dd");
  const cursor = new Date(day + "T12:00:00Z");
  while (count > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor.getUTCDay() !== 0 && cursor.getUTCDay() !== 6) count--;
  }
  return cursor.toISOString().slice(0, 10);
}
function mime_(from, to, name, subject, body, operation) {
  if (/[\r\n]/.test(subject) || !email_(from) || !email_(to))
    throw new Error("Invalid mail headers; no draft created.");
  const encoded = (value) =>
    Utilities.base64Encode(Utilities.newBlob(value).getBytes());
  const message = [
    "From: =?UTF-8?B?" + encoded(name) + "?= <" + from + ">",
    "To: " + to,
    "Subject: =?UTF-8?B?" + encoded(subject) + "?=",
    "Message-ID: <acq-" + operation + "@drafts.invalid>",
    "X-Acquisition-Operation: " + operation,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    "" +
      encoded(body)
        .match(/.{1,76}/g)
        .join("\r\n"),
  ].join("\r\n");
  return Utilities.base64EncodeWebSafe(
    Utilities.newBlob(message).getBytes(),
  ).replace(/=+$/, "");
}
function locked_(work) {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(1000))
    throw new Error("Another run is active. Try again after it finishes.");
  try {
    return work();
  } finally {
    lock.releaseLock();
  }
}
function prepareApprovedDrafts() {
  return locked_(() => {
    const cfg = config_(),
      table = rows_(),
      profile = Gmail.Users.getProfile("me"),
      self = email_(profile.emailAddress);
    if (!self) throw new Error("Could not verify the connected Gmail account.");
    const properties = PropertiesService.getDocumentProperties();
    const key =
      "DRAFT_ATTEMPTS_" +
      Utilities.formatDate(new Date(), "Asia/Manila", "yyyy-MM-dd");
    let attempts = Number(properties.getProperty(key) || 0),
      created = 0,
      skipped = 0;
    const occupiedEmails = new Set(),
      occupiedHosts = new Set();
    table.rows.forEach((r) => {
      if (
        r.data["Operation ID"] ||
        r.data["Gmail draft ID"] ||
        r.data["Last contacted"] ||
        ACQ_STOP.includes(String(r.data.Status).toUpperCase())
      ) {
        const e = email_(r.data.Contact),
          h = host_(r.data.Website);
        if (e) occupiedEmails.add(e);
        if (h) occupiedHosts.add(h);
      }
    });
    for (const row of table.rows) {
      if (attempts >= cfg.cap) break;
      const r = row.data,
        status = String(r.Status || "").toUpperCase(),
        email = email_(r.Contact),
        host = host_(r.Website);
      if (
        !true_(r["Review approved"]) ||
        ![
          "VERIFIED_DEMAND",
          "VERIFIED_CONTACT",
          "VERIFIED_PUBLIC_REQUEST",
        ].includes(String(r.Verification)) ||
        !["VERIFIED_NOT_CONTACTED", "READY_FOR_REVIEW"].includes(status) ||
        !email ||
        !/^https:\/\//i.test(String(r["Contact source"]))
      ) {
        skipped++;
        continue;
      }
      if (
        r["Operation ID"] ||
        r["Gmail draft ID"] ||
        r["Last contacted"] ||
        occupiedEmails.has(email) ||
        (host && occupiedHosts.has(host))
      ) {
        skipped++;
        continue;
      }
      const subject = String(r.Subject || "").trim();
      const body = String(r["Draft message"] || "")
        .replace(/\[Your name\]/g, cfg.name)
        .trim();
      if (
        !subject ||
        !body ||
        /[\r\n]/.test(subject) ||
        /\[(?:your|agency|recipient|name)[^\]]*\]/i.test(subject + " " + body)
      ) {
        write_(table, row, {
          Status: "NEEDS_REVIEW",
          Notes:
            "Resolve invalid headers or draft placeholders before approving.",
        });
        continue;
      }
      const existing = Gmail.Users.Messages.list("me", {
        q: "in:sent to:(" + email + ")",
        maxResults: 1,
      });
      if ((existing.messages || []).length) {
        write_(table, row, {
          Status: "EXISTING_CONTACT_REVIEW",
          Notes:
            "Sent-mail history exists for this contact. Review it manually before any outreach.",
        });
        continue;
      }
      const operation = op_(cfg.campaign, r, email),
        at = stamp_();
      // Reserve durably before the remote operation. An uncertain result is never retried blindly.
      write_(table, row, {
        "Operation ID": operation,
        "Draft created": at,
        Status: "DRAFT_PENDING",
      });
      attempts++;
      properties.setProperty(key, String(attempts));
      occupiedEmails.add(email);
      if (host) occupiedHosts.add(host);
      try {
        const draft = Gmail.Users.Drafts.create(
          {
            message: {
              raw: mime_(self, email, cfg.name, subject, body, operation),
            },
          },
          "me",
        );
        if (!draft.id) throw new Error("Uncertain draft result");
        write_(table, row, {
          "Gmail draft ID": draft.id,
          "Thread ID": (draft.message || {}).threadId || "",
          Status: "DRAFT_CREATED",
        });
        created++;
      } catch (_error) {
        write_(table, row, {
          Status: "DRAFT_PENDING",
          Notes:
            "Draft result is uncertain. Reconcile or inspect Gmail; do not clear the operation ID or retry blindly.",
        });
      }
    }
    SpreadsheetApp.getActive().toast(
      created +
        " review drafts created; " +
        skipped +
        " rows skipped. Nothing sent. Daily cap counts attempts.",
    );
    return created;
  });
}
function findSent_(row) {
  const r = row.data,
    email = email_(r.Contact),
    created = date_(r["Draft created"] || r["Last contacted"]);
  if (!email || !created) return null;
  const result = Gmail.Users.Messages.list("me", {
    q: "in:sent to:(" + email + ") after:" + afterDay_(created),
    maxResults: 20,
  });
  const matches = (result.messages || [])
    .map((m) =>
      Gmail.Users.Messages.get("me", m.id, {
        format: "metadata",
        metadataHeaders: ["To", "Subject", "Message-ID", "From"],
      }),
    )
    .filter((m) => {
      const h = headers_(m);
      return (
        (m.labelIds || []).includes("SENT") &&
        Number(m.internalDate) >= created.getTime() &&
        addresses_(h.to).includes(email) &&
        subject_(h.subject) === subject_(r.Subject)
      );
    });
  return (
    matches.sort(
      (a, b) => Number(a.internalDate) - Number(b.internalDate),
    )[0] || null
  );
}
function replied_(row, self) {
  const r = row.data,
    sent = date_(r["Last contacted"]);
  if (!sent) return false;
  if (r["Thread ID"]) {
    const thread = Gmail.Users.Threads.get("me", String(r["Thread ID"]), {
      format: "metadata",
      metadataHeaders: ["From", "To", "Subject"],
    });
    if (
      (thread.messages || []).some((m) => {
        const labels = m.labelIds || [],
          from = addresses_(headers_(m).from);
        return (
          Number(m.internalDate) >= sent.getTime() &&
          !labels.includes("DRAFT") &&
          !labels.includes("SENT") &&
          from.some((e) => e !== self)
        );
      })
    )
      return true;
  }
  const email = email_(r.Contact);
  if (!email) return false;
  const found = Gmail.Users.Messages.list("me", {
    q: "from:(" + email + ") after:" + afterDay_(sent),
    maxResults: 20,
  });
  return (found.messages || [])
    .map((m) =>
      Gmail.Users.Messages.get("me", m.id, {
        format: "metadata",
        metadataHeaders: ["From"],
      }),
    )
    .some(
      (m) =>
        Number(m.internalDate) >= sent.getTime() &&
        !(m.labelIds || []).includes("DRAFT") &&
        !(m.labelIds || []).includes("SENT") &&
        addresses_(headers_(m).from).includes(email),
    );
}
function syncContactAndReplies() {
  return locked_(() => {
    const cfg = config_(),
      table = rows_(),
      self = email_(Gmail.Users.getProfile("me").emailAddress);
    let contacted = 0,
      replies = 0,
      checked = 0;
    if (!self) throw new Error("Could not verify the connected Gmail account.");
    const cursorStore = PropertiesService.getDocumentProperties();
    const offset =
      Number(cursorStore.getProperty("SYNC_CURSOR") || 0) %
      Math.max(1, table.rows.length);
    const ordered = table.rows
      .slice(offset)
      .concat(table.rows.slice(0, offset));
    let traversed = 0;
    for (const row of ordered) {
      traversed++;
      const r = row.data,
        status = String(r.Status || "").toUpperCase();
      if (ACQ_STOP.includes(status)) {
        if (r["Next follow-up"]) write_(table, row, { "Next follow-up": "" });
        continue;
      }
      if (checked >= 20) break;
      if (!r["Draft created"] && !r["Last contacted"]) continue;
      checked++;
      try {
        if (!r["Last contacted"]) {
          const sent = findSent_(row);
          if (sent) {
            const at = new Date(Number(sent.internalDate));
            write_(table, row, {
              Status: "CONTACTED",
              "Last contacted": at.toISOString(),
              "Thread ID": sent.threadId,
              "Sent message ID": sent.id,
              "Next follow-up": nextWeekday_(at, cfg.weekdays),
            });
            contacted++;
          }
        }
        if (r["Last contacted"] && replied_(row, self)) {
          write_(table, row, {
            Status: "REPLIED",
            "Reply detected": stamp_(),
            "Next follow-up": "",
            "Review approved": false,
          });
          replies++;
        }
        write_(table, row, { "Reply checked": stamp_() });
      } catch (_error) {
        write_(table, row, {
          "Next follow-up": "",
          Notes:
            "Mailbox check failed or was incomplete. Follow-up reminders paused; inspect Gmail manually.",
        });
      }
    }
    cursorStore.setProperty(
      "SYNC_CURSOR",
      String(
        (offset + Math.max(1, traversed - 1)) % Math.max(1, table.rows.length),
      ),
    );
    SpreadsheetApp.getActive().toast(
      contacted +
        " manual sends found; " +
        replies +
        " replies found. Reply/decline rows have no follow-up reminders.",
    );
    return { contacted, replies };
  });
}
function reconcilePendingDrafts() {
  return locked_(() => {
    config_();
    const table = rows_();
    let fixed = 0;
    const pending = table.rows.filter(
      (r) => r.data.Status === "DRAFT_PENDING" && r.data["Operation ID"],
    );
    if (!pending.length) return 0;
    const listed = Gmail.Users.Drafts.list("me", { maxResults: 25 }),
      byOperation = new Map();
    for (const brief of (listed.drafts || []).slice(0, 25)) {
      const draft = Gmail.Users.Drafts.get("me", brief.id, { format: "full" }),
        h = headers_(draft.message || {}),
        operation = h["x-acquisition-operation"];
      if (operation) {
        const items = byOperation.get(operation) || [];
        items.push({ draft, headers: h });
        byOperation.set(operation, items);
      }
    }
    for (const row of pending.slice(0, 5)) {
      const r = row.data,
        operation = String(r["Operation ID"]);
      const matches = (byOperation.get(operation) || []).filter(
        (item) =>
          addresses_(item.headers.to).includes(email_(r.Contact)) &&
          subject_(item.headers.subject) === subject_(r.Subject),
      );
      if (matches.length === 1) {
        const match = matches[0].draft;
        write_(table, row, {
          "Gmail draft ID": match.id,
          "Thread ID": (match.message || {}).threadId || "",
          Status: "DRAFT_CREATED",
        });
        fixed++;
      }
    }
    SpreadsheetApp.getActive().toast(
      fixed +
        " draft IDs reconciled. Unresolved rows remain pending; no new drafts created.",
    );
    return fixed;
  });
}
function showDueFollowups() {
  const table = rows_(),
    today = Utilities.formatDate(new Date(), "Asia/Manila", "yyyy-MM-dd");
  const due = table.rows.filter(
    (r) =>
      r.data.Status === "CONTACTED" &&
      date_(r.data["Reply checked"]) &&
      Utilities.formatDate(
        date_(r.data["Reply checked"]),
        "Asia/Manila",
        "yyyy-MM-dd",
      ) === today &&
      r.data["Next follow-up"] &&
      date_(r.data["Next follow-up"]) &&
      Utilities.formatDate(
        date_(r.data["Next follow-up"]),
        "Asia/Manila",
        "yyyy-MM-dd",
      ) <= today,
  );
  SpreadsheetApp.getActive().toast(
    due.length +
      " follow-ups are due for manual review. Check replies again immediately before sending. No follow-up messages are generated or sent.",
  );
  return due.length;
}
