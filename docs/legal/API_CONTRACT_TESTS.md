# Legal API contract-test note

`backend/tests/legal-api-contract.test.cjs` reads the base OpenAPI JSON document
(valid JSON is also valid YAML), synthesizes a request for each documented legal
operation, runs it through a fake fetch, and checks method, encoded path/query,
workspace and bearer headers, request-body JSON shape, success status, and
declared error schema.

## Coverage discrepancy

At the `legal/deep-build-10` base (`0e7e268`), `docs/legal/openapi.yaml` contains
48 legal operations. The requested 64-operation target is therefore not
verifiable from the supplied OpenAPI. The suite intentionally fails if the
documented operation count changes from 48 and records the 16-operation gap;
it does not invent endpoints or claim 64-route coverage. Update the OpenAPI from
verified route decorators before raising this expected count.

Run: `node --test backend/tests/legal-api-contract.test.cjs`.

This is a spec-driven fake-fetch harness, not a live server integration test.
Payload schemas in the OpenAPI are permissive in places, so this suite proves
transport shape coverage only where the document provides a schema.
