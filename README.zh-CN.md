# CountRelay · Shopify 多仓盘点复核

[在线试用两个仓库的样例](https://countrelay.deed.page/#sample) · [下载单文件离线版](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay.html) · [下载含空白模板及样例的工具包](https://github.com/QinGeneral/countrelay/releases/latest/download/CountRelay-kit.zip) · [English](README.md)

**五个合计都对，四处货架却各差两件。** [在线核对这四行](https://countrelay.deed.page/four-rows.html#sample) · [30 秒中文演示](https://github.com/QinGeneral/countrelay/releases/download/review-1.0.0/CountRelay-24-zh.mp4) · [English video](https://github.com/QinGeneral/countrelay/releases/download/review-1.0.0/CountRelay-24-en.mp4)

[本地命令行工具](https://github.com/QinGeneral/countrelay/releases/download/review-1.0.0/CountRelay-review-1.0.0.zip)可供脚本和智能体调用。解压后在目录内用 Node.js 20 或更新版本运行 `node agent-review/review.cjs --sample`，会输出一行含差额和来源行号的 JSON。工具不连接店铺，也不生成调整文件。匹配仅覆盖所给记录，请另行核对仓库范围和实盘来源。[输入与输出说明](https://github.com/QinGeneral/countrelay/blob/review-1.0.0/agent-review/README.md)

假设一个商品账面 11 件，实盘也是 11 件。单看总数，两个仓库的差异很容易被漏掉。

| KEY-06 | 账面 | 实盘 | 差额 |
| --- | ---: | ---: | ---: |
| 门店 | 8 | 6 | −2 |
| 仓库 | 3 | 5 | +2 |
| 合计 | 11 | 11 | 0 |

在线样例已经选中了这两行，点击 **Recount this view** 可生成隐藏账面数的复点表。离线使用时，用桌面浏览器打开下载的 HTML，先点 **Check locations**。界面为英文，点击任一行可查原表行号。差额相抵只能提示要核对，不能证明物品发生了调拨。

**请从页脚确认版本为 v1.1.6 或更新版本。** 上次的调整文件和本次新填的盘点表可能完全一样。请使用本次实盘记录，切勿将调整文件、报告或差额作实盘。旧版还可能误认混入盘点表的报告行，或漏掉两份表之间的商品冲突。申请账单和发送反馈会打开新标签页，原标签页中的库存数据不会随之传送。

**实盘填最终件数。** 账面 11 件，实盘 14 件，应填 14。Differens、Avvik 或 Verschil 列里显示的 3 可能是差额。旧版手选或载入已保存的映射时可能误用这些列，请检查历史调整文件。用干净的表单记录本次实盘。部分系统会把漏扫项填成 0，工具无法区分这种情况。每个调到零的项目都应对照现场记录确认。

**条码不能当作数量。** 旧版手动选列时可能误把 Variant Barcode 当成实盘数。新版会拦下实盘表中不同 SKU 共用同一已识别条码的记录。比较时只去掉条码两端的空白，请保留前导零。表里填了 Unit 或 UOM 时，先核对每个 SKU 是按箱还是按件。工具不会换算包装单位。

**导出完整盘点报告。** 点击 **Export**，如果提示有记录被隐藏，先点 **Show all … rows**，核对地点后再点 **Export**。在 **Review report** 旁点 **Save CSV**。实盘确认是零时保留 0，缺少实盘行显示 missed，已有实盘行但数量空白显示 invalid。请核对导出范围，所有文件都缺失的商品或仓库不会出现在报告里。

**先核对实物。** 蓝碗贴上蓝杯的有效标签，扫描也会记成杯子。请按独立商品清单核对实物、规格和单位。品名不能代替 SKU 和仓库。能识别的 Title、Product、品名等列若有非空名称冲突，工具会拦下该行。检查源文件行号，核实改名和翻译差异。名称缺失或一致时，软件也无法判断标签是否贴错。

账面 9 件、实盘 10 件就填 10。含可识别差额列（如 Difference、Diferencia 或 Diferença）的文件需要换成全新的盘点表。手动选择自定义数量列时请核实来源。程序无法辨认所有表头或推断改名后的数字含义。

**每行保留一个经核实的实盘数。** 两列数量不一致时，即使手选其中一列，冲突行也不能导出。未识别的数字列如箱规也可能触发复核。先保留原件，查清实物和数量。另用副本保留 SKU、Location、能核实的商品名和一列本次实盘数 Counted。仍有争议的行先放一边，切勿为解锁导出而直接删去冲突证据。

![两仓相抵与盲盘表示例](docs/walkthrough.webp)

**每个仓和每种商品的合计都对，四条明细却全错。** [试做这道盘点题](balanced/stocktake-test-zh.md)，或[直接查看四条明细](https://countrelay.deed.page/four-rows.html#sample)。完整工具包内含三份练习表。

## 按这个顺序操作

1. 盘点前从 Shopify 的 Products → Inventory → Export 选择 **All states**，保留原文件。盘点中继续营业的店铺可在盘点结束时再导出一份。
2. 用[空白模板](sample/physical-count.csv)记录实盘。SKU 列保持文本格式，每个 SKU 和地点一行。空白表示未确认，确实为零才写 0。例如账面 10 件，实盘 12 件，应填 **12**。不能填差额 2 或 Available 数量。旧报告的差额一旦脱离原表头，工具无法判断这个 2 是差额还是实盘。
3. 选择 **Use my files**，依次选期初库存、实盘、可选的最新库存。若使用 **On hand (new)** 作为实盘，请先确认这些数字来自本轮清点。不确定就换回原始盘点表。若表头未自动识别，手工指定 SKU、地点和实盘列。每个文件须为 UTF-8 CSV 或 TSV，最多 15 MB、50,000 行数据和 128 列。
4. 选择 **Needs review** 查看漏盘、重复、商品信息冲突和期间库存变动。选择 **Check locations** 检查各仓合计抵消的项目，再选 **Recount this view**，可导出不显示账面数量的空白复点表。保留地点筛选时只会导出该地点。
5. 清除筛选后，选 **Export → Blind recount sheet → Open** 可在仅异常或筛选范围内全部记录间选择。复点后，把核实的实际数量合并回原盘点表。

报告、空白复点表、演示和调整候选文件用途不同。不要把前三类导入店铺。工具不会连接店铺或自动改库存。正式调整前先备份，小批量核对 Shopify 的导入预览，保留原始 On hand (current) 列进行保护。尚未做真实商店导入验收。[Shopify 库存文件说明](https://help.shopify.com/en/manual/inventory-and-locations/setup/inventory-csv)

## 常见疑问

- **实盘 20 件，为何 Available 只有 13 件？** 同一时点、同一地点，13 件可售、5 件已承诺给订单、2 件不可售，在手就有 20 件。在途未收货的数量另算。用于盘点的是在手库存。
- **期初有 32 件，实盘 30 件，最新导出变成 36 件，要减 6 吗？** 这几项不在同一时刻。先核对销售、入库、退货和调拨，再重新实盘。工具会把这行标为 Stock moved，禁止作为自动调整候选。
- **超过 15 位的纯数字 SKU 是否可靠？** 必须以文本格式保留。工具能提示部分表格软件造成的尾数归零碰撞，无法恢复已经丢失的数字。请从原始数据重导。

## 使用费用与反馈

个人核对、报告、个人复点和内置样例免费。团队授权一次性 39 美元，覆盖同一企业的店铺、员工和地点。服务商授权一次性 119 美元，覆盖一家服务商及最多五家客户。正式调整文件导出和团队共享需要授权。[申请 PayPal 账单](https://countrelay.hanzhang.chatgpt.site/?ref=github#license)不会立即扣款。以支付成功的收据作为 v1 授权凭证。[使用条款](LICENSE.md)

本工具由 Codex AI 协助开发，与 Shopify 无隶属关系。可通过[私密反馈](https://countrelay.hanzhang.chatgpt.site/?ref=github#feedback)描述遇到的问题。请仅使用虚构数据，切勿上传真实库存、客户资料或支付信息。
