# JRishiCPAs — website

A responsive website for **JRishiCPAs**, an online Canadian tax and accounting firm founded by Jatin Rishi. The front end is plain HTML, CSS and a little vanilla JavaScript (no build step). Form submissions are saved by two small Vercel Functions into a Supabase (Postgres) database.

- **Main site (Vercel):** <https://jrishicpas.vercel.app>
- GitHub Pages copy: <https://jatinrishi5.github.io/Test/> (its forms post to the Vercel API)

## Viewing the site

**Locally:** open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
```

The pages work locally, but form submissions need the Vercel Functions. To run those locally use the Vercel CLI (`vercel dev`) with the environment variables below.

**Vercel:** the project `jrishicpas` is linked to this repository. Every push to `main` deploys to production; other branches and pull requests get preview deployments.

**GitHub Pages:** also published from `main`, `/ (root)`.

## Backend

| Piece | What it does |
| --- | --- |
| `api/consultation.js` | `POST /api/consultation`: validates a booking-form request and inserts it into `consultation_requests` |
| `api/subscribe.js` | `POST /api/subscribe`: adds an email to `newsletter_subscribers` (duplicates count as success) |
| `api/_supabase.js` | Shared helpers: CORS for the GitHub Pages copy, input cleaning, and the Supabase REST insert |
| Supabase project `jrishicpas` | Region `ca-central-1`. Tables `consultation_requests` and `newsletter_subscribers` |

**Security.** Row Level Security is on for both tables. The publishable key used by the functions may only `INSERT`; it cannot read, update or delete rows. Both forms include a hidden "honeypot" field that silently discards bot submissions, and the functions never log visitors' personal details.

**Environment variables** (set in Vercel → Project → Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | The Supabase project API URL |
| `SUPABASE_PUBLISHABLE_KEY` | The Supabase publishable key (`sb_publishable_…`) |

**Email alerts (Resend).** After a submission is saved, `api/_notify.js` emails an alert through [Resend](https://resend.com): every new booking (reply goes straight to the client) and every new newsletter subscriber (duplicates don't alert). Alerts are best effort and capped at 5 seconds, so a failed email never loses a saved submission.

| Name | Value |
| --- | --- |
| `RESEND_API_KEY` | Resend API key with send-only permission (stored as a Sensitive variable) |
| `NOTIFY_EMAIL` | Where alerts are sent |
| `RESEND_FROM` | Sender for alerts, e.g. `JRishiCPAs Website <onboarding@resend.dev>` |
| `CLIENT_FROM` | Sender for client confirmations on your verified domain, e.g. `JRishiCPAs <hello@yourdomain.ca>`. Takes priority over Gmail once set |
| `GMAIL_USER` | For the time being, client confirmations can go through Gmail: the Gmail address to send from |
| `GMAIL_APP_PASSWORD` | A Google App Password for that account (Sensitive). Create at myaccount.google.com/apppasswords (needs 2-Step Verification) |
| `GMAIL_FROM_NAME` | Display name for Gmail-sent confirmations (default `JRishiCPAs`) |

Until a domain is verified in Resend, the `onboarding@resend.dev` sender can only deliver to the Resend account owner's address. After verifying your domain, set `RESEND_FROM` to an address on it (for example `JRishiCPAs <hello@yourdomain.ca>`); that also allows confirmation emails to clients and newsletters.

**Reading submissions.** Open the Supabase dashboard → Table Editor → `consultation_requests` (or `newsletter_subscribers`). Use the `status` column (`new`, `contacted`, `closed`) to track follow-ups.

## What's on the page

| Section | Notes |
| --- | --- |
| Top bar & header | Phone, email and client-portal link; sticky header with section highlighting; mobile menu |
| Hero | "I'm…" switcher (employee, self-employed, business owner, newcomer) that updates an example client file and links to matching services |
| Software we work with | Scrolling strip of accounting-software logos; pauses on hover, static with reduced motion |
| Services | Nine services in an explorer |
| Who we help | Six client situations, each linking to the services that fit |
| How it works | Four-step process |
| Tax Centre | Countdown to the next CRA deadline, the upcoming dates, and a personal/business document checklist |
| About & founder | Firm values and Jatin Rishi's founder profile |
| FAQ | Searchable accordion |
| Book a consultation | 3-step intake form, saved to Supabase, with optional document upload, then the site's own booking calendar (Google Calendar + Google Meet) |
| Newsletter | "The JRishiCPAs Brief" sign-up, saved to Supabase |

## Structure

```
index.html      All page sections
css/styles.css  Styles and responsive layout
js/main.js      Menu, hero switcher, service explorer, accordion, deadlines, checklist, forms
blog.html       Blog index (list of articles)
blog/           One HTML file per article
sitemap.xml     Pages for search engines (add new pages here)
robots.txt      Points search engines to the sitemap
api/            Vercel Functions for the forms
vercel.json     Security headers
images/         Founder photo and software logos
```

## Before going live

- The address, phone number and email are placeholders (also `CONTACT_EMAIL` in `js/main.js`, used for the "Email us instead" fallback).
- Email alerts use Resend's test sender until you verify a domain in Resend (see Backend above).
- Point the "Client portal" links (`#portal`) at your practice-management portal.

