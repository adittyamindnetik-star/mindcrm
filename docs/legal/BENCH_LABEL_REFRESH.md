# Weekly Supreme Court bench-label refresh

## Source and limitations
The monitor reads the dated public cause-list HTML URLs already used by the project: Appellate Division and High Court Division. The official site has division-specific cause-list links; these pages expose dated courtroom headings, while benches can be reconstituted. A displayed label is therefore a dated observation, not a durable court identifier or legal statement. Do not silently replace the production snapshot; review the generated diff and update the map with the observation date and source URL.

Sources: Supreme Court of Bangladesh, official home/cause-list links: https://www.supremecourt.gov.bd/ ; Appellate list endpoint used by the project: https://www.supremecourt.gov.bd/web/cause_list_print_app.php ; High Court list endpoint used by the project: https://supremecourt.gov.bd/cl/cause_list.php . The site navigation identifies separate Appellate Division and High Court Division cause lists. (Checked 2026-12-15 via public web references; direct robots.txt fetch was not available in the research browser.)

## Running
Dry-run is the default:
`node backend/scripts/reprobe-bench-labels.cjs`
It prints the count, date and domains without contacting the court site. For an authorized weekly check, provide a monitored contact and explicit flag:
`MINDCRM_PROBE_CONTACT=ops@example.org node backend/scripts/reprobe-bench-labels.cjs --probe --report=bench-label-diff-YYYY-MM-DD.json`
The script checks each origin's robots.txt first and stops if it cannot read the policy or if a requested URL is disallowed. It identifies itself, requests lists sequentially with at least a 1.5-second delay, retries a single 429/5xx after a delay, then halts on repeated throttling/server errors. Reports are created exclusively (never overwrite existing files). Labels and bench composition are proposed observations; no write-back to bench-map.json occurs.

## Weekly operating procedure
1. Confirm the court has not changed access rules, terms or robots policy; obtain any needed written authorization before automated commercial use.
2. Run dry-run, then run the explicit probe only when authorized.
3. Review changes, missing headings and failed IDs against the official current list; separately confirm whether the division was sitting.
4. Update the mapping manually with observation date/source URL and retain the diff.
5. If labels changed due to reconstitution, display the new dated label for that date only. Keep historical entries associated with the old date/label.
6. Stop if robots denies access, response layout changes, throttling repeats, or the site returns an unexpected page. Do not increase request frequency to fill gaps.

Unverified: the site robots.txt policy and permission for automated weekly retrieval could not be verified in this task; no live page requests were made by this script. Contact the Supreme Court ICT/Registrar for permission before enabling scheduled production probes.
