"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Armchair,
  Bookmark,
  Check,
  ChevronDown,
  CircleHelp,
  CalendarDays,
  Columns3,
  Clipboard,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Moon,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Workflow,
  X,
} from "lucide-react";
import s from "./acquisition-preview.module.css";
import { ResearchImportButton } from "./research-import";

type Lead = {
  id: string;
  name: string;
  initials: string;
  business: string;
  source: string;
  budget: string;
  projectBudgetMinor?: number;
  budgetBasis?: "monthly" | "project";
  stated: boolean;
  stage: "Check source" | "Ready to draft" | "Awaiting reply";
  request: string;
  verification: string;
  url: string;
  action: string;
  draft: string;
};

// Conversation-derived examples. Explicit imports create unverified local leads.
const examples: Lead[] = [
  {
    id: "drinks",
    name: "Drinks brand",
    initials: "DB",
    business: "Shopify storefront",
    source: "Reddit",
    budget: "Not stated",
    stated: false,
    stage: "Ready to draft",
    request:
      "Looking for a website designer for a drinks brand. An ecommerce website on Shopify, with a straightforward scope.",
    verification:
      "Original request was read during research. Budget, buyer identity and current availability still need confirmation.",
    url: "https://www.reddit.com/user/FaithlessnessFew7119/comments/1yfd73u/website_designer_needed/",
    action: "Ask about products, launch date and budget.",
    draft:
      "Hi, I saw your request for a Shopify website for your drinks brand. I run Kodastra: https://kodastra.com/.\n\nHow many products are you launching with, which countries will you ship to, and when do you need it live?\n\nWould a $2,000 project budget with 50% to start be within range? I can confirm the scope and timeline after reviewing those details.",
  },
  {
    id: "jennifer",
    name: "Jennifer Martinez",
    initials: "JM",
    business: "Interactive website",
    source: "Freelancehunt",
    budget: "$2,000",
    projectBudgetMinor: 200_000,
    budgetBasis: "project",
    stated: true,
    stage: "Awaiting reply",
    request:
      "Premium Figma-to-code website with React / Next.js, TypeScript and advanced animations. Technical assessment requested.",
    verification:
      "Published $2,000 budget. Research found 126 proposals and a December 17 closing date. Recheck the original; assessment payment is unconfirmed.",
    url: "https://freelancehunt.com/en/project/senior-front-end-engineer-high-end-websites/1667948.html",
    action: "Confirm whether the assessment is a paid milestone.",
    draft:
      "Hi Jennifer, following up on my proposal for your interactive website. Could you confirm whether the Cloudbreak assessment is a paid milestone and how many page templates are in scope? Happy to clarify my approach.",
  },
  {
    id: "wellness",
    name: "Black Is Gold Wellness",
    initials: "BG",
    business: "Wellness ecommerce",
    source: "Facebook",
    budget: "Not stated",
    stated: false,
    stage: "Check source",
    request:
      "A public request feed reports a premium ecommerce website request for Black Is Gold Wellness LLC.",
    verification:
      "Secondary source only. Original Facebook post, date, identity and availability have not been verified. A premium brief does not establish a $2,000 budget.",
    url: "https://www.facebook.com/groups/1777068175904209/posts/4725588124385518/",
    action: "Read the original post before preparing a proposal.",
    draft:
      "Draft after checking the original request, current availability and whether provider responses are welcome.",
  },
  {
    id: "financial",
    name: "Financial advisory platform",
    initials: "FA",
    business: "Business website",
    source: "Contra",
    budget: "$1,000–2,000",
    budgetBasis: "monthly",
    stated: true,
    stage: "Awaiting reply",
    request:
      "Responsive financial-services website focused on clear service pages, trust, performance and maintainable code. Listed as a one-month project.",
    verification:
      "Published range is $1,000–$2,000 per month. Listing dated November 19. Application availability and buyer identity remain unverified.",
    url: "https://contra.com/opportunity/roM2EYBU-website-developer-needed-for-a-modern-financial-services-platform",
    action: "Confirm scope and whether a starting milestone is acceptable.",
    draft:
      "Hi, following up on my proposal for your financial-services website. Could you confirm the required pages and launch date? I can finalize a fixed scope and discuss a 50% starting milestone.",
  },
  {
    id: "kimberly",
    name: "Kimberly Hawkins",
    initials: "KH",
    business: "Website redesign · 2027 services",
    source: "Facebook",
    budget: "Not stated",
    stated: false,
    stage: "Check source",
    request:
      "A public feed reports a website redesign request ahead of new services launching in 2027.",
    verification:
      "Secondary source only. Original post and current availability need checking. Budget and launch date are unconfirmed.",
    url: "https://www.facebook.com/groups/360557353978599/posts/29979780521629557",
    action: "Check the request and ask for the current website.",
    draft: "Draft after verifying the original post and current requirements.",
  },
  {
    id: "mike",
    name: "Mike Gibbs",
    initials: "MG",
    business: "Business website · Buffalo",
    source: "Facebook",
    budget: "Not stated",
    stated: false,
    stage: "Check source",
    request:
      "A public feed reports a request for someone to build a business website in the Buffalo area.",
    verification:
      "Secondary source only. Verify the post, budget and whether remote providers are accepted.",
    url: "https://www.facebook.com/mp.underscore.gibbons/posts/pfbid02rrEhChdAeLsg8S6hnFXszbQcCHLFU9kLP1hEtGLgBzFrM31RbjjK4rkTszinVtp7l",
    action: "Ask whether remote delivery is acceptable.",
    draft: "Draft after verifying the request and location requirements.",
  },
];