## CRA deadlines (Tax Centre and the hero banner)

The deadline banner, the countdown and the list of dates are worked out in `js/main.js` (`craDeadlines`) from the CRA's standing rules, so they move to the next deadline on their own and never need a yearly update:

- Quarterly instalments: March 15, June 15, September 15 and December 15
- T4, T4A and T5 slips: last day of February
- RRSP contributions: 60 days after December 31
- T3 trust returns (December 31 year end): 90 days after December 31
- Personal returns and balances owing: April 30
- Self-employed filing: June 15
- T2 corporate returns (December 31 year end): June 30

A date that falls on a weekend, Good Friday, Easter Monday or Canada Day moves to the next business day, as the CRA allows. The FAQ answer about filing deadlines updates its years the same way. If the CRA changes a rule, edit the `rules` list in `craDeadlines`. Without JavaScript, the Tax Centre shows a general list with no years.

## Blog

`blog.html` lists the articles; each article is its own page in `blog/`.

To add a post:

1. Copy one of the files in `blog/`, give it a short name (for example `blog/home-office-expenses.html`) and change the title, description, tag, date, read time and article text. In the page's `<head>`, also change the `canonical` link, the `og:` tags and the `application/ld+json` block (title, description, address, dates). Link key facts to canada.ca, and keep the "General information only" note at the end.
2. Add a card for it at the top of the list in `blog.html` (newest first), copying an existing `<article class="post-card">` and pointing it at the new file.
3. Add the page to `sitemap.xml`.
4. Optionally update the "More from the blog" cards at the bottom of the other posts.

## Search engines and link previews

Every page has a canonical address and preview tags (title, description and `images/share.png`). The home page also describes the firm and founder for search engines, and each article describes itself. They all use `https://jrishicpas.vercel.app/`; if the site moves to its own domain, replace that address in the HTML files, `sitemap.xml` and `robots.txt`. The placeholder phone and address are deliberately left out of the firm's description; add the real ones when you have them.

## Google reviews

The reviews box in the About section is hidden until you have a Google Business Profile. Then, in `js/main.js`, fill in `GOOGLE_REVIEWS`: `read` is the profile's share link and `write` is the link from "Get more reviews".

## Booking calendar (the site's own, on Google Calendar)

After the 3-step form is saved, the site shows its own booking calendar. It needs the Google keys from **Client documents** below.

