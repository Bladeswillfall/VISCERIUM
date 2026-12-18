# Privacy operations and release gates

This is an operational checklist for the UK, EU and US legal audit. It does not establish legal compliance. Keep completed assessments, provider contracts, personal information and credentials outside the public repository.

## Analytics and storage

1. Record the live Rybbit version and site settings. Confirm session replay, copy tracking and form interaction tracking are disabled. Check for dashboard-injected Cloudflare analytics.
2. Inspect a clean browser session with dummy values on the contact form, search and comments. Confirm no input values, drafts, personal URLs or credentials enter analytics requests. Inspect the enabled tracking fields and storage in the browser.
3. Test the analytics preference in PR #146 with both configured providers. Verify that opting out stops collection after reload. Check storage-disabled and private browsing states.
4. Establish the lawful basis and device-storage exception for each active technology. If the statistical exception cannot be relied on, require prior consent for optional analytics. Check EU member-state rules separately. Do not claim that cookieless or self-hosted analytics is exempt.
5. Confirm the retention period for raw Rybbit events. The Privacy draft no longer pre-commits to the earlier 60-day target. Complete the existing backfill and source-comparison checks before changing raw retention, then keep individual-level information only for the period justified by the analytics route actually used. Record the actual deployed period.

For the new property allow-list, first run the archive against an isolated ClickHouse copy. Compare interaction totals and exact unique counts at the new grouping grain. Review Metabase reports that use event properties. The new query deliberately drops unknown properties and unrecognised targets. It does not change raw events. Do not merge until the owner accepts the reporting changes.

Existing aggregates are not automatically sanitised. Inventory previous rows for unnecessary or personal values. Decide how to regenerate affected periods from retained raw data. For periods without raw data, do not sum exact distinct counts across merged rows. Assess deletion or restricted retention instead. Review pathnames, referrers, event names, tags and UTM values independently.

## Data retention and rights

- Record purposes, lawful bases, data categories and actual retention criteria for Rybbit, Remark42, D1 Kudos, contact mail, infrastructure logs and backups.
- Preserve the owner's existing no-expiry Kudos decision until a documented necessity assessment supports a change. Provide a private process for access, correction and deletion requests. Confirm what can be identified from the reader's browser token. Do not request extra identifiers without a reason.
- Verify Remark42 export/deletion, D1 deletion, contact email removal and backup expiry. Document how restores avoid resurrecting previously deleted records. Use a disposable test identity.
- Assess archived World Anvil comments and Webmentions under the relevant transparency and lawful-basis requirements. Review public Git history separately. Do not promise deletion of copies outside VISCERIUM's control.
- Establish a working private complaints route. Log requests privately, verify identity proportionately, meet applicable response deadlines and record outcomes.
- Maintain a breach response procedure with risk assessment, evidence preservation, applicable notification deadlines and escalation contacts.

## Providers and legal identity

Confirm the current controller and publishable contact details. Assess the ICO data protection fee. Maintain a private provider register with roles, purposes, locations, contracts and transfer safeguards. Check Cloudflare, IONOS, Proton Mail, Resend, GitHub, Webmention.io, optional Google Web Risk and any additional active provider. Verify the separate contact Worker before publication. Assess EU GDPR territorial scope and any representative duty.

## Community and accessibility

- Assess whether children are likely to access the service, the Children's Code, applicable GDPR consent ages and COPPA. Do not introduce an age gate or identity verification until the required participation policy is established. If a restriction is needed, enforce it at authentication and comment API boundaries, including anonymous access.
- Treat the Online Safety Act limited-functionality exemption as unavailable while Remark42 allows replies to other users' comments. Ofcom states that the exemption does not apply when users can interact with user-generated content. Complete the in-scope service assessment and reassess if replies are disabled. Assess EU DSA hosting and platform duties separately. Reassess before adding independent forums, messages, posts or media uploads.
- Verify the reporting, moderation and appeal process. Confirm the copyright complaint and counter-notice process. Decide whether to seek the US DMCA Section 512 hosting safe harbour for user comments. If so, implement its conditions, including a registered public agent and a reasonably implemented repeat-infringer policy. Registration is not a general prerequisite to publish the Codex. Assess UK and EU duties separately.
- Keep uploads disabled. Verify the existing Caddy, Remark42 and comment gateway protections after deployment.
- Complete manual keyboard, assistive-technology, mobile and zoom review alongside Axe checks. Confirm the accessibility review date and known limitations in PR #146.

## Before commercial launch

Do not implement newsletter or billing features solely for this audit. Before launching marketing email, verify UK PECR, relevant EU rules and US CAN-SPAM permission, unsubscribe, suppression and sender information. Before paid subscriptions or sales, assess UK and EU consumer contract rules, California renewal rules, accessible checkout, pricing, affirmative consent, cancellation, reminders, refunds and business disclosures. Distinguish donations from paid benefits.

## Official starting points

- [ICO](https://ico.org.uk/for-organisations/)
- [Ofcom online safety](https://www.ofcom.org.uk/online-safety/)
- [EU GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- [EU Digital Services Act](https://eur-lex.europa.eu/eli/reg/2022/2065/oj)
- [FTC COPPA](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa)
- [US Copyright Office DMCA directory](https://www.copyright.gov/dmca-directory/)

Record the applicability decision and supporting evidence privately. Reconcile the policy drafts in #146 with the deployed configuration before publication.
