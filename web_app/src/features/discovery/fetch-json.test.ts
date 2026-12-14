import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({
  options: {} as Record<string, unknown>,
  url: "",
  reply: undefined as undefined | ((response: unknown) => void),
}));
vi.mock("server-only", () => ({}));
vi.mock("node:https", async () => {
  const { EventEmitter } = await import("node:events");
  return {
    Agent: class {
      constructor() {}
    },
    get: (
      url: string,
      options: Record<string, unknown>,
      reply: (response: unknown) => void,
    ) => {
      calls.url = url;
      calls.options = options;
      calls.reply = reply;
      return new EventEmitter();
    },
  };
});
import { SourceHttpError, sourceRetryAt, fetchSourceJson } from "./fetch-json";
function response(statusCode = 200, contentType = "application/json") {
  return Object.assign(new EventEmitter(), {
    statusCode,
    headers: { "content-type": contentType },
    destroy: vi.fn(),
  });
}
it("only fetches the fixed source URL with a deadline and bounded JSON decoding", async () => {
  const pending = fetchSourceJson("reddit-forhire");
  expect(calls.url).toBe(
    "https://www.reddit.com/r/forhire/new.json?limit=100&raw_json=1",
  );
  expect(calls.options.signal).toBeInstanceOf(AbortSignal);
  const res = response();
  calls.reply!(res);
  res.emit("data", Buffer.from('{"ok":true}'));
  res.emit("end");
  await expect(pending).resolves.toEqual({ ok: true });
});
it("rejects redirects and HTML instead of following or parsing them", async () => {
  for (const res of [response(302), response(200, "text/html")]) {
    const pending = fetchSourceJson("remotive");
    calls.reply!(res);
    await expect(pending).rejects.toThrow("Source unavailable");
    expect(res.destroy).toHaveBeenCalled();
  }
});
it("destroys oversized responses and rejects malformed JSON", async () => {
  const pending = fetchSourceJson("remotive");
  const res = response();
  calls.reply!(res);
  res.destroy.mockImplementation((error?: unknown) => {
    if (error) res.emit("error", error);
  });
  res.emit("data", Buffer.alloc(2_000_001));
  await expect(pending).rejects.toThrow("size limit");
  const malformed = fetchSourceJson("remotive");
  const other = response();
  calls.reply!(other);
  other.emit("data", Buffer.from("bad"));
  other.emit("end");
  await expect(malformed).rejects.toThrow("Invalid source JSON");
});

it("only LinkedIn readers accept bounded HTML responses", async () => {
  const pending = fetchSourceJson("linkedin-jobs");
  const res = response(200, "text/html; charset=utf-8");
  calls.reply!(res);
  res.emit("data", Buffer.from("<div>public jobs</div>"));
  res.emit("end");
  await expect(pending).resolves.toBe("<div>public jobs</div>");
});

it("honors retry-after and backs off the entire source host", async () => {
  const clock = Date.parse("2026-12-15T00:00:00Z");
  expect(sourceRetryAt("60", clock)).toBe(clock + 60_000);
  expect(sourceRetryAt("Tue, 15 Dec 2026 00:05:00 GMT", clock)).toBe(
    clock + 300_000,
  );
  expect(sourceRetryAt(undefined, clock)).toBe(clock + 900_000);
  expect(sourceRetryAt("9".repeat(1000), clock)).toBe(clock + 900_000);
  const pending = fetchSourceJson("linkedin-jobs");
  const res = response(429);
  Object.assign(res.headers, { "retry-after": "60" });
  calls.reply!(res);
  await expect(pending).rejects.toBeInstanceOf(SourceHttpError);
  const before = calls.url;
  await expect(fetchSourceJson("linkedin-ai")).rejects.toMatchObject({
    statusCode: 429,
  });
  expect(calls.url).toBe(before);
});
