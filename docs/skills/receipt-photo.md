# Receipt photo

Admin can photograph or upload a receipt in Add expense. Grok 4.3 suggests the description, category, amount, and date. The admin still chooses the payer and saves the expense. The photo is not stored. The receipt panel shows the model name.

The reader lives in `apps/admin/src/receipt-grok.ts`. The API key is `XAI_API_KEY` in the gitignored `.env`. On AWS, the same name is a branch environment variable on `tropical-nomads-admin`. Do not put the key in the repo, the browser, or Amplify client config. If the key is empty, the form stays manual.

A receipt in another currency does not fill the amount. The admin enters the event currency by hand.
