# MindCRM Legal hosting decision pack

**Research snapshot:** 14 December 2026 (Asia/Dhaka). Public list prices below are USD, not quotes. Re-check checkout, region availability, terms, tax and billing currency before procurement. No Bangladesh card conversion or tax estimate is asserted.

## Recommendation

For a small controlled pilot, keep the current Render-shaped application deployment and use a paid, separately backed-up PostgreSQL plan sized to measured load. Render is the lowest-friction path for this Node/Postgres stack because deployment, TLS, managed database and logs are available on one platform. At entry prices, a small paid web service plus the smallest paid Postgres tier is about **USD 13/month** before storage, file storage, workspace upgrade, messaging, taxes and backups; treat that as a minimum, not a production quote. A 1 GB RAM Postgres tier makes the same example about **USD 26/month**.

If operating cost is the overriding constraint and a named operator can own Linux security, backups, patching, monitoring and incident response, evaluate a 2 GB Singapore-region VPS. The listed Droplet compute is USD 12/month, but that is not an all-in managed legal-records service. Do not put live chamber data on a free/sleeping plan or an unbacked server. With no on-call operator, choose managed services and budget the higher recurring bill.

These are architecture recommendations, not a claim that any provider meets legal, privacy, residency, uptime or professional-confidentiality requirements. Confirm data-processing terms, location, access controls, recovery objectives and counsel requirements before using real client records.

## Cost comparison

| Option | Published baseline checked 14 Dec 2026 | Example monthly floor for a small always-on pilot | Not included / trade-off |
|---|---:|---:|---|
| Render | Web service: USD 7/month (512 MB); Postgres: USD 6/month (256 MB) or USD 19/month (1 GB RAM). Hobby workspace: USD 0; Pro workspace: USD 25/month. | USD 13 with minimum paid web+DB; USD 26 with 1 GB DB. Add USD 25 only if Pro workspace features are required. | Storage, backups/retention beyond plan, file/object storage, excess traffic, notification delivery, domain, taxes/FX. Simplest path; smallest DB is a constrained floor, not a capacity recommendation. |
| Self-managed VPS (DigitalOcean Basic, Singapore if selectable) | 1 GB/1 vCPU: USD 6/month; 2 GB/1 vCPU: USD 12/month. | USD 12 compute for 2 GB, with app and Postgres in one failure domain. | Backups, storage growth, offsite copies, monitoring, operator time, hardening, restore drills, mail/SMS, tax/FX. You own patching, database operations, firewall, TLS and recovery. |
| Railway | Hobby: USD 5/month, including USD 5 of resource usage. Rates: RAM USD 10/GB-month, CPU USD 20/vCPU-month, egress USD 0.05/GB, volume USD 0.15/GB-month. | USD 5 minimum subscription; actual app+DB usage above included credit is extra. For illustration, 1 GB RAM continuously is USD 10 RAM plus CPU and storage, so subscription is not the total. | Actual CPU/RAM, volumes, egress, backups and external object storage. Easy deployment, but variable usage needs alerts and spend controls. |
| Fly.io | Shared CPU 1x with 2 GB RAM: about USD 17.55/month; Managed Postgres Basic: USD 38/month plus database storage at USD 0.28/GB-month. | About USD 55.55 for one 2 GB machine and a Basic DB before storage/egress/IP. | Volumes/snapshots, egress (Asia Pacific listed at USD 0.04/GB), dedicated IPv4 and backups beyond included plan. Flexible, but sizing and operations require more platform knowledge. |

**Bangladesh budgeting:** multiply the USD invoice estimate by the card issuer's exchange rate on charge date; separately confirm foreign-currency transaction fees and applicable tax with the bank/accountant. This pack does not publish a BDT conversion because card rates and fees vary. Confirm provider billing requirements; this is separate from the chamber's client-fee methods.

## Decision gates

Before live pilot approval, record:

- Data location and provider contract/DPA review with counsel; location selection alone is not legal approval.
- Authentication, MFA, tenant isolation, fee permissions, attachment access and audit review.
- RPO/RTO, backup schedule, encryption and a witnessed restore.
- Named platform owner and substitute, alert recipient, incident contact and monthly bill ceiling.
- Database, files and backups tested together. Database backup alone does not recover uploaded documents.
- Support plan and export/exit path tested before importing identifiable client records.

## Migration sequence (Render to another target)

1. Create a change ticket, freeze edits during the cutover window, and export a fresh database backup plus private file-store inventory. Hash exports and record byte counts without client details in the ticket.
2. Restore the backup to an isolated destination database. Apply only reviewed migrations; verify migration ledger, row counts, tenant boundaries, RLS/grants and key relationships.
3. Copy private attachments with checksums and preserve object metadata/ACLs. Test access as an authorized user and denial as another tenant.
4. Configure secrets in the destination secret store; do not copy .env files into Git or tickets. Set database TLS verification, callback URLs, outbound mail and job timezone.
5. Run smoke checks on login, One View, case search, diary, fee-scoped views, file download, export, notifications in dry-run and cause-list preview. Confirm no real messages are sent.
6. Lower DNS TTL in advance if DNS is moving. Stop writes, take a final delta backup, restore it, validate counts, then switch endpoint.
7. Keep the previous deployment read-only and recoverable until sign-off. If validation fails, point DNS back and restore the verified pre-cutover backup; never permit two writable primaries.
8. After cutover, monitor errors, latency, job counts and backup completion; run a restore rehearsal. Delete old copies only under approved retention/deletion procedure.

## Sources checked

- Render pricing: https://render.com/pricing
- Railway pricing: https://docs.railway.com/pricing and https://docs.railway.com/pricing/plans
- Fly.io pricing: https://fly.io/pricing/
- DigitalOcean Droplet pricing and region list: https://www.digitalocean.com/pricing/droplets

**Unverified:** vendor prices and terms can change; region-specific availability was not checked in purchase flow; provider tax/FX; backup costs; required legal/data residency terms; actual MindCRM production usage, capacity and restore time. Revalidate at procurement.