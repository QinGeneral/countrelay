# CountRelay

[Try the two-location example](https://countrelay.deed.page/#sample) · [Watch 24 seconds](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay-demo.mp4) · [中文操作指南](https://countrelay.deed.page/zh.html)

**Five totals agree. All four shelves are off.** [Try the four-row example](https://countrelay.deed.page/four-rows.html#sample) · [Watch the 30-second walkthrough](https://github.com/QinGeneral/countrelay/releases/download/review-1.0.0/CountRelay-24-en.mp4) · [中文视频](https://github.com/QinGeneral/countrelay/releases/download/review-1.0.0/CountRelay-24-zh.mp4)

For local scripts and agents, the [Node.js review tool](https://github.com/QinGeneral/countrelay/releases/download/review-1.0.0/CountRelay-review-1.0.0.zip) returns one JSON line with signed differences and source row numbers. It cannot write to your store or create an import file. A match only covers the rows supplied. [Input and output guide](https://github.com/QinGeneral/countrelay/blob/review-1.0.0/agent-review/README.md)

**Offline Shopify inventory reconciliation by SKU and location.** Start with a Shopify inventory export and a physical count. A second export can flag quantities that changed while people were counting.

[Download the single HTML file](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay.html) · [Download the complete kit](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay-kit.zip) · [See the example files](sample/)

> **Use v1.1.6 or later.** Check the version in the footer. A saved adjustment file can look identical to a new physical count. Start with fresh shelf counts and never reuse proposed changes as counts. Earlier versions could also accept pasted report rows or miss conflicting product details. Invoice requests and feedback open in a separate tab. Your inventory stays in the original tab.

**Check the final number.** If stock was 11 and you counted 14, enter 14. A column such as Differens, Avvik or Verschil might show the change of 3. Older versions could accept that column if selected manually or through a saved mapping. Copy only fresh counts into a clean sheet. Check every proposed zero against a physical count. Some systems fill in 0 for unscanned items. CountRelay cannot tell how a zero was created.

**Keep barcodes out of the count.** Earlier builds could let a number from Variant Barcode become a physical quantity through manual mapping. In the count sheet, a recognized barcode shared by different SKUs now holds those rows for review. Codes are compared as text after trimming outer spaces. Keep leading zeros. Check units before confirming a sheet with a Unit or UOM column. CountRelay does not convert cases to pieces.

**Save the full review.** Choose **Export**. If the dialog shows hidden rows, choose **Show all … rows**, check the locations, then reopen **Export**. Under **Review report**, choose **Save CSV**. A verified zero stays 0. A missing count stays empty with status **missed**. A blank cell on an existing count row is **invalid**. Check the locations included in your source files. Items absent from every file cannot appear in this report.

**Check the actual product.** A bowl wearing a valid mug label will scan as a mug. Verify the item, variant and unit against an independent catalog before counting. Product names never substitute for SKU or location. When supplied, conflicting nonblank names in recognized fields such as Title and Product hold the row for review. Check the source lines, including any translation or rename. Missing names and matching labels cannot establish what is on the shelf.

Use absolute counts. For example, if stock rose from 9 to 10, enter 10. Sheets with recognized report fields such as Difference, Diferencia or Diferença must be replaced with a clean physical count. Confirm the source of manually mapped custom quantity columns. The tool cannot recognize every heading or infer what a renamed number means.

**One quantity per row.** If two recognized quantity fields disagree, the affected row stays out of the update even when you pick a column manually. An unfamiliar numeric field can also cause a hold. For example, a column for carton size can look like a second count. Keep your originals. Verify the source, export a copy with SKU, Location, the verified product name if available, and one fresh Counted column. Set aside unresolved rows. Never delete conflicting evidence just to enable an export.

## Eleven units in both reports. Two shelves still need attention.

| SKU | Location | Starting on hand | Counted | Difference |
| --- | --- | ---: | ---: | ---: |
| KEY-06 | Main store | 8 | 6 | −2 |
| KEY-06 | Warehouse | 3 | 5 | +2 |
| **Total** | | **11** | **11** | **0** |

In the [online example](https://countrelay.deed.page/#sample), choose **Recount this view**. In the downloaded `CountRelay.html`, choose **Check locations** first. The worksheet includes both locations and hides the expected quantities. A transfer, a misplaced box or a counting mistake could explain the discrepancy. Recount both locations before changing the records.

![CountRelay showing a hidden stock discrepancy and a blind recount for both locations](docs/walkthrough.webp)

<details>
<summary>Desktop preview</summary>

![CountRelay sample showing missed rows, a difference and a change during counting](docs/review.png)

</details>

## Can every total match while every row is wrong?

Two products, two locations and 24 units. [Try the five-total check](balanced/stocktake-test.md) or [open the four-row example](https://countrelay.deed.page/four-rows.html#sample). The practice files are included in the kit.

## Review your own stocktake

1. Save a fresh **All states** inventory CSV from Shopify before the count. Keep the unedited original.
2. Record absolute counts using [this blank template](sample/physical-count.csv). Keep SKUs as text, enter one row per SKU and location and leave uncounted items blank. Use 0 only after someone verifies there are no units. If 10 were expected and you counted 12, enter **12**. Never paste a difference of 2 into a count. Once copied without its original headings, it looks like a genuine count of two.
3. Choose **Use my files**. Select the original export and the physical count. If you filled in **On hand (new)** yourself, confirm that the numbers came from this count. If you're unsure, get the original count sheet first. If orders or receipts continued during counting, add a fresh export taken afterwards.
4. Open **Needs review**. Export a review CSV or print a blind recount sheet. Select a row to see the source lines. No store is connected, and the tool cannot change a store.

CSV and TSV files must be UTF-8. Each file supports up to 15 MB, 50,000 data rows and 128 columns. The tool works without network access when opened from a local file. Optional help and license links open external pages only when selected.

### Field notes

- [Run the ten-row exercise and check your answers](https://countrelay.deed.page/stocktake.html) · [Offline instructions](docs/stocktake.md)
- [Why Shopify on hand can be higher than available](docs/on-hand.md)
- [A Shopify inventory import finished but quantities look unchanged](docs/import-checklist.md)

## Use and support

Individual reconciliation, review reports, personal recount sheets and all built-in sample flows are free. A one-time **$39 USD** team license covers v1 shared use for one business, its staff and its locations, including adjustment exports for real stores. A **$119 USD** agency license covers one operator with up to five client businesses. [Request a PayPal invoice](https://countrelay.hanzhang.chatgpt.site/?ref=github#license) to use a paid license. There is no charge for a request. Read the [usage terms](LICENSE.md).

Report reproducible issues with invented rows only. Never put store data, payment information, client details or unredacted screenshots in a public issue. [Private feedback](https://countrelay.hanzhang.chatgpt.site/?ref=github#feedback) is also available.

This is an independent utility created with Codex AI assistance. No store credentials are required. Tests use synthetic exports. Live imports into a merchant account have not been verified.
