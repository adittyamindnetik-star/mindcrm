# Release engineering policy — legal edition

## Versioning

The current backend package version at the reviewed base is `0.10.0`; this is
package metadata, not proof of a released legal-edition version. Keep legal
edition releases pre-1.0 until an owner approves a public compatibility policy.
After that decision, use Semantic Versioning for a published application/API
release: patch for compatible corrections, minor for additive compatible
capabilities, major for documented breaking changes. Increment only after the
release checklist and approval. Do not silently change a route/body contract
under a patch version.

Use reviewed annotated tags in a consistent form (for example `v0.11.0` once
approved). Keep database migration numbers monotonic and separate from product
version. Draft migrations 036 and 037 are not part of an approved release until
separately reviewed and tested. Maintain an explicit compatibility note for
clients when an API response or permission behavior changes.

## Changelog generator

`backend/scripts/release-changelog.cjs` groups non-merge commit subjects into
features, fixes, security, performance, docs, build/operations, tests,
refactoring and other. It requires an explicit `--from` ref, defaults `--to`
to `HEAD`, and either writes a new owner-only Markdown file or prints a
preview. It uses local git history only; it does not inspect diffs or send data
externally.

```sh
cd backend
node scripts/release-changelog.cjs --from v0.10.0 --to HEAD --dry-run
node scripts/release-changelog.cjs --from v0.10.0 --to HEAD --out ../CHANGELOG-LEGAL.md
```

Review generated text before publishing. Commit subjects may contain internal
references; remove private details and verify categories. Merge commits are
excluded; nonconventional messages appear under “Other.”

## Deployment smoke checks

`deploy/scripts/smoke-test.sh` checks `/v1/health` and, when both optional auth
environments are supplied, `/v1/legal/today`, a one-row `/v1/legal/board`, and
a day `/v1/legal/diary`. It prints only HTTP status, not response bodies.
The script uses a protected temporary curl config and removes it on exit. Use a
short-lived test identity with legal:read and a nonproduction workspace when
possible; never paste a production token into shell history. Smoke success does
not verify RLS, fee privacy, database migration safety, backups, external
provider delivery or court-data correctness.

## Feature flag design

Feature flags should be added only through a reviewed, typed server-side
registry. See `FEATURE_FLAGS.md` for ownership, targeting, audit, fail-closed
and cleanup requirements. Navigation visibility is not an authorization check.
