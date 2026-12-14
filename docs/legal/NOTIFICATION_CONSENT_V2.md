# Notification consent policy module (standalone)

`backend/src/notification-consent.ts` is a pure eligibility helper. It
recognizes explicit opt-in/opt-out keywords in English and Bangla, records a
channel-scoped state, and checks configured quiet hours (default example:
21:00–08:00 Asia/Dhaka). It sends nothing and is not wired into API routes.

Only exact normalized keywords trigger state changes; ordinary sentences are
returned as `other` for staff review. Quiet-hour defaults are product settings,
not a statement of legal requirements. A chamber should confirm consent text,
keyword list, evidence retention, and permitted reminder schedule with counsel
before use. Manual opt-outs must also be honored if a provider does not deliver
the keyword event. This phase does not claim compliance with any law or provider
policy.
