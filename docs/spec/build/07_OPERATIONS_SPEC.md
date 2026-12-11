# 07. Operations (running it)
Status: SPEC. Nothing is deployed. Staging and production need Cory's written go-ahead.

## Jobs
| Job | Calls | Cadence | Must be |
|---|---|---|---|
| Timer | `LouService.runTimer` | every 5 minutes | Safe to run twice at once or to replay; an email is recorded as sent only after it goes out |
| Purge | `LouService.purgeExpired` | nightly | Skips cases under legal hold |
| Backups | database snapshot | daily, keep 35 days | Restore tested before launch |

## Failure modes
| Failure | Effect | Response |
|---|---|---|
| Email provider down | Timer logs failures, retries next run | Alert if a case fails 3 runs in a row |
| One bad case in the timer | Others still go out (built) | Alert with case id only |
| Pipeline fails after payment | Case not opened | Alert, retry, refund past the margin (spec 02) |
| Database down | Homeowners see a plain "try again" | Status page; no data loss |
| Clock skew | Reminders early or late | Server time only; tests use a fake clock |
| Provider sends but we crash before recording | Possible duplicate email | Accept rare duplicate; never skip a send |

## Monitoring
Alert on: timer not run in 15 minutes, failed sends, reviews past estimate, refund spikes, purge errors, error rate. Dashboards show counts only, never content.

## Runbooks the engineer writes before launch
Late reviews; failed payment or refund; takedown or deletion request; suspected leak; provider outage; restore from backup.

## Environments and releases
Local, staging, production. No customer data in staging. A release needs: full check green (`npm run check`), migration reviewed, Cory's go-ahead for anything touching payments or public pages. Kill switch: a setting that stops new cases and leaves existing ones running.

## Support
Help contact address and reply time are open (recommend reply within 1 business day). Support never promises a verdict, never contacts the inspector, and uses only the approved health line.

## Requirements
OPS-004 timer is idempotent and per-case isolated (built); OPS-005 monitored jobs and a tested restore before launch.
