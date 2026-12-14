import type { DiscoverySourceId } from "@outreach/core";
export const redditCommunities = {
  "reddit-forhire": "forhire",
  "reddit-designjobs": "DesignJobs",
  "reddit-freelance-forhire": "freelance_forhire",
  "reddit-hireaprogrammer": "hireaprogrammer",
  "reddit-smallbusiness": "smallbusiness",
  "reddit-entrepreneur": "Entrepreneur",
  "reddit-startups": "startups",
  "reddit-saas": "SaaS",
  "reddit-n8n": "n8n",
  "reddit-automation": "automation",
  "reddit-nocode": "nocode",
  "reddit-webdev": "webdev",
  "reddit-shopify": "shopify",
  "reddit-wordpress": "Wordpress",
  "reddit-appideas": "AppIdeas",
} as const;
export const sourceNames = {
  ...Object.fromEntries(
    Object.entries(redditCommunities).map(([id, name]) => [
      id,
      `Reddit · r/${name}`,
    ]),
  ),
  "n8n-community": "n8n community",
  "make-community": "Make community",
  "bubble-community": "Bubble community",
  "hacker-news": "Hacker News · Ask HN",
  remotive: "Remotive",
  "linkedin-jobs": "LinkedIn · software jobs",
  "linkedin-ai": "LinkedIn · AI & automation jobs",
  "linkedin-mobile": "LinkedIn · mobile jobs",
  "freelancer-projects": "Freelancer · development projects",
  "freelancer-automation": "Freelancer · automation projects",
  "hacker-news-jobs": "Hacker News · hiring",
  upwork: "Upwork · API setup required",
  peopleperhour: "PeoplePerHour · technology projects",
} as Record<DiscoverySourceId, string>;
export const forumOrigins = {
  "n8n-community": "https://community.n8n.io",
  "make-community": "https://community.make.com",
  "bubble-community": "https://forum.bubble.io",
} as const;
export const sourceUrls = {
  ...Object.fromEntries(
    Object.entries(redditCommunities).map(([id, name]) => [
      id,
      `https://www.reddit.com/r/${name}/new.json?limit=100&raw_json=1`,
    ]),
  ),
  "n8n-community": `${forumOrigins["n8n-community"]}/search.json?q=looking%20for%20order%3Alatest`,
  "make-community": `${forumOrigins["make-community"]}/search.json?q=looking%20for%20order%3Alatest`,
  "bubble-community": `${forumOrigins["bubble-community"]}/search.json?q=looking%20for%20developer%20order%3Alatest`,
  "hacker-news":
    "https://hn.algolia.com/api/v1/search_by_date?tags=ask_hn&hitsPerPage=100",
  remotive:
    "https://remotive.com/api/remote-jobs?category=software-dev&limit=100",
  "linkedin-jobs":
    "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=software%20developer&location=Worldwide&f_WT=2&sortBy=DD&start=0",
  "linkedin-ai":
    "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=AI%20automation&location=Worldwide&f_WT=2&sortBy=DD&start=0",
  "linkedin-mobile":
    "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=mobile%20developer&location=Worldwide&f_WT=2&sortBy=DD&start=0",
  "freelancer-projects":
    "https://www.freelancer.com/api/projects/0.1/projects/active/?query=developer&limit=100&full_description=true&job_details=true",
  "freelancer-automation":
    "https://www.freelancer.com/api/projects/0.1/projects/active/?query=automation&limit=100&full_description=true&job_details=true",
  "hacker-news-jobs":
    "https://hn.algolia.com/api/v1/search_by_date?tags=job&hitsPerPage=100",
  upwork: "https://api.upwork.com/graphql",
  peopleperhour:
    "https://www.peopleperhour.com/freelance-jobs/technology-programming",
} as Record<DiscoverySourceId, string>;

// These are manual research candidates, not automated feeds or verified buyers.
export const researchDirectories = [
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/search/results/content/?keywords=looking%20for%20developer%20automation",
    note: "Public remote-job readers are connected above. This link searches buyer posts manually; LinkedIn posts and private content are not collected.",
  },
  {
    name: "Facebook groups",
    url: "https://www.facebook.com/search/groups/?q=business%20automation%20saas%20founders",
    note: "Business-owner, local business and founder groups. Private posts need your own membership; group rules apply.",
  },
  {
    name: "Upwork",
    url: "https://www.upwork.com/nx/search/jobs/?q=ai%20automation%20saas%20mobile%20developer&sort=recency",
    note: "API setup required: marketplace access needs an approved Upwork application. Public feed access returned 403. Use manual search meanwhile.",
  },
  {
    name: "Freelancer",
    url: "https://www.freelancer.com/jobs/",
    note: "Public project readers are connected above. Check original budgets, bids, availability and agency eligibility.",
  },
  {
    name: "PeoplePerHour",
    url: "https://www.peopleperhour.com/freelance-jobs",
    note: "Public technology-project reader is connected above; applying still requires your own account and platform permissions.",
  },
  {
    name: "Guru",
    url: "https://www.guru.com/d/jobs/",
    note: "Client project marketplace. Verify budgets and payment arrangements independently.",
  },
  {
    name: "Contra",
    url: "https://contra.com/opportunities",
    note: "Independent project and contract opportunities. May require an account.",
  },
  {
    name: "Indie Hackers",
    url: "https://www.indiehackers.com/",
    note: "Founder discussions and potential product-build pain points. A founder profile is not buying intent.",
  },
  {
    name: "Hacker News",
    url: "https://news.ycombinator.com/ask",
    note: "Founder requests and freelance discussions; inspect each original thread.",
  },
  {
    name: "n8n community",
    url: "https://community.n8n.io/",
    note: "Workflow and AI automation needs. Distinguish paid requests from peer support.",
  },
  {
    name: "Make community",
    url: "https://community.make.com/",
    note: "Automation implementation and integration discussions; confirm whether paid help is wanted.",
  },
  {
    name: "Bubble community",
    url: "https://forum.bubble.io/",
    note: "No-code SaaS and MVP development requests; inspect project and agency threads.",
  },
  {
    name: "Webflow community",
    url: "https://discourse.webflow.com/",
    note: "Website builds, redesigns and specialist help. Manual research candidate.",
  },
  {
    name: "Zapier community",
    url: "https://community.zapier.com/",
    note: "Business workflow needs; ordinary support questions are not qualified clients.",
  },
  {
    name: "Shopify community",
    url: "https://community.shopify.com/",
    note: "Merchant storefront and integration needs. Confirm intent before approaching.",
  },
  {
    name: "Product Hunt",
    url: "https://www.producthunt.com/",
    note: "Research newly launched products and companies; directory entries are prospects, not client requests.",
  },
  {
    name: "Y Combinator companies",
    url: "https://www.ycombinator.com/companies",
    note: "Startup research for SaaS and product development. No buying intent is implied.",
  },
  {
    name: "Wellfound",
    url: "https://wellfound.com/",
    note: "Startup research and hiring. Separate employment from agency work.",
  },
  {
    name: "Clutch",
    url: "https://clutch.co/",
    note: "Agency market and potential partnership research; directory presence does not imply demand.",
  },
  {
    name: "GoodFirms",
    url: "https://www.goodfirms.co/",
    note: "Agency and software market research; verify partners and prospects manually.",
  },
  {
    name: "Codeable",
    url: "https://www.codeable.io/",
    note: "Specialist WordPress network. Expert admission is required; not a public client feed.",
  },
  {
    name: "Remotive",
    url: "https://remotive.com/remote-jobs/software-dev",
    note: "Remote employment, not a client marketplace. Public API listings may be delayed 24 hours.",
  },
];
