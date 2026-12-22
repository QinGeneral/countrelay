# All five totals match. Is the stocktake finished?

[中文题目](stocktake-test-zh.md)

Two warehouses count blue mugs and bowls. You have the inventory export and a summary of the physical count. Would you close the count, or ask to see more?

| Check | On hand | Counted |
| --- | ---: | ---: |
| All mugs · BLUE-1 | 10 | 10 |
| All bowls · BLUE-2 | 14 | 14 |
| Everything in East | 11 | 11 |
| Everything in West | 13 | 13 |
| **All stock** | **24** | **24** |

<details>
<summary>See the four shelf counts</summary>

**Every product is off at both locations.** Each difference disappears when you add across products or across locations.

| SKU | Location | On hand | Counted | Difference |
| --- | --- | ---: | ---: | ---: |
| BLUE-1 | East | 9 | 7 | −2 |
| BLUE-1 | West | 1 | 3 | +2 |
| BLUE-2 | East | 2 | 4 | +2 |
| BLUE-2 | West | 12 | 10 | −2 |

East has two fewer mugs and two more bowls than expected. West has the opposite differences. The numbers alone can't tell you why. Check the labels, recount each shelf without showing the expected quantities, then check transfer records before deciding whether to adjust anything.

</details>

## Try the same check in CountRelay

[Open these four rows](https://countrelay.deed.page/four-rows.html#sample) and choose **Recount this view → Save blank CSV**. You should get four lines plus the header. The last column is empty so the second counter can work independently.

To run the check offline, open [CountRelay.html](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay.html), select **Use my files** and add the [opening export](sample/opening.csv), [physical count](sample/count.csv) and [fresh export](sample/latest.csv). The two exports are identical in this exercise. Choose **Review counts → Check locations**. Use the preloaded web example to test sample exports.

These files are synthetic. Never import them into a store. Individual review is free. [Team and agency licenses](https://countrelay.deed.page/#license) cover shared work and adjustment exports for real stores.
