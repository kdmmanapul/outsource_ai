import { describe, it, expect } from "vitest";
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";

function fixture(overrides = {}) {
  const headers = [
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
  const base = {
    Agency: "Fictional Agency",
    Website: "https://agency.example.test",
    Country: "Australia",
    Contact: "business@agency.example.test",
    "Contact source": "https://agency.example.test/contact",
    "Demand evidence": "Fictional contractor request",
    "Evidence URL": "https://agency.example.test/careers",
    "Research date": "2026-12-18",
    Subject: "A small web milestone",
    "Draft message":
      "Hi, I am an independent Philippines-based developer.\n[Your name]",
    Status: "VERIFIED_NOT_CONTACTED",
    "Prospect ID": "AU-001",
    Verification: "VERIFIED_DEMAND",
    "Review approved": true,
    ...overrides,
  };
  class Sheet {
    constructor(data) {
      this.data = data;
    }
    getDataRange() {
      return { getValues: () => this.data.map((row) => row.slice()) };
    }
    getLastRow() {
      return this.data.length;
    }
    getLastColumn() {
      return this.data[0]?.length || 0;
    }
    setFrozenRows() {}
    getRange(row, col, rows = 1, cols = 1) {
      return {
        getValues: () =>
          Array.from({ length: rows }, (_, i) =>
            Array.from(
              { length: cols },
              (_, j) => this.data[row - 1 + i]?.[col - 1 + j] ?? "",
            ),
          ),
        setValue: (value) => {
          this.data[row - 1] ??= [];
          this.data[row - 1][col - 1] = value;
        },
        setValues: (values) =>
          values.forEach((r, i) =>
            r.forEach((v, j) => {
              this.data[row - 1 + i] ??= [];
              this.data[row - 1 + i][col - 1 + j] = v;
            }),
          ),
      };
    }
  }
  const acquisition = new Sheet([headers, headers.map((h) => base[h] ?? "")]);
  const settings = new Sheet([
    ["Setting", "Value"],
    ["Sender name", "Test Operator"],
    ["Campaign ID", "test"],
    ["Daily draft cap", 5],
    ["Quota reviewed", true],
    ["Follow-up weekdays", 5],
  ]);
  const sheets = { Acquisition: acquisition, Settings: settings },
    properties = new Map(),
    drafts = [],
    messages = new Map();
  let creates = 0,
    locked = false,
    failAfterCreate = false,
    sent = [],
    incoming = [],
    threadMessages = [];
  const book = {
    getSheetByName: (name) => sheets[name],
    insertSheet: (name) => (sheets[name] = new Sheet([])),
    toast: () => {},
  };
  const context = {
    Date,
    Set,
    Object,
    String,
    Number,
    Math,
    Error,
    RegExp,
    decodeURIComponent,
    SpreadsheetApp: { getActive: () => book, flush: () => {} },
    PropertiesService: {
      getDocumentProperties: () => ({
        getProperty: (key) => properties.get(key) || null,
        setProperty: (key, value) => properties.set(key, value),
      }),
    },
    LockService: {
      getDocumentLock: () => ({
        tryLock: () => {
          if (locked) return false;
          locked = true;
          return true;
        },
        releaseLock: () => {
          locked = false;
        },
      }),
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: "sha256" },
      computeDigest: (_algo, value) =>
        Array.from(crypto.createHash("sha256").update(value).digest()),
      newBlob: (value) => ({
        getBytes: () =>
          Array.from(
            typeof value === "string" ? Buffer.from(value) : Buffer.from(value),
          ),
        getDataAsString: () => Buffer.from(value).toString("utf8"),
      }),
      base64Encode: (value) => Buffer.from(value).toString("base64"),
      base64Decode: (value) => Array.from(Buffer.from(value, "base64")),
      base64EncodeWebSafe: (value) => Buffer.from(value).toString("base64url"),
      formatDate: (date, tz, format) => {
        const parts = Object.fromEntries(
          new Intl.DateTimeFormat("en-CA", {
            timeZone: tz,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          })
            .formatToParts(date)
            .map((p) => [p.type, p.value]),
        );
        return [parts.year, parts.month, parts.day].join(
          format.includes("/") ? "/" : "-",
        );
      },
    },
    Gmail: {
      Users: {
        getProfile: () => ({ emailAddress: "operator@example.test" }),
        Drafts: {
          create: (payload) => {
            creates++;
            const raw = Buffer.from(payload.message.raw, "base64url").toString(
              "utf8",
            );
            const parsed = raw
              .split("\r\n\r\n")[0]
              .split("\r\n")
              .map((line) => {
                const at = line.indexOf(":");
                return {
                  name: line.slice(0, at),
                  value: line.slice(at + 1).trim(),
                };
              });
            const draft = {
              id: "draft-" + creates,
              message: {
                id: "message-" + creates,
                threadId: "thread-" + creates,
                payload: { headers: parsed },
              },
            };
            drafts.push(draft);
            if (failAfterCreate) throw new Error("uncertain");
            return draft;
          },
          list: () => ({ drafts }),
          get: (_who, id) => drafts.find((d) => d.id === id),
        },
        Messages: {
          list: (_who, args) => ({
            messages: args.q.startsWith("in:sent") ? sent : incoming,
          }),
          get: (_who, id) => messages.get(id),
        },
        Threads: { get: () => ({ messages: threadMessages }) },
      },
    },
  };
  vm.createContext(context);
  new vm.Script(
    fs.readFileSync(
      new URL("./gmail-acquisition/Code.gs", import.meta.url),
      "utf8",
    ),
  ).runInContext(context);
  return {
    context,
    headers,
    acquisition,
    settings,
    drafts,
    messages,
    properties,
    row: () =>
      Object.fromEntries(headers.map((h, i) => [h, acquisition.data[1][i]])),
    set: (field, value) => {
      acquisition.data[1][headers.indexOf(field)] = value;
    },
    creates: () => creates,
    fail: () => {
      failAfterCreate = true;
    },
    setSent: (items) => {
      sent = items;
    },
    setIncoming: (items) => {
      incoming = items;
    },
    setThread: (items) => {
      threadMessages = items;
    },
  };
}
describe("draft-only personal Gmail workflow", () => {
  it("creates one approved draft, preserves recipient and never marks it contacted until sent", () => {
    const f = fixture();
    expect(f.context.prepareApprovedDrafts()).toBe(1);
    expect(f.creates()).toBe(1);
    expect(f.row().Status).toBe("DRAFT_CREATED");
    expect(f.row()["Last contacted"]).toBe("");
    f.context.prepareApprovedDrafts();
    expect(f.creates()).toBe(1);
    expect(
      f.drafts[0].message.payload.headers.find((h) => h.name === "To").value,
    ).toBe("business@agency.example.test");
  });
  it("blocks unverified, unapproved and stopped rows", () => {
    for (const overrides of [
      { Verification: "UNVERIFIED_CANDIDATE" },
      { "Review approved": false },
      { Status: "DECLINED" },
      { Status: "REPLIED" },
      { Contact: "Contact form only" },
      { "Contact source": "http://agency.example.test/contact" },
    ]) {
      const f = fixture(overrides);
      f.context.prepareApprovedDrafts();
      expect(f.creates()).toBe(0);
    }
  });
  it("prevents duplicate contacts or agency domains across rows", () => {
    const f = fixture();
    const second = {
      ...f.row(),
      Contact: "other@agency.example.test",
      Website: "http://www.agency.example.test/work",
      "Prospect ID": "AU-002",
    };
    f.acquisition.data.push(f.headers.map((h) => second[h] ?? ""));
    f.context.prepareApprovedDrafts();
    expect(f.creates()).toBe(1);
  });
  it("reserves uncertain operations and reconciles instead of creating a duplicate", () => {
    const f = fixture();
    f.fail();
    f.context.prepareApprovedDrafts();
    expect(f.row().Status).toBe("DRAFT_PENDING");
    f.context.prepareApprovedDrafts();
    expect(f.creates()).toBe(1);
    expect(f.context.reconcilePendingDrafts()).toBe(1);
    expect(f.row().Status).toBe("DRAFT_CREATED");
  });
  it("requires quota review and caps repeated daily draft attempts", () => {
    const f = fixture();
    f.settings.data[4][1] = false;
    expect(() => f.context.prepareApprovedDrafts()).toThrow("Quota");
    f.settings.data[4][1] = true;
    const key =
      "DRAFT_ATTEMPTS_" +
      f.context.Utilities.formatDate(new Date(), "Asia/Manila", "yyyy-MM-dd");
    f.properties.set(key, "5");
    f.context.prepareApprovedDrafts();
    expect(f.creates()).toBe(0);
  });
  it("recognizes a manually sent matching draft and stops follow-ups on any thread reply", () => {
    const f = fixture();
    f.context.prepareApprovedDrafts();
    const at = Date.parse(f.row()["Draft created"]) + 1000;
    const sent = {
      id: "sent1",
      threadId: "thread1",
      internalDate: String(at),
      labelIds: ["SENT"],
      payload: {
        headers: [
          { name: "To", value: "business@agency.example.test" },
          {
            name: "Subject",
            value:
              "=?UTF-8?B?" +
              Buffer.from("A small web milestone").toString("base64") +
              "?=",
          },
        ],
      },
    };
    f.messages.set("sent1", sent);
    f.setSent([{ id: "sent1" }]);
    f.setThread([
      {
        id: "reply",
        internalDate: String(at + 1000),
        labelIds: ["INBOX"],
        payload: {
          headers: [{ name: "From", value: "colleague@agency.example.test" }],
        },
      },
    ]);
    const result = f.context.syncContactAndReplies();
    expect(result.contacted).toBe(1);
    expect(result.replies).toBe(1);
    expect(f.row().Status).toBe("REPLIED");
    expect(f.row()["Next follow-up"]).toBe("");
    expect(f.row()["Review approved"]).toBe(false);
  });
  it("detects same-contact replies in a new thread and clears declined reminders", () => {
    const at = new Date(Date.now() - 3600000).toISOString();
    const f = fixture({
      Status: "CONTACTED",
      "Last contacted": at,
      "Next follow-up": "2026-12-31",
    });
    f.setIncoming([{ id: "in1" }]);
    f.messages.set("in1", {
      internalDate: String(Date.parse(at) + 1000),
      labelIds: ["INBOX"],
      payload: {
        headers: [{ name: "From", value: "business@agency.example.test" }],
      },
    });
    f.context.syncContactAndReplies();
    expect(f.row().Status).toBe("REPLIED");
    const d = fixture({ Status: "DECLINED", "Next follow-up": "2026-12-31" });
    d.context.syncContactAndReplies();
    expect(d.row()["Next follow-up"]).toBe("");
  });
  it("does not confuse an unrelated sent message with the drafted subject", () => {
    const f = fixture();
    f.context.prepareApprovedDrafts();
    f.setSent([{ id: "other" }]);
    f.messages.set("other", {
      id: "other",
      internalDate: String(Date.now() + 1000),
      labelIds: ["SENT"],
      payload: {
        headers: [
          { name: "To", value: "business@agency.example.test" },
          { name: "Subject", value: "Something else" },
        ],
      },
    });
    f.context.syncContactAndReplies();
    expect(f.row().Status).toBe("DRAFT_CREATED");
    expect(f.row()["Last contacted"]).toBe("");
  });
  it("pauses follow-up reminders after mailbox errors and requires a current reply check", () => {
    const f = fixture({
      Status: "CONTACTED",
      "Last contacted": new Date(Date.now() - 86400000).toISOString(),
      "Next follow-up": "2020-01-01",
      "Reply checked": "2020-01-01",
      "Thread ID": "broken",
    });
    f.context.Gmail.Users.Threads.get = () => {
      throw new Error("service unavailable");
    };
    f.context.syncContactAndReplies();
    expect(f.row()["Next follow-up"]).toBe("");
    expect(f.context.showDueFollowups()).toBe(0);
  });
  it("rejects header injection and unresolved identity placeholders", () => {
    const f = fixture({ Subject: "Hello\r\nBcc:bad@example.test" });
    f.context.prepareApprovedDrafts();
    expect(f.row().Status).toBe("NEEDS_REVIEW");
    expect(f.creates()).toBe(0);
    const g = fixture({ "Draft message": "Hi [Recipient name], [Your name]" });
    g.context.prepareApprovedDrafts();
    expect(g.creates()).toBe(0);
    expect(g.row().Status).toBe("NEEDS_REVIEW");
  });
});
