# Cause-list fetching — compliance note

Status: **open item before commercial launch.** The cause-list engine
fetches public cause-list pages from the official Supreme Court of
Bangladesh website (supremecourt.gov.bd; no public API exists). Before
automated fetching is run for paying chambers, the checks below must be
completed and recorded. This note is an engineering/operations record,
not legal advice; the permission letter draft needs counsel review
before it is sent.

## 1. Robots / terms check procedure

Do this from a normal browser/connection, record date + result + a saved
copy (screenshot/PDF) in the pilot file, and re-check quarterly or when
fetch behaviour changes:

1. Fetch `https://www.supremecourt.gov.bd/robots.txt` and
   `https://supremecourt.gov.bd/robots.txt`. Note any `Disallow` rules
   covering the cause-list paths we use:
   - `/web/cause_list_print_app.php` (Appellate Division)
   - `/cl/cause_list.php` (High Court Division)
2. Read the site's terms of use / copyright notice (footer links) for
   restrictions on automated access, reproduction, or commercial use.
3. If robots.txt disallows our paths, or terms restrict automated or
   commercial use, **do not schedule commercial fetching** until written
   permission (section 4) is obtained. A robots.txt that is silent is
   not permission for commercial use — it only means no machine-readable
   objection; the permission request is still the safe path.
4. Record: date checked, URLs, verbatim relevant rules, checker name,
   and the decision (proceed / permission required / stopped).

Check log:

| Date | Checked by | robots.txt result | Terms result | Decision |
|---|---|---|---|---|
| _pending_ | | | | |

## 2. Polite fetching rules (already implemented — keep them)

- One request per bench per run, **sequential**, default **1000 ms**
  delay between benches (`--delay-ms`); never parallelise or lower the
  delay to "speed up" evenings.
- Four scheduled runs per evening maximum (17:00 ingest, 19:00 evening
  orchestrator, 21:00, 23:00 Asia/Dhaka, Sun–Thu) plus at most one
  orchestrator retry on fetch failure. Unchanged pages are hash-skipped
  for matching, but the page is still fetched — do not add extra runs.
- Honest identification: requests must not spoof a browser or evade
  rate limiting. The fetcher already sends an identifying User-Agent
  (`MindCRM-Legal/0.1 (cause-list ingest; contact: mindnetik)` in
  `backend/src/cause-list.ts`) — replace the contact token with a real
  monitored email/URL before launch. If the site returns 403/429 or a
  block page, stop, back off, and treat it as a compliance signal —
  not a bug to route around.
- Fetch only the benches configured (`MINDCRM_AD_COURT_IDS` /
  `MINDCRM_HCD_COURT_IDS`); trim the HCD discovery range once bench
  labels are verified, to reduce load.
- Cache: stored entries serve all tenants; never fetch per-chamber.

## 3. Attribution / not-affiliated

Every surface that shows cause-list data must carry the disclaimer
(already in code as `CAUSE_LIST_DISCLAIMER` and in the UI):

> Cause-list information is taken from lists published on the official
> Supreme Court of Bangladesh website (supremecourt.gov.bd). MindCRM is
> not affiliated with the Supreme Court or the Judiciary. Lists can
> change and may contain errors — always confirm against the official
> publication and the order sheet before acting.

Rules: never use the Court's logo/emblem or imply endorsement; link to
the official list where practical; matches are an aid, not the record —
exact/connected matches auto-list, fuzzy matches wait in the Confirm
queue for a human.

## 4. Permission request — DRAFT (counsel review before sending)

> **DRAFT — do not send without counsel review and management approval.**
> Addressee/title and submission channel to be confirmed against the
> Court's current administration directory.

```
To
The Registrar
Supreme Court of Bangladesh
Dhaka

Subject: Request for permission to access published cause lists
         programmatically for chamber diary assistance

Respected Sir/Madam,

We are [company name, address, trade licence / registration no.],
developers of MindCRM Legal, a practice-management software used by
law chambers in Bangladesh to maintain case diaries.

Cause lists published on the official website of the Supreme Court
(supremecourt.gov.bd) are publicly available. To help chambers avoid
missing a listed matter, our software checks the published lists for
the following day each evening and alerts the concerned chamber when
one of its cases appears. This involves automated, read-only requests
to the public cause-list pages, at a low rate (sequential requests
with delays, a few times each court evening), with clear attribution
to the official website and a disclaimer that we are not affiliated
with the Supreme Court or the Judiciary.

We respectfully seek your permission / no-objection for this limited
automated access, and guidance on any conditions the Court wishes to
impose — including preferred access method, timing, rate limits, or
attribution wording. If an official feed or API is available or
planned, we would gladly use it instead.

We will immediately adjust or suspend the access if so directed.
Contact: [name, designation, phone, email].

Yours faithfully,
[Name, designation, company seal]
```

## 5. Go / no-go checklist (commercial scheduling)

- [ ] Robots/terms check recorded in section 1
- [ ] Permission letter reviewed by counsel and sent; reply on file
      (or a documented risk decision by management if no reply)
- [ ] User-Agent contact token replaced with a real monitored email/URL
- [ ] Polite defaults verified in production env (delay ≥ 1000 ms,
      ≤ 4 runs/evening + 1 retry, Sun–Thu only)
- [ ] Disclaimer visible on every cause-list surface (UI, client
      notifications, reports)
- [ ] Kill switch known: disable timers/cron per
      `docs/legal/SCHEDULING.md` "Pausing / disabling"
