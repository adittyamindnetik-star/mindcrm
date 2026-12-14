# Feature flag design — proposal, not wired

No new feature-flag runtime was introduced in this phase. If the chamber edition
adds one, use a server-side registry with explicit owners, safe defaults and an
audit trail. A flag is not a permission and must never bypass authentication,
tenant isolation or `legal:fees` checks.

## Flag contract

Each entry should define: stable key, type, default, owner, purpose, creation
and expiry/review date, permitted targeting attributes, fallback behavior,
rollout cohort, rollback action, and removal ticket. Prefer a small typed set
(Boolean/on-off, percentage, or allowlisted tenant cohort) over arbitrary
expressions. Reject unknown keys and malformed values.

## Safety rules

- **Fail closed** for flags that enable external messages, file sharing,
  privileged exports, portal exposure, or irreversible writes.
- Resolve server-side using authenticated tenant context. Do not trust browser
  supplied tenant IDs, query parameters or local storage as flag authority.
- Flag targeting may narrow availability but cannot grant a permission. Every
  API remains protected by route authorization and RLS.
- Log flag changes with actor, key, old/new value, scope, reason and timestamp;
  do not log client content or secrets. Limit changes to authorized owners and
  support two-person approval for sensitive flags.
- Roll out to a fictional/staging cohort first, then a named pilot allowlist.
  Monitor errors and a documented health signal. Define an immediate off switch.
- Keep configuration versioned and review changes. Do not expose secret values
  or internal tenant identifiers to public UI.
- Set an expiry/removal date. Delete the flag and dead branches after rollout;
  avoid permanent flag combinations that create untested states.

## Review questions

For each proposal, ask who can enable it, which tenant data it affects, what
happens if config is unavailable, whether the flag changes data semantics, how
to roll back without losing records, how changes are audited, and who verifies
the cohort. Edition visibility and permissions remain separate decisions.
