# Diagnose admin server-rendering failures

The owner asked to enable Amplify SSR logs to diagnose the live Social Media error.

- Problem: Amplify access logs can confirm a route returned 500, but do not include the application exception.
- Options: Attach a generic console-created role, or manage an admin-only log group and service role in the existing stack.
- Why: The `tn-frankfurt-amplify-admin` CloudFormation stack now owns the role and its 30-day log group. The public Amplify app, Cognito, and operational data are unchanged.

On an existing stack, set `AdminLoggingAppId` in `infra/frankfurt/amplify-admin-app.yaml`'s change set from its `AppId` output, preserving the existing Cognito parameters. Leave it empty on first creation. Review the change set for an in-place `AdminApp` IAM role update and no changes outside this stack. Inspect `/aws/amplify/<AppId>` in CloudWatch for new errors; entries from before logging was enabled are not recovered. Use exception classes, digests and scoped counts when sharing evidence, not raw request or post contents.

## Acceptance criteria

- The admin app keeps its existing app ID and domain; only its logging role is attached.
- The role trusts Amplify for this app in the existing account and can only write the admin log group.
- A new request reaches the enabled runtime log group. Run `node --test infra/frankfurt/test/templates.test.ts`.
