# Mobile admin Shop product editor

The owner asked for the new and edit product screens to work at 320px in English and Portuguese without changing the desktop workflow. The admin routes use `AdminShopForm` under `apps/web/src/components/`; only this editor opts in to the Shop layout of `CroppedImageField`. Keep the public shop, admin Shop list and dashboard, and other image-field callers unchanged.

Use the existing image actions to upload, crop, replace or remove a photo. Review product shows the photo, title, description, EUR price, all stock counts and visibility before saving. A missing product links back to the admin Shop. Keep the existing action payloads, upload format and dimensions, permissions, and separate delete confirmation.

Build the admin app and run `apps/admin/test/shop-product-editor.browser.mjs` as documented in its header. The test uses WebKit, synthetic sessions, and a loopback-only API with in-memory writes.

Acceptance: new and edit forms fit 320px without clipping, including empty media and long text. Crop, review, success, and delete dialogs stay usable with keyboard and touch, and pending or failed actions retain the entered data. Desktop still shows the photo beside the form.
