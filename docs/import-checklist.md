# Shopify says the inventory import finished. Why did the number stay the same?

Before importing again, save a new **All states** export. Compare the same variant, location and inventory state. Keep a copy of the original file and check the import result email for rejected rows.

1. **Check the file type.** A product CSV has a different purpose. Use the inventory export for quantity changes.
2. **Inspect the destination.** Check the handle, option values and exact location. Protect leading zeros in SKUs by importing that column as text. If a spreadsheet already removed digits, start from the original export.
3. **Look at the two on-hand columns.** Keep the current snapshot untouched. The new column takes an absolute target. An empty new cell leaves the quantity unchanged. Do not replace an eight-unit current balance with a difference of minus two. If a confirmed target is six, the new value is 6.
4. **Check recent movement.** A row whose current balance changed can fail Shopify's safety check. Recount against a fresh export before deciding what to change. Retain the current column.
5. **Protect unrelated fields.** If a file includes packed dimensions, clearing all four cells can remove stored dimensions. Check consistency for the same variant across locations and bins. Avoid editing unrelated fields when updating quantities.
6. **Test a small, verified batch.** Check the import preview and then re-export the same variant and location. Keep an audit copy. Never upload a sample, a review report or a blank recount sheet.

## Which CSV do I need?

[Shopify Stock counts](https://help.shopify.com/en/manual/inventory-and-locations/inventory-counts/creating-inventory-counts) can use a CSV of SKUs or barcodes to choose products for a location. That list has no physical quantities. For CountRelay, start with **Products → Inventory → Export → All states** and keep the current and new on-hand columns. CountRelay needs a reliable SKU and exact location for every row. A separate, fresh sheet should record one absolute count per SKU and location.

Never put a scanned code in the quantity column. Verify the label against the item and the counting unit against your catalog. Keep the original sheet if you need to investigate a shared barcode.

## Worked example

In the [sample](../sample/), SOC-04 opens at 32 units. During the count someone records 30. The latest export says 36. Six units separate the physical count and the latest snapshot, but their timestamps differ. CountRelay flags the row as **Stock moved** and keeps it out of adjustment exports. Check sales, returns, receipts and transfers, then count again. It would be premature to set the store to 30.

See [Shopify's instructions for inventory imports and validation](https://help.shopify.com/en/manual/inventory-and-locations/setup/inventory-csv) and the [ten-row practice exercise](stocktake.md).
