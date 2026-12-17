# 38 — Sheet import

**Status:** done. One import brings the 2025–2026 Parties overview into productions.

## Outcome

Admin can bring the sheet in from the year list. Each overview row becomes a show with `source: sheet`. Person splits are kept. The show result matches money in minus money out, and any gap sits on Conta Psy Groove. A party tab's lines replace that summary. The typed Enviado / Recebido / Balanço block is ignored. Running the import again replaces sheet-sourced shows and leaves shows created in the app.

Instagram, contacts, the shop quotes, and the tour splitter stay out.

## Depends on

- [33 — Production ledger](33-production-ledger.md).

## Tests

Dublin 20.11 keeps Gui at −€232,22 from the overview splits, and the show result matches the box minus the spend. A sample tab with a €10 cost and a €3 cash-in settles Gui at −€7 and ignores a typed €999 balance.
