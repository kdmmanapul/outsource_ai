# Public job and marketplace readers

Open **Discover opportunities**. The default includes jobs, contracts, projects and potential client requests. Combine **Work type**, **Opportunity type**, **Kodastra service**, **Freshness**, source and keyword filters. “Unspecified work type” means the source did not provide enough evidence; it is not silently called employment or contract work. Agency eligibility must be checked on each original listing.

## Implemented readers

- LinkedIn: three fixed, unauthenticated public job-listing searches for software development, AI automation and mobile development, requesting remote results. Parses public cards only; does not sign in, collect private content or search buyer posts. Job IDs provide canonical URLs and deduplication across searches. Date-only postings are stored at UTC midnight and explicitly labeled as date-only; exact hours are unknown. The first observed response supplied 10 parseable job cards, followed by HTTP 429 during subsequent checks. Access remains subject to the provider's limits; no live completeness claim is made.
- Freelancer: two fixed public active-project API queries for developer and automation work, bounded to 100 rows each. Filters deleted/nonpublic/inactive records, preserves original submission time, currency and published budget ranges in text, and distinguishes fixed projects from hourly contracts. Original buyer identity and project viability remain unverified. Live observed responses parsed 93 and 99 records; overlap is deduplicated after filters so selecting a specific search does not hide its results.
- Hacker News: Ask HN remains restricted to provider/implementation requests. A separate Algolia `tags=job` reader includes hiring listings without requiring client-request phrases; no monthly hiring thread is fabricated as a single buyer. Company acceptance of agencies is unknown.
- Remotive: software-job feed remains connected. Explicit `contract`/`freelance` metadata maps to contract, `full_time`/`part_time`/`internship` to employment. Unspecified types stay unspecified. Original URLs and posting times are retained.

- PeoplePerHour: public technology/programming listings, selecting only open, non-moderated records referenced by the current main list. Extracts the known `window.PPHReact.initialState` JSON literal with a string/brace scanner and JSON.parse; page scripts are never evaluated. Malformed/changed state fails visibly. The observed response yielded 17 relevant projects/hourly listings. Fixed projects and hourly contracts are separated. Because source timestamps omit their timezone, only the calendar date is preserved, with explicit date-only precision. Guru and other unimplemented directories remain manual links.

## Upwork — external prerequisite

The public RSS and documentation requests returned HTTP 403 in the current Cloud instance. The current [official Upwork OAuth2 SDK](https://github.com/upwork/python-upwork-oauth2) uses `https://api.upwork.com/graphql`; its legacy OAuth1 SDK is deprecated. The user has no confirmed approved marketplace API access. The app therefore returns **API setup required** without attempting a legacy feed, inventing a query schema or reporting an operational Upwork connector.

To continue this integration, obtain Upwork approval for the intended marketplace-search use and its current permitted schema/scopes. Then implement and validate the OAuth/token lifecycle and GraphQL search against the approved application. Do not paste credentials in chat. No Upwork secret requirement is registered yet because no connector consumes one. The existing manual search link remains available. Approval may limit available data; network domain access alone is insufficient.

## Fetch boundaries and rate limits

Requests use fixed HTTPS URLs, existing proxy/CA configuration, verified direct addresses where applicable, no redirects, a 12-second timeout and a 2 MB body limit. Only LinkedIn and PeoplePerHour endpoints accept HTML, parsed with Cheerio without executing scripts; other readers require JSON and runtime schemas. The public parser rejects login/challenge pages and unexpected markup instead of inventing an empty successful result.

The scheduler uses at most three different hosts concurrently and serializes calls to the same host. A 429 honors Retry-After seconds/date values; missing/invalid values default to 15 minutes. In-process host backoff prevents immediate retries across searches, with explicit **Rate limited** source status. This state and the five-minute result cache do not survive process restart. Do not retry an upstream denial by changing identity, adding proxies or replaying account sessions.

The 28 source entries consist of 27 public readers and one Upwork setup-status entry. Collection is a bounded recent/search batch, not exhaustive website indexing. No applications, proposals, paid requests, record imports or messages occur when pressing Find opportunities.
