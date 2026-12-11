// Weekly website report: pulls the last 7 days from Google Search Console and
// Google Analytics 4, compares them with the 7 days before, and writes a
// Markdown report with suggested fixes. The GitHub Action in
// .github/workflows/weekly-report.yml posts it as an issue.
//
// Needs (as environment variables / repository secrets):
//   GOOGLE_SERVICE_ACCOUNT_JSON  full JSON key of a Google Cloud service account
//   GA4_PROPERTY_ID              numeric GA4 property ID (not the G-… measurement ID)
//   GSC_SITE                     Search Console property, default "sc-domain:supereka-sg.com"
// Either source may be missing; the report says so and carries on.
//
// Usage: node scripts/weekly-report.mjs [output.md]
// No npm dependencies: auth is a signed JWT exchanged for an access token.

import { createSign } from "node:crypto";
import { writeFile } from "node:fs/promises";

const OUT = process.argv[2] || "weekly-report.md";
const GSC_SITE = process.env.GSC_SITE || "sc-domain:supereka-sg.com";
const GA4 = process.env.GA4_PROPERTY_ID || "";
const KEY = process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "";

// Thresholds for the "suggested fixes" section.
const LOW_CTR = 0.02; // below 2% click-through
const MIN_IMPRESSIONS = 50; // only judge pages Google shows reasonably often
const AI_SOURCES = /chatgpt|openai|perplexity|gemini|bard|copilot|claude|anthropic|you\.com|phind/i;

// ---------- dates ----------
// Search Console data lags ~2-3 days, so both windows end 3 days ago.
const day = (offset) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
};
const cur = { start: day(9), end: day(3) };
const prev = { start: day(16), end: day(10) };

// ---------- auth ----------
const b64url = (buf) =>
  Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

const getToken = async () => {
  const sa = JSON.parse(KEY);
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: [
        "https://www.googleapis.com/auth/webmasters.readonly",
        "https://www.googleapis.com/auth/analytics.readonly",
      ].join(" "),
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) throw new Error(`Google auth failed: ${res.status} ${await res.text()}`);
  return (await res.json()).access_token;
};

const post = async (token, url, body) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} → ${res.status} ${await res.text()}`);
  return res.json();
};

// ---------- Search Console ----------
const gsc = (token, range, dimensions, rowLimit = 25) =>
  post(
    token,
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_SITE)}/searchAnalytics/query`,
    { startDate: range.start, endDate: range.end, dimensions, rowLimit }
  ).then((r) => r.rows || []);

const sumGsc = (rows) => {
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  const impressions = rows.reduce((s, r) => s + r.impressions, 0);
  const position = impressions
    ? rows.reduce((s, r) => s + r.position * r.impressions, 0) / impressions
    : 0;
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position };
};

// ---------- GA4 ----------
const ga = (token, body) =>
  post(token, `https://analyticsdata.googleapis.com/v1beta/properties/${GA4}:runReport`, {
    dateRanges: [{ startDate: cur.start, endDate: cur.end }],
    ...body,
  }).then((r) =>
    (r.rows || []).map((row) => ({
      dims: row.dimensionValues.map((d) => d.value),
      vals: row.metricValues.map((m) => Number(m.value)),
    }))
  );

