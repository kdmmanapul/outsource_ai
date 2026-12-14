"use client";
import { useState } from "react";
import {
  opportunityEngagement,
  agencyServices,
  agencyServiceLabels,
  opportunityServices,
  discoveryResponseSchema,
  filterOpportunities,
  freshnessFilters,
  freshnessLabels,
  opportunityAge,
  type Freshness,
} from "@outreach/core";
import { sourceNames, researchDirectories, redditCommunities } from "./catalog";
import { ResearchImportButton } from "../dashboard/research-import";
import s from "./discovery.module.css";

type Result = ReturnType<typeof discoveryResponseSchema.parse>;
export function Discovery() {
  const [result, setResult] = useState<Result | null>(null);
  const [age, setAge] = useState<Freshness>("fresh");
  const [source, setSource] = useState("all");
  const [kind, setKind] = useState("all");
  const [engagement, setEngagement] = useState("all");
  const [service, setService] = useState("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(new Date().toISOString());
  async function load() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/discovery");
      if (!response.ok) throw new Error("Discovery could not be loaded.");
      setResult(discoveryResponseSchema.parse(await response.json()));
      setNow(new Date().toISOString());
    } catch {
      setError(
        "Could not load opportunities. Try again; existing results have been kept.",
      );
    } finally {
      setBusy(false);
    }
  }
  const visible = filterOpportunities(result?.opportunities ?? [], {
    age,
    source,
    query,
    now,
    kind,
    service,
    engagement,
  });
  return (
    <div className={s.discovery}>
      <header>
        <h1>Find a fresh opportunity.</h1>
        <p>
          Browse client projects, contracts and employment. Review the original
          listing before saving or contacting anyone.
        </p>
        <button onClick={load} disabled={busy}>
          {busy ? "Checking sources…" : "Find opportunities"}
        </button>
        <p>
          Filter by work type, service, source and posting age. Open the
          original listing to check requirements and availability.
        </p>
      </header>
      {error && <p role="alert">{error}</p>}
      {result && (
        <details aria-label="Source health">
          <summary>
            Source status ·{" "}
            {result.sources.filter((item) => item.status === "ok").length}{" "}
            loaded ·{" "}
            {
              result.sources.filter((item) => item.status === "rate_limited")
                .length
            }{" "}
            rate limited ·{" "}
            {
              result.sources.filter((item) => item.status === "unavailable")
                .length
            }{" "}
            unavailable ·{" "}
            {
              result.sources.filter((item) => item.status === "setup_required")
                .length
            }{" "}
            need setup
          </summary>
          <p>
            Last checked: {result.fetchedAt}. Listing age uses the original
            posting date, never the import date.
          </p>
          <ul>
            {result.sources.map((item) => (
              <li key={item.id}>
                {sourceNames[item.id]} ·{" "}
                {item.status === "ok"
                  ? "Loaded"
                  : item.status === "rate_limited"
                    ? "Rate limited"
                    : item.status === "setup_required"
                      ? "Setup required"
                      : "Unavailable"}{" "}
                — {item.message}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className={s.filters}>
        <label>
          Work type
          <select
            aria-label="Filter by work type"
            value={engagement}
            onChange={(event) => setEngagement(event.target.value)}
          >
            <option value="all">All work types</option>
            <option value="employment">Employment</option>
            <option value="contract">Contract / freelance</option>
            <option value="project">Client projects</option>
            <option value="unknown">Unspecified work type</option>
          </select>
        </label>
        <label>
          Opportunity type
          <select
            aria-label="Filter by opportunity type"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="clients">Client requests & potential clients</option>
            <option value="project request">Explicit project requests</option>
            <option value="potential client">Potential client signals</option>
            <option value="remote job">Job listings</option>
            <option value="all">All opportunities</option>
          </select>
        </label>
        <label>
          Kodastra service
          <select
            aria-label="Filter by Kodastra service"
            value={service}
            onChange={(event) => setService(event.target.value)}
          >
            <option value="all">All agency services</option>
            {agencyServices.map((value) => (
              <option key={value} value={value}>
                {agencyServiceLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Freshness
          <select
            aria-label="Filter by freshness"
            value={age}
            onChange={(event) => {
              setAge(event.target.value as Freshness);
              setNow(new Date().toISOString());
            }}
          >
            {freshnessFilters.map((value) => (
              <option key={value} value={value}>
                {freshnessLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Source
          <select
            aria-label="Filter by discovery source"
            value={source}
            onChange={(event) => setSource(event.target.value)}
          >
            <option value="all">All connected feeds</option>
            {Object.entries(sourceNames).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Keywords
          <input
            aria-label="Search opportunities"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="AI agent, Flutter, SaaS MVP, Shopify…"
          />
        </label>
      </div>
      <p>
        Fresh means posted less than 72 hours ago. Unknown or future dates stay
        in Unknown date. Low competition, budget, and buyer identity are not
        verified. Service labels and buyer-intent signals use keyword rules, not
        a confirmed purchase request.
      </p>
      <p role="status">
        {result
          ? `${visible.length} matching opportunities`
          : "Choose Find opportunities to check the feeds."}
      </p>
      {result && !visible.length && (
        <p>
          No matches in the loaded results. Try another age or keyword;
          unavailable feeds are not evidence that no opportunities exist.
        </p>
      )}
      <div className={s.cards}>
        {visible.map((item) => (
          <article key={item.id}>
            <small>
              {sourceNames[item.source]} · {item.kind} ·{" "}
              {opportunityEngagement(item)} ·{" "}
              {freshnessLabels[opportunityAge(item.publishedAt, now)]}
            </small>
            <h2>
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.title}
              </a>
            </h2>
            <p>
              {opportunityServices(item.title, item.summary)
                .map((value) => agencyServiceLabels[value])
                .join(" · ") || "Service needs review"}
            </p>
            <p>{item.buyer}</p>
            <p>
              Posted: {item.publishedAt ?? "Unknown"}
              {item.datePrecision === "date"
                ? " (date only; exact time unknown)"
                : ""}
            </p>
            <p>
              Agency eligibility has not been verified. Employment and contract
              listings do not automatically permit agency applicants.
            </p>
            <p className={s.summary}>{item.summary}</p>
            <ResearchImportButton
              lead={{
                name: item.buyer || "Unknown buyer",
                business: item.title,
                request: item.summary || item.title,
                url: item.url,
                verification: `Discovered through ${sourceNames[item.source]}. Original post date: ${item.publishedAt ?? "unknown"}. Buyer, budget and availability require verification.`,
                publishedBudget: "Not verified",
                publishedAt: item.publishedAt,
                discovered: true,
              }}
            />
          </article>
        ))}
      </div>
      <section aria-label="Monitored communities">
        <h2>Business-owner and specialist communities</h2>
        <p>
          Checks public recent posts for explicit hiring and possible paid-help
          signals. General advice and seller posts are excluded where detected.
          Results require review.
        </p>
        <div className={s.cards}>
          {Object.entries(redditCommunities).map(([id, name]) => (
            <article key={id}>
              <a
                href={`https://www.reddit.com/r/${name}/new/`}
                target="_blank"
                rel="noreferrer"
              >
                r/{name}
              </a>
            </article>
          ))}
        </div>
      </section>
      <section aria-label="Opportunity sources">
        <h2>Go where the request is.</h2>
        <p>
          These are search starting points, not scraped results. Prioritize
          specific briefs and recent posts; check competition on each original
          listing. Directories identify companies to research, not verified
          buyers. Forum adapters read public JSON where available; unavailable
          or private sources stay manual.
        </p>
        <div className={s.cards}>
          {researchDirectories.map((item) => (
            <article key={item.name}>
              <h3>
                <a href={item.url} target="_blank" rel="noreferrer">
                  {item.name}
                </a>
              </h3>
              <p>{item.note}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
