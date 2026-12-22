# 五个合计都对，可以结束盘点了吗？

[English](stocktake-test.md)

东西两仓各存放两种货，蓝色杯子和蓝色碗。盘点员交来一张汇总表。每种货的总数、每个仓的总数、两个仓加起来的总数，都和账面一致。你会签字，还是再看一张表？

| 核对项目 | 账面 | 实盘 |
| --- | ---: | ---: |
| 蓝杯 BLUE-1 | 10 | 10 |
| 蓝碗 BLUE-2 | 14 | 14 |
| 东仓全部货物 | 11 | 11 |
| 西仓全部货物 | 13 | 13 |
| **全店合计** | **24** | **24** |

<details>
<summary>展开两仓的四条盘点明细</summary>

**四条明细都有差异。** 东仓少了两个杯子，多了两个碗。西仓刚好相反。按商品或按仓库汇总，正负差异都会抵消。

| 商品 | 仓库 | 账面 | 实盘 | 差额 |
| --- | --- | ---: | ---: | ---: |
| BLUE-1 | 东仓 | 9 | 7 | −2 |
| BLUE-1 | 西仓 | 1 | 3 | +2 |
| BLUE-2 | 东仓 | 2 | 4 | +2 |
| BLUE-2 | 西仓 | 12 | 10 | −2 |

只凭这四个数，还无法判定是错放、漏记调拨还是点错。先核对标签，让复点员在看不到预期数量的情况下重新清点，再查调拨记录，最后决定要不要调整库存。

</details>

## 用同一组数据亲手复核

[打开四条示例明细](https://countrelay.deed.page/four-rows.html#sample)，依次点 **Recount this view** 和 **Save blank CSV**。复点表除表头外应有四行，最后一列留空，供复点员独立填写。

也可以用[离线工具](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay.html)核对。打开后点 **Use my files**，依次放入[期初库存](sample/opening.csv)、[实盘表](sample/count.csv)和[最新库存](sample/latest.csv)，再点 **Review counts** 和 **Check locations**。练习假定盘点期间库存没变，所以两份库存导出完全相同。测试样例导出请用在线预载的示例。

以上为虚构数据，切勿导入真实店铺。个人复核免费。多人共用或导出真实调整表需购买[团队版或代理版授权](https://countrelay.deed.page/#license)。
