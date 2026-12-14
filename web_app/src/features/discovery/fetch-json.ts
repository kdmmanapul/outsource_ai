import "server-only";
import { Agent, get } from "node:https";
import { lookup } from "node:dns";
import { BlockList } from "node:net";
import { sourceUrls } from "./catalog";
import type { DiscoverySourceId } from "@outreach/core";

const blocked = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(ip, bits, "ipv4");
// Fixed source URLs only. Direct connections pin a checked public IPv4 address;
// configured HTTPS proxies resolve/enforce destinations on the proxy side.
const trustedProxyHosts = new Set(
  [
    process.env.HTTPS_PROXY,
    process.env.https_proxy,
    process.env.HTTP_PROXY,
    process.env.http_proxy,
  ].flatMap((value) => {
    try {
      return value ? [new URL(value).hostname] : [];
    } catch {
      return [];
    }
  }),
);
const agent = new Agent({
  proxyEnv: process.env,
  family: 4,
  autoSelectFamily: false,
  lookup(hostname, _options, callback) {
    lookup(hostname, { family: 4 }, (error, address) => {
      if (error) return callback(error, "", 4);
      if (!trustedProxyHosts.has(hostname) && blocked.check(address, "ipv4"))
        return callback(new Error("Non-public source address"), "", 4);
      callback(null, address, 4);
    });
  },
});
export class SourceHttpError extends Error {
  constructor(
    public statusCode: number,
    public retryAt?: string,
  ) {
    super(`Source HTTP ${statusCode}`);
  }
}
const hostCooldowns = new Map<string, number>();
export function sourceRetryAt(
  retryAfter: string | undefined,
  now = Date.now(),
): number {
  if (retryAfter && /^\d+$/.test(retryAfter)) {
    const until = now + Math.max(1, Number(retryAfter)) * 1000;
    return Number.isFinite(until) && until <= 8.64e15
      ? until
      : now + 15 * 60_000;
  }
  const parsed = retryAfter ? Date.parse(retryAfter) : NaN;
  return Number.isFinite(parsed) && parsed > now ? parsed : now + 15 * 60_000;
}
export function fetchSourceJson(source: DiscoverySourceId): Promise<unknown> {
  const host = new URL(sourceUrls[source]).hostname;
  const cooldown = hostCooldowns.get(host) ?? 0;
  if (cooldown > Date.now())
    return Promise.reject(
      new SourceHttpError(429, new Date(cooldown).toISOString()),
    );
  const html = source.startsWith("linkedin-") || source === "peopleperhour";
  return new Promise((resolve, reject) => {
    const request = get(
      sourceUrls[source],
      {
        agent,
        signal: AbortSignal.timeout(12000),
        headers: {
          Accept: html ? "text/html" : "application/json",
          "Accept-Encoding": "identity",
          "User-Agent": "OutreachAI-opportunity-reader/1.0",
        },
      },
      (response) => {
        if (response.statusCode === 429) {
          const until = sourceRetryAt(response.headers["retry-after"]);
          hostCooldowns.set(host, until);
          response.destroy();
          reject(new SourceHttpError(429, new Date(until).toISOString()));
          return;
        }
        if (response.statusCode === 401 || response.statusCode === 403) {
          response.destroy();
          reject(new SourceHttpError(response.statusCode));
          return;
        }
        if (
          response.statusCode !== 200 ||
          !(
            html
              ? /^text\/html(?:;|$)/i
              : /^application\/(?:[\w.+-]+\+)?json(?:;|$)/i
          ).test(response.headers["content-type"] ?? "")
        ) {
          response.destroy();
          reject(new Error("Source unavailable or non-JSON response"));
          return;
        }
        // Redirects are never followed and compressed responses are not decoded.
        if (
          response.headers["content-encoding"] &&
          response.headers["content-encoding"] !== "identity"
        ) {
          response.destroy();
          reject(new Error("Unexpected content encoding"));
          return;
        }
        let size = 0;
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 2_000_000)
            response.destroy(new Error("Source response exceeds size limit"));
          else chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => {
          try {
            const body = Buffer.concat(chunks).toString("utf8");
            resolve(html ? body : JSON.parse(body));
          } catch {
            reject(new Error("Invalid source JSON"));
          }
        });
      },
    );
    request.on("error", reject);
  });
}
