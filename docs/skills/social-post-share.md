# Share a saved social post link

Open an admin Social post and choose **Publish → Share post link**. The device receives only the direct `/social/<postId>` link. If the browser has no native share, the button copies the link. If native sharing is blocked, use **Copy link**; if clipboard access fails, select the displayed link manually.

The owner asked to share the link, not the description or artwork.

The link requires sign-in and the recipient’s existing permission to view the post. If it redirects to sign-in, sign in and open the link again. Sharing never publishes anything or grants access.

`ShareSocialPost.tsx` handles the interaction; `social-post-share.ts` builds the canonical link and hands it off synchronously while the tap still grants activation. Run `pnpm --filter tropical-nomads-admin test` and `pnpm --filter tropical-nomads-admin lint`.

## Acceptance criteria

- On narrow WebKit, the first tap hands off only the canonical URL, even for a draft without artwork or a description.
- When native share is unavailable or blocked, the browser can copy the same URL or display it for manual selection. Cancel does not copy anything.
- The recipient still needs access. No share action changes post status, writes to the draft, or sends caption or artwork.
