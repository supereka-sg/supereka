# Analytics and the weekly report

Two parts:

1. **Tracking on the site.** Google Analytics 4 (visits, sources, pages) and
   Microsoft Clarity (heatmaps and session replays), plus two custom events:
   - `contact_click`: a click on an email, phone or WhatsApp link, with
     `link_type` and `page_path`.
   - `generate_lead`: a successful contact form send.
2. **A weekly report.** Every Monday at 08:47 Singapore time, a GitHub Action
   pulls the past week from Search Console and GA4 and opens an issue labelled
   `weekly-report` with numbers and a checklist of suggested fixes.

## One-time setup

### Turn on tracking

1. Create a GA4 property for supereka-sg.com (Admin → Create → Property, then a
   Web data stream). Copy the measurement ID (`G-…`).
2. In the data stream settings, keep **Enhanced measurement** on. It records
   page views when visitors move between pages without a full reload.
3. Optional: create a Microsoft Clarity project and copy its project ID. In
   Clarity settings, keep masking on so form text isn't recorded.
4. Put both IDs in `src/constants/site.js` under `analytics`, then
   `npm run deploy`.
5. In GA4, mark `contact_click` and `generate_lead` as key events
   (Admin → Events), so they count as conversions.

Both IDs are public, so they are safe to commit.

### Connect the weekly report

1. In Google Cloud, create a project, enable the **Google Search Console API**
   and the **Google Analytics Data API**, then create a service account and
   download a JSON key.
2. Add the service account's email address:
   - in Search Console as a user with **Restricted** permission on the
     `supereka-sg.com` property;
   - in GA4 as a **Viewer** (Admin → Property access management).
3. In this GitHub repo → Settings → Secrets and variables → Actions, add:
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: the whole JSON key file's contents;
   - `GA4_PROPERTY_ID`: the numeric property ID (Admin → Property details),
     not the `G-…` ID.
   - Optional variable `GSC_SITE` if the Search Console property is a URL
     prefix (`https://supereka-sg.com/`) rather than the domain property.
4. Actions tab → **Weekly website report** → **Run workflow** to test it.

The report runs without either secret; it then says what's missing.

## Working from the issues

Each report's **Suggested fixes** list is a checklist. Tick off what you change,
add notes, and close the issue. Thresholds (2% click-through, 50 impressions,
20 page views) are at the top of `scripts/weekly-report.mjs`.

## Privacy

GA4 and Clarity set cookies. Add a short line to the site saying it uses
analytics cookies to understand how visitors use it, and how to contact you
about personal data, in line with Singapore's PDPA.
