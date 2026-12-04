# Deployment checklist (PRD 10.16)
1. Create separate local, preview, staging and production databases in Neon. Select a region near the application; enable PITR and verify retention. Store connection strings in the host secret store. Test migrations on staging first; arrange weekly private logical backups and a restore drill.
2. Create private R2 buckets per environment. Scope credentials to the bucket; verify presigned expiry and upload limits. Never expose credentials to browsers.
3. Verify a sending subdomain in Resend. Publish the exact SPF and DKIM records shown by Resend, avoiding duplicate SPF records; configure DMARC and test delivery and suppression. Store API key and verified sender.
4. Obtain written Polar approval (D-29) before launch. Configure sandbox and production separately, listing product and signed webhook endpoint; test replay and reconciliation. Do not activate live checkout until approval.
5. Configure commercial hosting, HTTPS, environment isolation and five-minute authenticated tick. Run CI, preview journeys, staging migration, health smoke and performance tests. Founder approves production deployment; roll back on failed smoke.

## Environment inventory
Observed in env.ts and tool configs: DATABASE_URL (database), APP_ORIGIN (canonical HTTPS origin), AUTH_ENABLED (flag), AUTH_SECRET (32+ characters), AUTH_RESEND_KEY (Resend key), AUTH_EMAIL_FROM (verified sender), TRACKING_SALT_SECRET (32+ characters), NODE_ENV and CI (runtime supplied).
Planned integrations require R2 account/bucket/scoped credentials, Polar token/product/webhook secret, cron secret, pixel encryption key, YouTube key and observability settings. Names not yet confirmed; Backend must define them. Never use real values in docs.
