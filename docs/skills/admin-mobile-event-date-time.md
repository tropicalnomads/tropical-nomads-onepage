# Admin event date and time on iPhone

Julio asked to fix the Date and time card on the mobile admin Details form. The Starts and optional Ends groups in `AdminEventForm.tsx` give each native date and time control its own row below 768 px. `AdminEventSchedule.module.css` keeps WebKit's intrinsic control paint inside each row and shows focus on the control border. Desktop keeps paired columns.

Keep the native inputs, labels, required checks, automatic next-morning suggestion, and timezone conversion. Clearing the end date still clears and disables its time. Changing the timezone must not change the wall time entered in the form.

## Acceptance checks

- In EN and PT production WebKit at narrow iPhone widths, blank and filled controls stay inside the card with aligned, non-overlapping 44 px tap targets and visible focus. An artificially oversized native control must not spill or take taps outside its row.
- Timezone search and selection work. An invalid schedule is not submitted. Save and reload preserve an overnight schedule and a schedule with no end in the selected timezone.
- Desktop retains side-by-side date/time pairs. No other admin section changes.

Run the production build and the authenticated loopback fixture in `apps/admin/test/create-event.browser.mjs`. It only writes synthetic drafts in memory. Use `EVENT_SCHEDULE_SCREENSHOT` to capture the verified Portuguese card.
