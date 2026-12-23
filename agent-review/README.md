# CountRelay · local agent review

Find shelf discrepancies even when the totals agree. Node.js 20+ runs the included CountRelay engine offline. No install, store connection, file writes or adjustment export.

Run from the unpacked folder containing `engine.js`, `balanced/` and `agent-review/`.

```sh
node agent-review/review.cjs --sample
node agent-review/review.cjs opening.csv count.csv latest.csv
node agent-review/review.cjs opening.csv count.csv
```

The synthetic sample has five equal totals across two SKUs, two locations and all stock. It returns `review` with four differences (−2, +2, +2, −2). Ask a person to check labels and variants and recount **all four shelves without seeing expected quantities or differences**. Offsets alone cannot establish a transfer.

## Inputs

Use unedited [Shopify All states inventory exports](https://help.shopify.com/en/manual/inventory-and-locations/setup/inventory-csv) for opening and optional latest inventory. Blank `On hand (new)` columns are fine. The CLI accepts standard inventory headings, including both `Option1` and `Option 1` formats. Unsupported headings such as `Warehouse` or `Counted` in either export return `csv`. Preserve the originals and have a person investigate any conflicting fields before obtaining a fresh export.

The second file must contain exactly **`SKU`, `Location`, `Counted`** in any order, with this capitalization. Use a fresh physical count, preserve SKU text and record absolute whole units, including verified zeros. Blanks stay unresolved. The CLI never infers a location.

Aliases, missing headings and extra columns (even an empty `On hand (new)`) return `csv`. Use the CountRelay web app for manual source checks or prepare a clean copy from verified physical counts. Never relabel an inventory export, old adjustment, report or difference as a count. The CLI cannot verify when or how numbers were collected.

Use regular UTF-8 `.csv` files on trusted local storage, up to 15,000,000 bytes, 50,000 data rows and 128 columns each. Use physical paths without symlinks. URLs, directories, pipes and binary input are rejected. Keep paths and results private. Shell history or a calling agent may retain them.

## One JSON line on stdout

- Exit 0 means the comparison ran. `matched` covers only the supplied records and requires every row to match with no warnings. The CLI cannot detect a location omitted from all three files or old balances copied into the three count columns. Identical snapshots cannot rule out transactions between exports. Any discrepancy, blocked row or warning yields `review`. Neither status authorizes a stock change.
- `matched`, `differences`, `blocked` and `warnings` are counts. Warnings can indicate a missing latest export, incomplete stock columns or latest-only pairs excluded from the rows. Check the original files locally.
- Each row has `status`, signed `diff` (count minus opening), and one-based `sourceRows` arrays for opening, count and latest. Missing references use `[]`. Blocked rows (`invalid`, `missed`, `unknown`, `duplicate`, `collision`, `moved`) have a null difference. Other rows are `matched` or `difference`.
- `offsetGroup` links differences that cancel across locations for one SKU, numbered from 1 through `offsetGroups`, otherwise null. `totals` counts equal SKU and location sums and marks overall equality with 1 or 0. It is null for blocked rows, warnings or offsetting SKU differences that fail the engine's checks.
- Exit 2 returns `{"status":"error","code":"file"}` or another fixed code from `usage`, `size`, `encoding`, `csv` and `internal`. No source text or paths are returned.

Individual review is free. Shared staff use and real-store adjustment exports require a paid license. Team covers one business. Agency covers one operator or agency and up to five client businesses. Keep client files separate. Do not resell the software.