// ---------- formatting ----------
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const num = (x) => Math.round(x).toLocaleString("en-SG");
const delta = (a, b, fmt = num) => {
  if (!b) return a ? "new" : "–";
  const d = (a - b) / b;
  return `${d >= 0 ? "▲" : "▼"} ${Math.abs(d * 100).toFixed(0)}% (was ${fmt(b)})`;
};
const shortPage = (u) => u.replace(/^https?:\/\/[^/]+/, "") || "/";
const table = (head, rows) =>
  rows.length
    ? [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n")
    : "_No data for this period._";

// ---------- build report ----------
const sections = [];
const fixes = [];
let token = null;

if (!KEY) {
  sections.push("> **Not connected.** Add the `GOOGLE_SERVICE_ACCOUNT_JSON` secret to get data. See `docs/analytics.md`.");
} else {
  token = await getToken();
}

if (token) {
  try {
    const [curPages, prevPages, queries] = await Promise.all([
      gsc(token, cur, ["page"], 100),
      gsc(token, prev, ["page"], 100),
      gsc(token, cur, ["query"], 15),
    ]);
    const c = sumGsc(curPages);
    const p = sumGsc(prevPages);
    sections.push(
      "## Google search",
      table(
        ["Metric", "This week", "Change"],
        [
          ["Clicks", num(c.clicks), delta(c.clicks, p.clicks)],
          ["Impressions", num(c.impressions), delta(c.impressions, p.impressions)],
          ["Click-through rate", pct(c.ctr), delta(c.ctr, p.ctr, pct)],
          ["Average position", c.position.toFixed(1), p.position ? `was ${p.position.toFixed(1)}` : "–"],
        ]
      ),
      "### Top searches",
      table(
        ["Search", "Clicks", "Impressions", "CTR", "Position"],
        queries.map((r) => [r.keys[0], num(r.clicks), num(r.impressions), pct(r.ctr), r.position.toFixed(1)])
      ),
      "### Pages in search",
      table(
        ["Page", "Clicks", "Impressions", "CTR", "Position"],
        curPages
          .slice(0, 15)
          .map((r) => [shortPage(r.keys[0]), num(r.clicks), num(r.impressions), pct(r.ctr), r.position.toFixed(1)])
      )
    );
    for (const r of curPages) {
      if (r.impressions >= MIN_IMPRESSIONS && r.ctr < LOW_CTR) {
        fixes.push(
          `- [ ] **Rewrite title and meta description for \`${shortPage(r.keys[0])}\`.** ${num(r.impressions)} impressions but only ${pct(r.ctr)} click through (position ${r.position.toFixed(1)}). Edit its entry in \`src/seo/meta.js\` or \`src/constants/services.js\`.`
        );
      }
      if (r.impressions >= MIN_IMPRESSIONS && r.position > 10) {
        fixes.push(
          `- [ ] **Strengthen content on \`${shortPage(r.keys[0])}\`.** It sits on page 2 of Google (position ${r.position.toFixed(1)}). Add a specific FAQ or project example for its top search.`
        );
      }
    }
    if (!curPages.length) {
      fixes.push("- [ ] **No search data yet.** Check the site is verified in Search Console and the sitemap is submitted.");
    }
  } catch (e) {
    sections.push(`## Google search\n\n> Couldn't read Search Console: ${e.message.slice(0, 300)}`);
  }
}

if (token && GA4) {
  try {
    const [sources, pages, contacts] = await Promise.all([
      ga(token, {
        dimensions: [{ name: "sessionSource" }, { name: "sessionMedium" }],
        metrics: [{ name: "sessions" }, { name: "engagementRate" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 15,
      }),
      ga(token, {
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "engagementRate" }, { name: "averageSessionDuration" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 15,
      }),
      ga(token, {
        dimensions: [{ name: "eventName" }, { name: "pagePath" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: {
          filter: { fieldName: "eventName", inListFilter: { values: ["contact_click", "generate_lead"] } },
        },
        limit: 50,
      }),
    ]);

    const aiSessions = sources
      .filter((r) => AI_SOURCES.test(r.dims[0]))
      .reduce((s, r) => s + r.vals[0], 0);
    const totalContacts = contacts.reduce((s, r) => s + r.vals[0], 0);

    sections.push(
      "## Visitors",
      `**${num(aiSessions)}** visits came from AI assistants (ChatGPT, Perplexity, Gemini, Copilot and similar). **${num(totalContacts)}** contact actions (email, phone or WhatsApp clicks and form sends).`,
      "### Where visitors came from",
      table(
        ["Source / medium", "Sessions", "Engaged"],
        sources.map((r) => [`${r.dims[0]} / ${r.dims[1]}${AI_SOURCES.test(r.dims[0]) ? " (AI)" : ""}`, num(r.vals[0]), pct(r.vals[1])])
      ),
      "### Most viewed pages",
      table(
        ["Page", "Views", "Engaged", "Avg. session"],
        pages.map((r) => [r.dims[0], num(r.vals[0]), pct(r.vals[1]), `${Math.round(r.vals[2])}s`])
      ),
      "### Contact actions by page",
      table(
        ["Action", "Page", "Count"],
        contacts.sort((a, b) => b.vals[0] - a.vals[0]).map((r) => [r.dims[0], r.dims[1], num(r.vals[0])])
      )
    );

    const contactPages = new Set(contacts.map((r) => r.dims[1]));
    for (const r of pages) {
      if (r.vals[0] >= 20 && !contactPages.has(r.dims[0])) {
        fixes.push(
          `- [ ] **Make the call to action stronger on \`${r.dims[0]}\`.** ${num(r.vals[0])} views and no contact actions. Try a clearer "talk to us about your project" block near the top.`
        );
      }
      if (r.vals[0] >= 20 && r.vals[1] < 0.4) {
        fixes.push(
          `- [ ] **Check the opening of \`${r.dims[0]}\`.** Only ${pct(r.vals[1])} of visits are engaged. The first screen may not answer what visitors came for.`
        );
      }
    }
    if (aiSessions === 0) {
      fixes.push("- [ ] **No AI assistant visits yet.** Run the monthly AI visibility check in the GEO plan.");
    }
  } catch (e) {
    sections.push(`## Visitors\n\n> Couldn't read Google Analytics: ${e.message.slice(0, 300)}`);
  }
} else if (token) {
  sections.push("## Visitors\n\n> Add the `GA4_PROPERTY_ID` secret to include Google Analytics.");
}

const report = [
  `Report for **${cur.start} to ${cur.end}**, compared with ${prev.start} to ${prev.end}. Search data lags about three days, so the week ends three days ago.`,
  "## Suggested fixes",
  fixes.length ? [...new Set(fixes)].slice(0, 10).join("\n") : "Nothing stands out this week.",
  ...sections,
  "---",
  "_Made by `scripts/weekly-report.mjs`. Thresholds are at the top of that file. Close this issue when the fixes are done or dismissed._",
].join("\n\n");

await writeFile(OUT, report + "\n");
console.log(`wrote ${OUT} (${fixes.length} suggested fixes)`);
