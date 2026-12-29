# Share a saved social post

Open an admin Social post and choose **Publish → Share post**. After preparation, choose **Open share menu** to send the saved description and one artwork file through the device. Share uses the Publish tab’s approved-or-latest artwork, preferring the post’s own format. If the device can’t attach the file, use **Download artwork** alongside **Copy description**.

The owner asked for a Share button to send a post to other people.

- Problem: A phone can drop the tap’s permission to open the native share menu while waiting for an artwork request.
- Options: Fetch during the share tap, preload every post’s artwork, or prepare only when Share is opened and require a second tap.
- Why: Preparation is on demand; the second tap calls Web Share immediately. Only the saved description and artwork are included, never the draft URL, export metadata, or credentials.

`ShareSocialPost.tsx` in the admin components owns the interaction; `social-post-share.ts` selects and bounds the file and builds the native payload. Run `pnpm --filter tropical-nomads-admin test` and `pnpm --filter tropical-nomads-admin lint`.

## Acceptance criteria

- On a narrow WebKit viewport, opening Share prepares the existing authorized file but does not open the native menu. Tapping the ready button hands off the saved caption and artwork with user activation.
- A browser with no native share or file support has working copy and authenticated download options. Missing and unreadable artwork do not prevent sharing a saved caption.
- Cancel and blocked sharing give different feedback and allow retry. No route changes a draft, channel, or approval, sends to a social network, or exposes a private link.
