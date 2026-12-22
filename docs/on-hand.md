# Why Shopify on hand can be higher than available

A counter finds 20 units on a shelf. A sales report shows 13 available. Before recording a seven-unit gain, compare the inventory states for the same location and instant.

| Inventory state | Units | Counted in on hand |
| --- | ---: | ---: |
| Available to sell | 13 | 13 |
| Committed to orders | 5 | 5 |
| Unavailable, such as stock held for inspection | 2 | 2 |
| Incoming and not received yet | 8 | 0 |
| **On hand** | | **20** |

Here a count of 20 matches the stock record. A count of 19 leaves one unit to investigate. Confirm which bins and staging shelves were included, then check for receipts, transfers or order activity between snapshots. Avoid adding incoming units before receipt.

Shopify changed several inventory reports, including the end-of-month report, to use on-hand inventory starting October 1, 2026. Earlier dates keep their previous reporting basis. Check the report definition before comparing across that boundary. [Shopify report change](https://changelog.shopify.com/posts/inventory-reports-now-show-on-hand-quantity)

For a physical count, use the **All states** export and a second snapshot from the same locations. CountRelay compares the supplied snapshots. It cannot recover past quantities or detect two movements that net to zero. [Shopify inventory CSV documentation](https://help.shopify.com/en/manual/inventory-and-locations/setup/inventory-csv)

[Try the ten-row exercise](stocktake.md) · [Back to the project](../README.md)
