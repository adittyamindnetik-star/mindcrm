# Archive search indexing design

Proposed architecture for authorized chamber search. This design does not enable indexing or change existing access controls.

## Index contents

Index a workspace ID, matter ID, document version ID, page reference, language, approved metadata, extracted text, checksum and indexing version. Limit indexing to documents approved for search. Exclude privileged or restricted material unless the access model can enforce its restrictions. Keep original scans in protected storage and treat the index as sensitive derived data.

Use a durable indexing queue keyed by document version. Process only after verified ingestion. Retry transient failures with bounded backoff and expose indexing status. A new version supersedes the old version. Record tombstones for deletion and access changes, and reconcile index entries against the source inventory.

## Authorization

Apply workspace and matter access filters before returning results. Recheck authorization against the authoritative source before showing snippets or opening files. Never expose counts, titles, snippets or suggestions from inaccessible records. Fail closed if permission checks are unavailable. Remove revoked content promptly and measure the lag. Search results link to authorized source versions.

## Language and retrieval

Start with exact case numbers, document IDs and metadata. Add Unicode-aware text search for English and Bangla, preserving original text alongside normalized forms. Evaluate tokenization and OCR errors with advocate-reviewed samples. Do not silently equate different party names. Display page references and allow staff to report false matches.

## Acceptance checks

Test tenant isolation, revoked access, restricted documents, deletion and restore, stale index entries, duplicate jobs, mixed Bangla and English text, OCR errors and malformed queries. Verify no forbidden snippets or counts leak. Measure indexing delay, search latency and retrieval accuracy on a fictional evaluation set. Establish targets with the chamber after measurement.

The choice of search engine, tokenizer and operational latency targets remains open. No live index or performance benchmark was run.