1. `/api/booking?step=slots` works out open times from the firm's **Google Calendar**: the weekly hours in `api/_schedule.js`, minus anything already on the calendar. Times are shown in the visitor's own time zone.
2. The visitor picks a day and a time, then confirms. `/api/booking?step=book` checks the time is still free, then creates the event in the firm's calendar with a **Google Meet** link and any uploaded documents attached, and shares the documents folder with the client.
3. Google emails the client the invitation (with the Meet link and documents). The firm gets a "Consultation booked" email with a link to the event.
4. One booking per request: booking twice, or reopening the link after booking, shows the existing meeting.
5. The client's confirmation email has a **Choose a time** button (valid 7 days) that reopens the calendar, for anyone who closed the page before booking.

If Google isn't connected or the calendar can't load, visitors see "we'll email you to set up a time" instead. On preview links before Google is connected, the calendar shows example times and booking doesn't create anything.

**Changing availability.** Edit the rules at the top of `api/_schedule.js`:

| Setting | Now |
| --- | --- |
| `HOURS` | Monday to Friday, 9:00 am – 5:00 pm Toronto time |
| `DURATION_MIN` | 20-minute calls |
| `STEP_MIN` | Start times every 30 minutes |
| `NOTICE_MIN` | At least 4 hours' notice |
| `DAYS_AHEAD` | Up to 30 days ahead |

To block time (a holiday, a vacation), add an event to the Google Calendar and leave it marked **Busy**. Events marked **Free**, or invitations you declined, don't block time. All-day events block the whole day when they're marked Busy (Google marks new all-day events Free by default).

| File | What it does |
| --- | --- |
| `api/booking.js` | `slots` and `book` steps. Only accepts the signed request token from `/api/consultation` |
| `api/_schedule.js` | Availability rules and time-zone arithmetic |

Ontario's nine public holidays are closed automatically every year (`holidays` in `api/_schedule.js`), including the next weekday when one falls on a weekend. Set `CLOSED_ON_HOLIDAYS` to `false` to take calls on holidays. For other days off, add an all-day event marked Busy to the calendar.

## Client documents (booking form)

Step 3 of the booking form has an optional **Documents** box (drag and drop or browse: PDF, photos, Word, Excel, CSV or text; up to 10 files, 10 MB each, 25 MB in total). On the live site the box only appears once the Google keys below are set and working: the site checks that it can reach Google Drive and Calendar (every 30 minutes, or 2 minutes after a failure) and hides the box if not. On preview links it shows in preview mode before then, so the form can be reviewed; files added there aren't sent.

1. After the request is saved, `/api/consultation` returns a short-lived upload token, and the browser uploads each file to the firm's **Google Drive**, into `JRishiCPAs – Client documents / <date> – <client name>`. Files go up in 4 MB parts through `/api/uploads`, because Vercel limits a request to 4.5 MB. They never touch Supabase.
2. The firm gets a "Documents from …" email with an **Open in Google Drive** button.
3. When the client books a time in the booking calendar, the files are **attached to the meeting invitation** and the folder is shared with the client (view only).

| File | What it does |
| --- | --- |
| `api/uploads.js` | `config`, `start`, `chunk` and `complete` steps. Checks file type, size and count, and only accepts signed tokens and upload sessions |
| `api/_google.js` | Google sign-in with the refresh token, signed tokens, Drive folders and uploads, sharing, and Calendar events |

The site uses the `drive.file` scope, so it can only see files and folders it created, never the rest of the Drive.

**Setup (one time, about 15 minutes).** Use the Google account whose calendar should get the bookings.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project (e.g. "JRishiCPAs website"). Under **APIs & Services → Library**, enable the **Google Drive API** and the **Google Calendar API**.
2. **Google Auth Platform**:
   - Set up the consent screen as **External**, with app name "JRishiCPAs website".
   - Under **Audience**, click **Publish app**. Refresh tokens for apps left in "Testing" stop working after 7 days.
