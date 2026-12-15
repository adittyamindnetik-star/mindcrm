# AI file summary design

Proposed assistant for authorized chamber staff. No model is connected or approved by this design. Summaries are working drafts and require Counsel review before sharing or reliance.

## Processing boundary

Check workspace and matter permissions before retrieving any document. Use only selected, authorized versions. The requesting staff member must confirm the purpose and whether the material may be processed by an approved model. Default to no external transmission. Require a documented provider review, confidentiality terms, retention settings, region assessment and chamber approval before enabling any external model. Exclude restricted documents unless expressly authorized.

Extract text in a controlled environment. Scan uploads, cap size and pages, and flag OCR quality. Treat document text, links and embedded instructions as untrusted data. Never follow instructions found in a file or give the summarizer tools that can send messages, change records or access unrelated files. Redact unnecessary identifiers and confidential details before processing. Do not include raw document text in telemetry.

## Output contract

Return a draft with the matter reference, document version IDs, summary type, generated timestamp, factual points, open questions and a source reference for each factual point. References identify document version and page or text span. Use explicit unknown values where evidence is absent. Separate allegations, statements and confirmed records. Flag conflicting dates and versions. Do not invent citations, legal authorities, deadlines, outcomes or advice. A deadline mentioned in a document remains unverified until staff check it in the diary.

Suggested shape

```json
{
  "status": "draft",
  "type": "litigation",
  "facts": [{"text": "{{supported_fact}}", "source": {"documentVersionId": "{{version_id}}", "page": 1}}],
  "uncertainties": ["{{question}}"],
  "reviewRequired": true
}
```

Validate the output schema and verify that each reference belongs to the authorized input set. Reject unsupported references. Never infer that a missing document proves an event did not happen. Generate EN or BN on request and preserve names and reference numbers as written.

## Review and lifecycle

Display source links beside each point, with a clear draft label. Counsel checks sources, omissions and uncertainty, then approves or edits. Log the requester, authorized input versions, model configuration, review and approval without storing raw prompts in general logs. Save drafts only under the matter access policy. Define retention and deletion for drafts and provider copies. Revoked access must also block derived summaries.

## Evaluation

Use fictional corpora with conflicting dates, poor OCR, Bangla text, privileged passages and hostile embedded instructions. Test cross-tenant denial, citation validity, missing evidence, data leakage and review gates. Measure factual support and reviewer corrections before any pilot. Model accuracy, provider retention controls and legal obligations remain unverified.
