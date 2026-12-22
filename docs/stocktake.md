# Your first stocktake in ten rows

This exercise works fully offline. All examples are made up. Never import them into a store.

## Run the sample

Open the included CountRelay HTML file. To test file selection, choose **Use my files** and add [opening.csv](../sample/opening.csv), [count.csv](../sample/count.csv) and [latest.csv](../sample/latest.csv) in order. The same rows are preloaded when you first open the tool.

| Result | Expected | What to do |
| --- | ---: | --- |
| Counted | 8 of 10 | Check that a confirmed zero for MUG-07 counts as a completed count. |
| Missed | 2 | HAT-02 and PAD-08 need new counts. |
| Changed since export | 1 | Trace SOC-04 through counts and the inventory movement log. |
| Ready to adjust | 3 | Review BTL-03 and both KEY-06 locations. |

**Check the three exceptions.** In Needs review, open Export and then Blind recount sheet. The blank worksheet should contain HAT-02, SOC-04 and PAD-08. It hides the original quantities to avoid influencing the person recounting. Put the confirmed numbers back into the original count sheet after resolving movement, duplicates and identity issues.

**Check a difference.** BTL-03 has 10 on hand in both exports and 12 units counted. The sample adjustment should keep 10 in the current column and propose 12 in the new column. A missing row, an unknown SKU, a duplicate and a moved row are withheld from the adjustment file.

**Look for an offset.** Choose Check locations. Two differences cancel for KEY-06. Choose Recount this view, then Save blank CSV. The two worksheet rows should contain the same SKU and different locations, with neither quantity filled in. Check transfers before making either adjustment.

**Try a wider count.** Clear the filters. Open Export, then Blind recount sheet. Use All filtered rows to get a blank working copy of all ten rows. For a single location, select that location first. A filtered worksheet covers only the selected rows.

## Try breaking a copy

Edit a duplicate of count.csv. Add a second row with the same SKU and location, then run the comparison. The duplicate should be flagged. Next, replace the duplicate with one row that has a blank count. The blank is unresolved. Entering an explicit zero means the counter checked and found no units.

A review report contains reasons and original row numbers. Start a new comparison from the original inputs or a corrected count sheet. Do not feed a review report back into the physical count slot.

[Back to the project](../README.md)