3. **Clients → Create client → Web application**, with authorized redirect URI `https://developers.google.com/oauthplayground`. Copy the client ID and client secret.
4. Open the [OAuth 2.0 Playground](https://developers.google.com/oauthplayground):
   - Click the gear icon, tick **Use your own OAuth credentials**, and paste the client ID and secret.
   - Under **Input your own scopes**, enter `https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar.events`, then **Authorize APIs**.
   - Sign in with the calendar's Google account. Google warns that the app is unverified, because it's your own app: choose **Advanced → Go to JRishiCPAs website**.
   - Click **Exchange authorization code for tokens** and copy the **refresh token**.
5. In Vercel, add the variables below (Production, and Preview to test on a preview link), then redeploy.

| Name | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | The OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | The OAuth client secret (Sensitive) |
| `GOOGLE_REFRESH_TOKEN` | The refresh token from the Playground (Sensitive) |
| `GOOGLE_CALENDAR_ID` | Optional. Only if bookings should go into a calendar other than the account's main one |
| `GOOGLE_BUSY_CALENDARS` | Optional. Other calendar IDs (comma-separated) whose events should also block booking times |

## Online payments (`pay.html`)

Clients pay invoices at `pay.html` ("Make a payment" in the top bar, mobile menu, footer and client-portal card). The page never names the payment processor (Stripe), and the client never leaves the site.

1. **Your details.** Required: full name, email, phone and the **amount** (CAD, $1–$50,000, in its own "Amount to pay" box). Optional: Client ID, invoice number, what the payment is for (includes "Retainer or deposit") and a note (200 characters). Plus a confirmation checkbox. When an invoice number is entered, the amount box asks for that invoice's total. Validated in the browser and again on the server.
2. **Review and pay.** A summary, the amount due, then two separate boxes:
   - **Express pay:** Apple Pay / Google Pay buttons (Stripe Express Checkout Element). Shown only on devices that support them.
   - **Credit card:** the card form (Stripe Payment Element, card only, styled to match the site) and the "Pay" button.

   Either way, `POST /api/create-payment` creates a card PaymentIntent for that amount with the client's details as metadata, and the page confirms it in place. Bank checks (3-D Secure) return to `pay.html?status=return`.
3. **Confirmation.** The page shows "Payment received". Stripe then calls `POST /api/stripe-webhook` (`payment_intent.succeeded`), which verifies Stripe's signature and emails the client a JRishiCPAs **"Payment received"** confirmation (amount, date, Client ID, invoice, reference) and the firm an alert with an "Open in Stripe" button. Stripe's own receipt emails should stay **off** (they come from a Stripe address).

| File | What it does |
| --- | --- |
| `api/payment-config.js` | `GET`: tells the page whether payments are on and gives it the publishable key |
| `api/create-payment.js` | `POST`: validates details and amount, creates the PaymentIntent (Stripe API version pinned to `2024-06-20`) |
| `api/stripe-webhook.js` | Payment confirmation and firm alert, for payments made on this page only |

| Name | Value |
| --- | --- |
| `STRIPE_PUBLISHABLE_KEY` | `pk_live_…` for Production; `pk_test_…` for Preview to test with test cards |
| `STRIPE_SECRET_KEY` | A **restricted key** with only *PaymentIntents: Write*. `rk_live_…` for Production; `rk_test_…`/`sk_test_…` for Preview. Mark as Sensitive |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of webhook `we_1UfKXgHttrf0LjrLTVkgCO2a` (`https://jrishicpas.vercel.app/api/stripe-webhook`, `payment_intent.succeeded`). Already set for Production |

**Preview mode.** Until both keys are set, the page shows a "Preview mode" banner and a placeholder instead of the card form, and simulates the payment. With test keys it shows a "Test mode" banner (card 4242 4242 4242 4242).

**Already set up in Stripe:** account activated (charges and payouts enabled), statement descriptor `JRISHICPAS`, brand colours matching the site, the webhook endpoint above, and payment-method domains `jrishicpas.vercel.app` and `jatinrishi5.github.io` (Apple Pay / Google Pay).

**Before going live:** change the public business name from "CPA Firm" to "JRishiCPAs" (Stripe → Settings → Business → Public details; it shows on Apple Pay / Google Pay sheets and bank checks), keep "Successful payments" customer emails off, add the two keys in Vercel, then merge.
