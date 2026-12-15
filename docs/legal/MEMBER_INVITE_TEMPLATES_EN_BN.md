# Member invitation and onboarding templates

Draft communications for approved workspace administrators. Confirm the recipient and role before using an invitation. Send access links only through the approved private channel. Never include passwords, recovery tokens or invitation tokens in tickets or shared documents.

## Invitation

EN

Subject — Invitation to {{chamber_name}} workspace

Hello {{member_name}}, you have been invited to {{chamber_name}} as {{role_name}}. Use the private invitation delivered through {{approved_channel}} and sign in with {{invited_email}}. The invitation expires at {{expiry_timezone}}. If you did not expect this invitation, contact {{admin_contact}}.

BN

বিষয় — {{chamber_name}} ওয়ার্কস্পেসে আমন্ত্রণ

প্রিয় {{member_name}}, আপনাকে {{role_name}} হিসেবে {{chamber_name}}-এ আমন্ত্রণ জানানো হয়েছে। {{approved_channel}}-এ দেওয়া ব্যক্তিগত আমন্ত্রণ ব্যবহার করে {{invited_email}} দিয়ে সাইন ইন করুন। আমন্ত্রণের মেয়াদ {{expiry_timezone}} পর্যন্ত। আমন্ত্রণটি প্রত্যাশিত না হলে {{admin_contact}}-এ যোগাযোগ করুন।

## First sign-in

EN — Sign in with the confirmed email used for the invitation. Complete the approved password setup and MFA steps if requested. Check your workspace and role. Open One View and report unexpected access to {{admin_contact}}. Never share your password or OTP.

BN — আমন্ত্রণের নিশ্চিত ইমেইল দিয়ে সাইন ইন করুন। প্রয়োজন হলে অনুমোদিত পাসওয়ার্ড সেটআপ ও MFA সম্পন্ন করুন। ওয়ার্কস্পেস ও ভূমিকা যাচাই করুন। One View খুলে অপ্রত্যাশিত প্রবেশাধিকার {{admin_contact}}-এ জানান। পাসওয়ার্ড বা OTP শেয়ার করবেন না।

## Expired or revoked

EN — Your invitation is no longer available. Contact {{admin_contact}} to confirm whether a new invitation is appropriate. Do not forward the old link.

BN — আমন্ত্রণটি আর কার্যকর নেই। নতুন আমন্ত্রণ প্রয়োজন কি না জানতে {{admin_contact}}-এ যোগাযোগ করুন। পুরোনো লিংক অন্যকে পাঠাবেন না।

## Administrator checklist

Verify identity and least privilege. The current invitation path requires Admin and an enabled invitation configuration. It does not invite an Admin role. Check the actual role permissions and expiry. The current implementation may return a temporary password if setup email delivery fails. Review that fallback before use and handle any credential through an approved secure process. Confirm claim by the intended verified email and revoke unused invitations. Never imply that a submitted email guarantees delivery.

On departure, deactivate membership and review active sessions, pending invitations and audit records. Test access denial. Review role changes and document approval.
