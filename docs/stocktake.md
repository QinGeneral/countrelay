# Which Shopify inventory CSV rows need a recount?

In this ten-row example, two items have no physical count and one quantity changed during counting. Find those three rows, print a blind recount sheet and preview one adjustment for free.

## Start with the ten built-in rows

[Open the sample](https://countrelay.deed.page/) or open the downloaded CountRelay HTML file. Look for **Sample data** and **8 of 10** counted. If **Sample data** is filtered, choose **Reset**. If you have a real review in progress, keep that tab open and start the sample in a new tab. Leave **Use my files** for the last exercise.

The example uses fictional stock. Never import its files into a store.

| Result | Expected | What to check |
| --- | ---: | --- |
| Counted | 8 of 10 | MUG-07 was checked. Its zero counts as a completed count. |
| Missed | 2 | HAT-02 and PAD-08 need new counts. |
| Changed since export | 1 | SOC-04 starts at 32, counts at 30 and ends at 36. With live data, check the store’s movement log first. |
| Ready to adjust | 3 | Review BTL-03 and both KEY-06 locations. |

## Prepare a blank sheet for three exceptions

1. Choose **Needs review** and then **Export**. Only three rows should be in this view.
2. Beside **Blind recount sheet**, choose **Open** and then **Save blank CSV** or **Print sheet**.
3. Check for HAT-02, SOC-04 and PAD-08. Quantities are hidden so the person recounting can work independently. Close the dialog with **×**.

For a real count, resolve movement, duplicate rows and identity questions before merging verified numbers into the original count sheet. A recount sheet is never a Shopify import file.

## Save the full report, including zeros

With **Needs review** still selected, choose **Export**. The dialog lists three rows and tells you that seven are hidden. **Save CSV** here would give you just the three. Choose **Show all 10 rows** to return to the table. This clears the filters without downloading anything.

Choose **Export** again. Next to **Review report**, choose **Save CSV**. In the ten data rows, check that MUG-07 has 0 under Counted and HAT-02 has an empty Counted cell with status **missed**. A blank quantity on a submitted count row would instead be **invalid**. Keep the report for review only. Verify the scope of your original exports separately.

## Preview one adjustment

1. Switch to **Adjustments** and choose **Export**. Beside **Shopify adjustments**, choose **Review**.
2. In the built-in example, BTL-03 has 10 on hand in both exports and 12 units counted. Select just that row. Check the figures against the sample count and confirm the review.
3. Choose **Save 1 selected sample row**. The sample CSV should keep 10 in **On hand (current)** and propose 12 in **On hand (new)**.

## Check both locations

Choose **Check locations**. Two differences cancel for KEY-06. Choose **Recount this view** and then **Save blank CSV**. The two rows should have the same SKU and different locations, with neither quantity filled in. Check transfers before making either adjustment.

To prepare a worksheet for all ten rows, close the dialog and choose **Clear**. Under **Export**, open **Blind recount sheet** and select **All filtered rows**. Choose **Save blank CSV** or **Print sheet** and close the dialog. For a single location, select that location before opening Export.

## Optional file import exercise

Save [opening.csv](../sample/opening.csv), [count.csv](../sample/count.csv) and [latest.csv](../sample/latest.csv). Choose **Use my files**, add the three files in order and choose **Review counts**. Compare the results to the table above.

**Imported files always use the real-file workflow, even these examples.** Comparison and personal recounts are free. Leave the paid license box unchecked for this exercise.

To try three error checks, work on a copy of count.csv. After each edit, choose **Change files**, replace **Physical count** with the edited copy and choose **Review counts**.

1. Add a second `BAG-01,Main store,24` row. Open the single **Duplicate** result to see both source rows.
2. Delete that extra row and clear the Counted value in the original. The single blank count is **Invalid**.
3. In this fictional exercise only, enter 0. The row becomes **Adjust**. On a real shelf, enter zero only after confirming no units are present.

To try the adjustment export again, choose **Reset** and **Clear and reset** to return to **Sample data**.

Start a fresh comparison from original exports and an independent count. Never use a review report, proposed adjustment or difference as a physical count.

[Back to the project](../README.md)