type Filter = "All leads" | "Stated budget" | "Check source" | "Awaiting reply";

export function AcquisitionPreview({
  initialTheme = "dark",
  pageName = "Overview",
  initialAwaiting = false,
  workspaceTab = "leads",
  children,
}: {
  initialTheme?: "light" | "dark";
  pageName?:
    | "Overview"
    | "Client workspace"
    | "Automation"
    | "Accounts & settings"
    | "Discover";
  workspaceTab?: string;
  initialAwaiting?: boolean;
  children?: ReactNode;
}) {
  const [theme, setTheme] = useState(initialTheme);
  workspaceTab = useSearchParams().get("tab") ?? workspaceTab;
  const [filter, setFilter] = useState<Filter>(
    initialAwaiting ? "Awaiting reply" : "All leads",
  );
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("drinks");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [showDraft, setShowDraft] = useState(false);
  const [notice, setNotice] = useState("");
  const selected = examples.find((lead) => lead.id === selectedId)!;
  const visible = examples.filter(
    (lead) =>
      (filter === "All leads" ||
        (filter === "Stated budget" ? lead.stated : lead.stage === filter)) &&
      `${lead.name} ${lead.business} ${lead.source}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const draft = drafts[selected.id] ?? selected.draft;
  function scrollToSection(id: string) {
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }
  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.cookie = `outreach-preview-theme=${nextTheme}; Path=/dashboard-preview; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }
  function selectLead(id: string) {
    setSelectedId(id);
    setShowDraft(false);
    setCopied(false);
    setNotice("");
    if (window.matchMedia("(max-width: 950px)").matches) {
      requestAnimationFrame(() => scrollToSection("request-brief"));
    }
  }
  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setNotice(
        "Select the draft text and copy it manually. Clipboard access is unavailable.",
      );
    }
  }
  function saveLead() {
    setSaved((current) =>
      current.includes(selected.id)
        ? current.filter((id) => id !== selected.id)
        : [...current, selected.id],
    );
    setNotice("Shortlist updated for this preview session only.");
  }
  return (
    <div className={s.app} data-theme={theme}>
      <aside className={s.sidebar}>
        <Link href="/dashboard-preview" className={s.brand}>
          <span className={s.brandMark}>
            o<span />
          </span>
          outreach<span className={s.brandAi}>ai</span>
        </Link>
        <div className={s.workspace}>
          <span className={s.workspaceIcon}>K</span>
          <div>
            <strong>Kodastra</strong>
            <small>Acquisition workspace</small>
          </div>
          <ChevronDown size={14} />
        </div>
        <span className={s.navLabel}>WORKSPACE</span>
        <nav aria-label="Preview navigation">
          {pageName === "Overview" ? (
            <>
              <button
                className={s.navActive}
                onClick={() => {
                  setFilter("All leads");
                  setQuery("");
                }}
              >
                <LayoutDashboard size={17} />
                Overview
              </button>
              <button
                onClick={() => {
                  setFilter("All leads");
                  scrollToSection("lead-desk");
                }}
              >
                <Target size={17} />
                Lead desk<span>6</span>
              </button>
              <button onClick={() => setFilter("Awaiting reply")}>
                <FileText size={17} />
                Proposals<span>2</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/dashboard-preview?tab=today"
                className={
                  pageName === "Client workspace" && workspaceTab === "today"
                    ? s.navActive
                    : undefined
                }
              >
                <LayoutDashboard size={17} />
                Today
              </Link>
              <Link
                href="/dashboard-preview"
                className={
                  pageName === "Client workspace" && workspaceTab === "leads"
                    ? s.navActive
                    : undefined
                }
              >
                <Target size={17} />
                Lead desk
              </Link>
              <Link
                href="/dashboard-preview?tab=followups"
                className={
                  pageName === "Client workspace" &&
                  workspaceTab === "followups"
                    ? s.navActive
                    : undefined
                }
              >
                <CalendarDays size={17} />
                Follow-ups
              </Link>
              <Link
                href="/dashboard-preview?tab=proposals"
                className={
                  pageName === "Client workspace" &&
                  workspaceTab === "proposals"
                    ? s.navActive
                    : undefined
                }
              >
                <FileText size={17} />
                Proposals
              </Link>
              <Link
                href="/dashboard-preview?tab=pipeline"
                className={
                  pageName === "Client workspace" && workspaceTab === "pipeline"
                    ? s.navActive
                    : undefined
                }
              >
                <Columns3 size={17} />
                Pipeline
              </Link>
            </>
          )}
          <Link
            href="/dashboard-preview/discover"
            className={pageName === "Discover" ? s.navActive : undefined}
            aria-current={pageName === "Discover" ? "page" : undefined}
          >
            <Search size={17} />
            Discover opportunities
          </Link>
          <Link
            href="/dashboard-preview/automation"
            className={pageName === "Automation" ? s.navActive : undefined}
            aria-current={pageName === "Automation" ? "page" : undefined}
          >
            <Workflow size={17} />
            Automation
          </Link>
          <Link
            href="/dashboard-preview/settings"
            className={
              pageName === "Accounts & settings" ? s.navActive : undefined
            }
            aria-current={
              pageName === "Accounts & settings" ? "page" : undefined
            }
          >
            <Settings2 size={17} />
            Accounts & settings
          </Link>
          <Link href="/workroom-preview">
            <Armchair size={17} />
            Virtual office
            <ArrowUpRight size={13} />
          </Link>
        </nav>
        <div className={s.sidebarNote}>
          <Sparkles size={19} />
          <strong>One good conversation.</strong>
          <p>Find a real need. Make a clear offer. Keep moving.</p>
        </div>
        <div className={s.sidebarBottom}>
          {pageName === "Overview" && (
            <Link href="/dashboard-preview">
              <Target size={16} />
              Open working desk
            </Link>
          )}
          <Link href="/">
            <Settings2 size={16} />
            Workspace setup
          </Link>
          <button
            onClick={() =>
              setNotice(
                pageName === "Client workspace"
                  ? "Lead records, proposals and receipts save in this browser. Export backups regularly. No messages are sent and no payment is charged by this app."
                  : "Preview controls do not send messages. Use the working lead desk to save your own records in this browser.",
              )
            }
          >
            <CircleHelp size={16} />
            How this works
          </button>
          <div className={s.profile}>
            <span>KA</span>
            <div>
              <strong>Kodastra operator</strong>
              <small>Private workspace</small>
            </div>
          </div>
        </div>
      </aside>

      <main className={s.main}>
        <header className={s.topbar}>
          <span>
            Workspace <span>/</span> <strong>{pageName}</strong>
          </span>
          <div>
            <span className={s.previewTag}>
              {pageName === "Client workspace"
                ? "LOCAL WORKSPACE"
                : "DESIGN PREVIEW"}
            </span>
            <span className={s.date}>December 15, 2026</span>
            <button
              className={s.themeSwitch}
              role="switch"
              aria-checked={theme === "dark"}
              aria-label="Dark mode"
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              onClick={toggleTheme}
            >
              <span className={s.themeTrack}>
                <Sun size={13} />
                <Moon size={13} />
                <span />
              </span>
              <span>{theme === "dark" ? "Dark" : "Light"}</span>
            </button>
          </div>
        </header>
        <div className={s.content}>
          {children && notice && (
            <div className={s.notice} role="status">
              {notice}
              <button
                aria-label="Dismiss message"
                onClick={() => setNotice("")}
              >
                <X size={14} />
              </button>
            </div>
          )}
          {children ?? (
            <>
              <div className={s.heading}>
                <div>
                  <div className={s.eyebrow}>
                    <span />
                    YOUR CLIENT ACQUISITION DESK
                  </div>
                  <h1>
                    Find the right <em>next client.</em>
                  </h1>
                  <p>Real requests, clear budgets, one next step at a time.</p>
                </div>
                <Link href="/workroom-preview" className={s.officeLink}>
                  <Armchair size={16} />
                  Visit the office
                  <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className={s.previewNotice}>
                <ShieldCheck size={16} />
                <span>
                  <strong>Sample workflow.</strong> Conversation examples with
                  illustrative stages. Use “Add to my leads” to save a request
                  in your working desk. No messages are sent.
                </span>
              </div>

              <section
                className={s.metrics}
                aria-label="Sample pipeline summary"
              >
                <button onClick={() => setFilter("All leads")}>
                  <span>
                    Leads to explore
                    <Target size={16} />
                  </span>
                  <strong>06</strong>
                  <small>3 in the source-check queue</small>
                </button>
                <button onClick={() => setFilter("Stated budget")}>
                  <span>
                    With a stated budget
                    <ShieldCheck size={16} />
                  </span>
                  <strong>
                    02<span>/ 6</span>
                  </strong>
                  <small>Other budgets are unknown</small>
                </button>
                <button onClick={() => setFilter("Awaiting reply")}>
                  <span>
                    Awaiting a reply
                    <ArrowUpRight size={16} />
                  </span>
                  <strong>02</strong>
                  <small>Example proposal stages</small>
                </button>
                <div className={s.depositMetric}>
                  <span>
                    Deposits collected<span className={s.currency}>USD</span>
                  </span>
                  <strong>
                    $0<span>.00</span>
                  </strong>
                  <small>No verified payment recorded</small>
                </div>
              </section>

              <section className={s.nextAction}>
                <div className={s.actionIcon}>
                  <ArrowRight size={21} />
                </div>
                <div>
                  <span>YOUR NEXT MOVE</span>
                  <h2>Start with a real website request.</h2>
                  <p>
                    The drinks brand is asking for Shopify help. Ask whether
                    $2,000 is within range before quoting.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setFilter("All leads");
                    setQuery("");
                    selectLead("drinks");
                    setShowDraft(true);
                  }}
                >
                  Review draft
                  <ArrowRight size={15} />
                </button>
              </section>

              {notice && (
                <div className={s.notice} role="status">
                  {notice}
                  <button
                    aria-label="Dismiss message"
                    onClick={() => setNotice("")}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              <div className={s.deskLayout} id="lead-desk">
                <section className={s.leadPanel} aria-label="Lead desk">
                  <div className={s.panelHeading}>
                    <div>
                      <h2>
                        Your lead desk <span>6</span>
                      </h2>
                      <p>Select a buyer to review the request and next step.</p>
                    </div>
                    <span className={s.sampleLabel}>EXAMPLE DATA</span>
                  </div>
                  <div
                    className={s.filters}
                    role="group"
                    aria-label="Filter leads"
                  >
                    {(
                      [
                        "All leads",
                        "Stated budget",
                        "Check source",
                        "Awaiting reply",
                      ] as Filter[]
                    ).map((item) => (
                      <button
                        key={item}
                        aria-pressed={filter === item}
                        className={filter === item ? s.filterActive : ""}
                        onClick={() => setFilter(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <div className={s.search}>
                    <Search size={16} />
                    <input
                      aria-label="Search leads"
                      placeholder="Search people, businesses or sources…"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                    <span>{visible.length} results</span>
                  </div>
                  <div className={s.tableHeader}>
                    <span>BUYER / REQUEST</span>
                    <span>
                      STATED BUDGET <ArrowDown size={10} />
                    </span>
                    <span>NEXT STEP</span>
                  </div>
                  <div className={s.leadRows}>
                    {visible.map((lead, index) => (
                      <button
                        key={lead.id}
                        className={`${s.leadRow} ${selected.id === lead.id ? s.selectedRow : ""}`}
                        aria-pressed={selected.id === lead.id}
                        onClick={() => selectLead(lead.id)}
                      >
                        <span className={s.buyer}>
                          <span
                            className={`${s.avatar} ${s[`avatar${index % 3}`]}`}
                          >
                            {lead.initials}
                          </span>
                          <span>
                            <strong>{lead.name}</strong>
                            <small>{lead.business}</small>
                            <em>{lead.source}</em>
                          </span>
                        </span>
                        <span className={s.budget}>
                          <strong>{lead.budget}</strong>
                          <small>
                            {lead.id === "financial"
                              ? "USD / month"
                              : lead.stated
                                ? "USD · in request"
                                : "Ask the buyer"}
                          </small>
                        </span>
                        <span className={s.stage}>
                          <span
                            className={
                              lead.stage === "Awaiting reply"
                                ? s.waiting
                                : lead.stage === "Check source"
                                  ? s.checkSource
                                  : s.ready
                            }
                          >
                            <i />
                            {lead.stage}
                          </span>
                          <ArrowRight size={14} />
                        </span>
                      </button>
                    ))}
                    {visible.length === 0 && (
                      <div className={s.empty}>
                        No matching leads. Try a different name or filter.
                      </div>
                    )}
                  </div>
                  <footer className={s.tableFooter}>
                    <ShieldCheck size={13} />A published request is a lead, not
                    a confirmed buyer.
                  </footer>
                </section>

                <aside
                  className={s.detail}
                  id="request-brief"
                  aria-label="Selected lead details"
                >
                  <div className={s.detailTop}>
                    <span>REQUEST BRIEF</span>
                    <button
                      aria-label={
                        saved.includes(selected.id)
                          ? "Remove from shortlist"
                          : "Save to shortlist"
                      }
                      onClick={saveLead}
                    >
                      <Bookmark
                        size={17}
                        fill={
                          saved.includes(selected.id) ? "currentColor" : "none"
                        }
                      />
                    </button>
                  </div>
                  <div className={s.detailIdentity}>
                    <span className={s.detailAvatar}>{selected.initials}</span>
                    <span className={s.sourcePill}>
                      {selected.source}
                      <ArrowUpRight size={12} />
                    </span>
                  </div>
                  <h2>{selected.name}</h2>
                  <p className={s.detailSubtitle}>{selected.business}</p>
                  <div className={s.detailBudget}>
                    <span>Published budget</span>
                    <strong>
                      {selected.budget}
                      {selected.id === "financial" && <small> / mo</small>}
                    </strong>
                    <small>
                      {selected.stated
                        ? "Starting payment not agreed"
                        : "Our $2,000 target is not the buyer’s budget"}
                    </small>
                  </div>
                  <h3>What they need</h3>
                  <p className={s.requestText}>{selected.request}</p>
                  <div className={s.evidence}>
                    <ShieldCheck size={16} />
                    <div>
                      <strong>
                        {selected.source === "Facebook"
                          ? "Original source needs checking"
                          : "Budget & availability check"}
                      </strong>
                      <p>{selected.verification}</p>
                    </div>
                  </div>
                  <a
                    className={s.sourceLink}
                    href={selected.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Read original request
                    <ExternalLink size={14} />
                  </a>
                  <div className={s.detailNext}>
                    <span>NEXT STEP</span>
                    <p>{selected.action}</p>
                  </div>
                  <ResearchImportButton
                    key={selected.id}
                    lead={{
                      name: selected.name,
                      business: selected.business,
                      url: selected.url,
                      request: selected.request,
                      verification: selected.verification,
                      publishedBudget:
                        selected.budgetBasis === "monthly"
                          ? `${selected.budget} USD per month; fixed project price is not confirmed.`
                          : selected.stated
                            ? `${selected.budget} USD project budget.`
                            : "Not stated; the $2,000 target is our offer, not a confirmed buyer budget.",
                      projectBudgetMinor: selected.projectBudgetMinor,
                    }}
                  />
                  <button
                    className={s.primary}
                    onClick={() => setShowDraft(!showDraft)}
                  >
                    <FileText size={16} />
                    {showDraft
                      ? "Close proposal draft"
                      : "Review proposal draft"}
                    <ArrowRight size={15} />
                  </button>
                  {showDraft && (
                    <div className={s.draftEditor}>
                      <label htmlFor="proposal-draft">
                        Proposal draft · edit before copying
                      </label>
                      <textarea
                        id="proposal-draft"
                        rows={9}
                        value={draft}
                        onChange={(event) => {
                          setDrafts({
                            ...drafts,
                            [selected.id]: event.target.value,
                          });
                          setCopied(false);
                        }}
                      />
                      <button onClick={copyDraft}>
                        {copied ? <Check size={14} /> : <Clipboard size={14} />}
                        {copied ? "Copied" : "Copy draft"}
                      </button>
                      <small>
                        Edits last until reload. Copying does not send.
                      </small>
                    </div>
                  )}
                  <p className={s.manualNote}>
                    You review. You decide. You send.
                  </p>
                </aside>
              </div>
              <footer className={s.pageFooter}>
                <span>
                  <span />
                  Built for a focused day.
                </span>
                <span>Find → Qualify → Propose → Follow up → Collect</span>
              </footer>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
