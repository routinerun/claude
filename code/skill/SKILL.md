---
name: invoice-check
description: Checks a supplier invoice against its purchase order and lists every difference. Use when the user gives an invoice or asks whether an invoice is right.
---

# Invoice check

1. Read the invoice and find the PO number.
2. Open the purchase order: `orders/<PO>.csv`.
3. Compare line by line: item, quantity, unit price, tax.
4. List every difference as a table: line, invoice, order, difference.
5. If there is none, say "The invoice matches PO <number>."

For the tax rules of each country, read `tax.md` in this folder.
