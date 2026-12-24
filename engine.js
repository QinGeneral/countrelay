/* CountRelay · offline inventory reconciliation. No I/O, storage or dependencies.
   See https://help.shopify.com/en/manual/inventory-and-locations/setup/inventory-csv */
(function (root) {
  'use strict';

  const MAX_BYTES = 15000000;
  const MAX_ROWS = 50000;
  const MAX_COLUMNS = 128;
  const sessions = new WeakMap();
  let run = 0;

  function fail(message) { throw new Error(message); }

  // Avoid allocating a second copy of every file on read. Reject lone surrogates
  // as well as decoder replacement characters before they can alter a key.
  function checkSize(text, label) {
    const tooLarge = label + ' exceeds 15 MB. Split the file and try again.';
    if (text.length > MAX_BYTES) fail(tooLarge);
    let bytes = 0;
    for (let i = 0; i < text.length; i++) {
      const cp = text.codePointAt(i);
      if (!cp || cp === 0xfffd || (cp >= 0xd800 && cp <= 0xdfff)) {
        fail(label + ' contains invalid text. Save it again as UTF-8 CSV.');
      }
      bytes += cp < 128 ? 1 : cp < 2048 ? 2 : cp <= 65535 ? 3 : 4;
      if (cp > 65535) i++;
      if (bytes > MAX_BYTES) fail(tooLarge);
    }
  }

  function delimiter(text, start) {
    let quoted = false;
    const counts = new Map([[',', 0], [';', 0], ['\t', 0]]);
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (c === '"') quoted = !quoted;
      if (quoted) continue;
      if (c === '\r' || c === '\n') break;
      if (counts.has(c)) counts.set(c, counts.get(c) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }

  function name(value) {
    return value.trim().toLowerCase().replace(/[\s_-]+/gu, '');
  }

  // Record numbers match spreadsheet rows. A newline inside quotes belongs
  // to the same record. Empty records are ignored but retain their position.
  function readCSV(text, label) {
    if (typeof text !== 'string') fail(label + ' must be CSV text.');
    checkSize(text, label);
    let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    let number = 1;
    function newline() {
      if (text[i++] === '\r' && text[i] === '\n') i++;
      number++;
    }
    while (text[i] === '\r' || text[i] === '\n') newline();
    const separator = delimiter(text, i);
    let headers;
    const rows = [];
    const numbers = [];
    while (i < text.length) {
      const cells = [];
      const rowNumber = number;
      const where = label + ', row ' + rowNumber;
      while (true) {
        if (cells.length === MAX_COLUMNS) fail(where + ' exceeds the 128-column limit.');
        let value;
        if (text[i] === '"') {
          const start = ++i;
          while (true) {
            const end = text.indexOf('"', i);
            if (end < 0) fail(where + ' has an unclosed quoted field.');
            i = end + 1;
            if (text[i] !== '"') {
              value = text.slice(start, end).replace(/""/g, '"');
              break;
            }
            i++;
          }
          if (i < text.length && text[i] !== separator && text[i] !== '\r' && text[i] !== '\n') {
            fail(where + ' has text after a closing quote. Check the delimiter and quotes.');
          }
        } else {
          const start = i;
          while (i < text.length && text[i] !== separator && text[i] !== '\r' && text[i] !== '\n') {
            if (text[i] === '"') fail(where + ' has an unexpected quote. Quote the whole field.');
            i++;
          }
          value = text.slice(start, i);
        }
        cells.push(value);
        if (text[i] !== separator) break;
        i++;
      }
      if (i < text.length) newline();
      if (cells.every(cell => cell.trim() === '')) continue;
      if (!headers) {
        headers = cells.map(h => h.trim());
        const seen = new Set();
        for (const header of headers) {
          const key = name(header);
          if (!key) fail(label + ' contains a blank column heading. Name every column.');
          if (seen.has(key)) fail(label + ' contains duplicate headings. Rename "' + header + '".');
          seen.add(key);
        }
      } else {
        if (cells.length !== headers.length) {
          fail(where + ' has ' + cells.length + ' fields. Expected ' + headers.length + '. Check commas and quotes.');
        }
        if (rows.length === MAX_ROWS) fail(label + ' exceeds 50,000 data rows. Split the file.');
        rows.push(cells);
        numbers.push(rowNumber);
      }
    }
    if (!headers) fail(label + ' is empty. Include headers and at least one data row.');
    return {headers, rows, numbers};
  }

  function parse(csvText) {
    const {headers, rows} = readCSV(csvText, 'CSV');
    return {headers, rows};
  }

  function table(text, label) {
    const csv = readCSV(text, label);
    if (!csv.rows.length) fail(label + ' has headers but no data rows.');
    const keys = csv.headers.map(name);
    function column(aliases, required = false) {
      const matches = aliases.map(alias => keys.indexOf(name(alias))).filter(index => index >= 0);
      const unique = [...new Set(matches)];
      if (unique.length > 1) {
        fail(label + ' has multiple possible ' + aliases[0] + ' columns. Choose a column or remove the extra one.');
      }
      if (!unique.length && required) fail(label + ' needs a "' + aliases[0] + '" column. Check the headings.');
      return unique[0] ?? -1;
    }
    return {...csv, column};
  }

  function stock(text, label, warnings) {
    const file = table(text, label);
    const column = file.column;
    const current = column(['On hand (current)']);
    const previous = column(['On hand']);
    if (current < 0 && previous < 0) {
      fail(label + ' needs "On hand (current)". Export Shopify inventory using All states, not Available or the products CSV.');
    }
    if (current >= 0 && previous >= 0) fail(label + ' contains both On hand and On hand (current). Use one unedited export.');
    const cols = {
      sku: column(['SKU', 'Variant SKU'], true),
      location: column(['Location'], true),
      products: productColumns(file),
      handle: column(['Handle']),
      names: [1, 2, 3].map(n => column(['Option' + n + ' Name'])),
      values: [1, 2, 3].map(n => column(['Option' + n + ' Value'])),
      bin: column(['Bin name']),
      packed: ['Length', 'Width', 'Height', 'Dimension Unit'].map(part => column(['Variant Packed ' + part])),
      qty: current < 0 ? previous : current,
      next: column(['On hand (new)'])
    };
    const identity = cols.handle >= 0 && cols.values[0] >= 0;
    if (!identity) {
      warnings.push(label + ' lacks Handle or Option1 Value. Review only. Supply the original All states export to create updates.');
    }
    if (current < 0) {
      warnings.push(label + ' uses legacy On hand. Review only. Export All states with On hand (current) to protect against overwrites.');
    }
    return {file, cols, identity, modern: current >= 0};
  }

  const aliases = {
    sku: ['SKU', 'Variant SKU', 'Item SKU', 'SKU code', 'Item code', 'Product code', '货号', '商品编码', '物料编码'],
    location: ['Location', 'Location name', 'Inventory location', 'Stock location', 'Shopify location', 'Warehouse',
      'Warehouse name', 'Warehouse ID', 'Warehouse location', 'Store', 'Store name', 'Store location',
      'Site', 'Site name', 'Depot', 'Branch', 'Outlet', 'Shop', 'Facility', '仓库', '仓库名称', '门店', '地点', '库存地点'],
    count: ['Counted', 'Count', 'Qty', 'Quantity', 'Counted qty', 'Qty counted', 'Counted quantity', 'Quantity counted',
      'Physical', 'Physical qty', 'Physical quantity', 'Physical count', 'Actual qty', 'Actual count', 'Stock count',
      'Inventory count', 'Units counted', 'On hand (new)', '盘点数量', '实盘数量', '盘点数', '实盘数', '实盘', '数量',
      '实际盘点数量','盘点件数','实盘件数','实盘量','盘点量','实点数量','实点数','实点件数',
      '盤點數量','實盤數量','盤點數','實盤數','實盤','數量','實點數量','實點數',
      'Cantidad contada','Unidades contadas','Cantidad física','Cantidad fisica','Cantidad verificada',
      'Quantidade contada','Qtd contada','Quantidade física','Quantidade fisica','Contagem física','Contagem fisica']
  };

  // Product names are optional evidence only. Never use a title to find a
  // missing SKU, infer a warehouse, or move a count to another product.
  const productHeads = [
    'Title', 'Product', 'Product title', 'Product name', 'Item name', 'Item title',
    '商品', '商品名称', '商品名', '产品名称', '产品名', '品名', '商品标题', '产品标题',
    '商品名稱', '產品名稱', '產品名', '商品標題', '產品標題',
    'Producto', 'Nombre del producto', 'Nombre de producto', 'Nombre producto', 'Título del producto',
    'Nombre del artículo', 'Nombre de artículo', 'Nombre del articulo', 'Nombre de articulo',
    'Produto', 'Nome do produto', 'Nome de produto', 'Nome produto', 'Nome do item', 'Nome de item',
    'Título do produto', 'Título', 'Titulo'
  ];
  const productHeading = value => name(value.normalize('NFKC')
    .replace(/\s*(?:\((?:optional|可选|可選|opcional)\)|\[(?:optional|可选|可選|opcional)\])\s*$/iu,''));
  const productFields = new Set(productHeads.map(productHeading));
  const productColumns = file => file.headers.flatMap((h,i)=>productFields.has(productHeading(h)) ? [i] : []);
  const knownCounts = new Set(aliases.count.map(name));
  const isKnownCount = heading => knownCounts.has(name(heading));
  const evidenceKey = h => name(h.normalize('NFKC')).replace(/[\p{P}\p{Cf}]+/gu,'');
  const quantityNames = new Set(aliases.count.map(evidenceKey));
  const representsQuantity = h => quantityNames.has(evidenceKey(h));
  const knownSku = new Set(aliases.sku.map(name));
  const localPlaces = ['Sucursal', 'Loja', 'Depósito', 'Almacén', 'Bodega', 'Ubicación', 'Localização', 'Armazém'];
  const knownLocation = new Set([...aliases.location,...localPlaces].map(name));

  // Never discard a possible warehouse column and apply its quantities to
  // another store just because the opening export happens to cover one store.
  const metadata = new Set([
    ...productHeads, 'Variant', 'Variant title', 'Name', 'Description',
    'Barcode', 'UPC', 'EAN', 'GTIN', 'Cost', 'Price', 'Vendor', 'Unit', 'UOM', 'Notes', 'Note', 'Comment',
    'Timestamp', 'Counted by', 'Counter', 'Date', '商品名称', '名称', '品名', '备注', '条码',
    'Staff ID', 'Employee ID', 'Counter ID', 'Staff number', 'Employee number',
    '员工编号', '员工工号', '工号', '盤點員編號', '盘点员编号', '條碼', '条形码', '條形碼', '商品条码',
    'Código de barras', 'Codigo de barras', 'Código de empleado', 'ID do funcionário'
  ].map(name));

  // A barcode can look exactly like a plausible count. Normalize only column
  // headings. Never infer purpose from a value's magnitude or number of digits.
  const codeName=h=>h.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const barcodeNames=new Set([
    'Barcode','Barcodes','Barcode number','Barcode value','Barcode (ISBN, UPC, GTIN, etc.)',
    'EAN','EAN-8','EAN-13','EAN-14','UPC','UPC-A','UPC-E','UPC-12','UPC/EAN','EAN/UPC',
    'GTIN','GTIN-8','GTIN-12','GTIN-13','GTIN-14','ISBN','ISBN-10','ISBN-13',
    'JAN-8','JAN-13','JAN code','JANコード','バーコード','商品バーコード','条码','條碼','条形码','條形碼',
    'Strichcode','Code-barres','Code à barres','Código de barras','Código barras','Codice a barre',
    'Cód. de barras','Código de barra','Cód. barras','Cód. barra','Código barra',
    '바코드','상품 바코드','Штрих-код','Streepjescode','Barkod','Kod kreskowy',
    'EANコード','UPCコード','GTINコード','バーコード番号','JANコード（13桁）','JANコード（8桁）',
    'UPC Code','EAN Code','GTIN Code','ISBN Code','GTIN number','UPC number','EAN number',
    '条码编号','條碼編號','国際標準書号','图书条形码','國際條碼','国际条码','条形码编号'
  ].map(codeName));
  function barcodeHeading(h) {
    // Restrict the metadata exemption to unambiguous headings. A mixed label
    // such as "Barcode or counted units" must still trigger a conflicting
    // numeric column check, even though it cannot be selected as a quantity.
    const key=codeName(h).replace(/(?:optional|opcional|facultatif|可选|可選|选填|選填|任意|非必填)$/u,'');
    const core=key.replace(/^(?:shopifyvariant|shopify|variant|product|item|sku|商品变体|商品變體|商品|产品|產品|变体|變體)/u,'');
    return barcodeNames.has(key) || barcodeNames.has(core) ||
      (core.startsWith('barcode') && barcodeNames.has(core.slice('barcode'.length)));
  }
  function identifierHeading(h) {
    if (barcodeHeading(h)) return true;
    const text=h.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]+/gu,'');
    return /bar[\s_-]*code|[条條]形?[码碼]|strichcode|codigo\s*de\s*barras|code[\s-]*a?[\s-]*barres?/u.test(text) ||
      text.includes(codeName('バーコード')) || text.includes(codeName('바코드')) || /(?:jan|ean|upc|gtin)コート/u.test(text) ||
      /(?:^|[^\p{L}])(?:upc|ean|gtin|isbn)(?:$|[^\p{L}])/u.test(text) ||
      /^(?:shopify)?(?:inventoryitem|productvariant|variant|product|inventory|item|staff|employee|warehouse|location|shopify|store|bin|counter)id(?:optional)?$/u.test(codeName(h));
  }
  const countMetadata=h=>metadata.has(name(h)) || barcodeHeading(h);

  // A partial copy of a review can contain a stale "Counted" number or a
  // positive difference that looks like a valid absolute count. Check the
  // whole input before applying any caller-selected or saved mapping.
  const reportKey = s => name(s.normalize('NFKC')).replace(/[()［］\[\].:/\\]+/gu, '');
  const reportFields = new Set([
    'Opening', 'Opening stock', 'Opening balance', 'Opening quantity', 'Opening snapshot',
    'Latest', 'Latest stock', 'Latest quantity', 'Latest snapshot', 'Difference',
    'Diff', 'Qty diff', 'Count difference', 'Quantity difference', 'Stock difference',
    'Inventory difference', 'Delta', 'Variance', 'Count variance', 'Stock variance',
    'Adjustment', 'Adjustment qty', 'Qty adjustment', 'Net change',
    'Diferencia', 'Diferencias', 'Diferencia de stock', 'Diferencia de inventario', 'Diferencia de cantidad',
    'Diferença', 'Diferenças', 'Diferença de estoque', 'Diferença de inventário', 'Diferença de quantidade',
    'Diferenca', 'Diferencas', 'Diferenca de estoque', 'Diferenca de inventario', 'Diferenca de quantidade',
    'Diferencia cantidad', 'Ajuste', 'Ajustes', 'Variación', 'Variacion', 'Variação', 'Variacao',
    'Écart', 'Ecart', 'Écart de stock', 'Differenz', 'Bestandsdifferenz', '差分', '差異', '棚卸差異', '在庫差異',
    'Opening rows', 'Count rows', 'Latest rows', 'Report status', 'Review status',
    '差额', '差异', '差值', '差异数', '差异数量', '库存差异', '盘点差异', '盈亏', '盈亏数量',
    '调整量', '调整数', '调整数量', '期初', '期初快照', '期初数量', '期初库存', '最新库存',
    '最新快照', '最新数量', '报告状态', '复核状态', '起始行号', '盘点行号', '最新行号'
  ].map(reportKey));
  const statusFields = new Set(['status','状态']);
  const reasonFields = new Set(['reason','原因','说明原因']);
  const differenceWords = new Set(['difference','differences','diff','variance','delta',
    'diferencia','diferencias','diferenca','diferencas','ajuste','ajustes','variacion',
    'variacao','differenz','bestandsdifferenz','ecart','adjustment','adjustments',
    // Localized variance labels. A positive change is still not a shelf count.
    'differens','differenser','avvikelse','avvikelser','avvik','differanse','differanser',
    'differencer','erotus','erotusmaara','verschil','verschillen','differenza','differenze',
    'roznica','roznice',
    'aumento','disminucion','acrescimo','reducao','incremento','decremento','change','changes']);
  // Treat units, punctuation and accents as decoration only in this reject
  // check. Never fold a product identifier or auto-select a column this way.
  function reportHeading(header) {
    if (reportFields.has(reportKey(header))) return true;
    const text=header.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]+/gu,'');
    const compact=evidenceKey(text);
    return /差[异異额額值分]|盈[亏虧]|[增増][减減]|[变變][动動化]|净[变增减]|淨[變增減]|[调調]整[数數量]|盘[盈亏]|盤[盈虧]/u.test(compact) ||
      /^(?:qty|quantity|stock|count|inventory|unit|units|net)?(?:difference|variance|delta|change|adjustment|diferencia|diferenca)(?:amount|units?|qty|quantity|stock|cantidad|quantidade|\d+)?$/u.test(compact) ||
      /±|\+\s*\/?\s*[-−]/u.test(text) ||
      text.split(/[^\p{L}]+/u).some(word=>differenceWords.has(word));
  }
  const reportStatuses = new Set(['adjust','matched','missed','unknown','moved','duplicate','collision','invalid']);
  function reportClue(file) {
    const fields = file.headers.map(reportKey);
    const column = file.headers.findIndex(reportHeading);
    if (column >= 0) return file.headers[column];
    const status = fields.findIndex(key => statusFields.has(key));
    if (status >= 0 && (fields.some(key => reasonFields.has(key)) ||
        file.rows.some(row => row[status].length <= 32 && reportStatuses.has(name(row[status]))))) {
      return file.headers[status];
    }
    return '';
  }

  const reservedCountColumns = new Set([
    ...metadata, ...aliases.sku, ...aliases.location,
    'On hand', 'On hand (current)', 'Available', 'Unavailable', 'Incoming', 'Committed',
    ...localPlaces,
    'Saldo', 'Saldo actual', 'Saldo atual', 'Stock actual', 'Estoque atual', 'Disponible', 'Disponível',
    'Handle', 'Product handle', 'Bin name', 'HS code', 'COO', 'Variant ID', 'Product ID',
    'Opening', 'Latest', 'Difference', 'Diff', 'Opening rows', 'Count rows', 'Latest rows'
  ].map(name));
  function isCountColumn(header) {
    const key = name(header);
    const role = reportKey(header);
    return !identifierHeading(header) && !reportHeading(header) && !statusFields.has(role) && !reasonFields.has(role) &&
      !productFields.has(productHeading(header)) && !reservedCountColumns.has(key) && !key.includes('(noteditable)') &&
      !/^option[123](name|value)$/.test(key) && !key.startsWith('variantpacked');
  }

  function isFieldColumn(field,header) {
    if (field === 'count') return isCountColumn(header);
    if (!['sku','location'].includes(field)) return false;
    const key=name(header);
    if (knownSku.has(key)) return field==='sku';
    if (knownLocation.has(key)) return field==='location';
    return !representsQuantity(header) && isCountColumn(header);
  }

  function counts(text, mapping) {
    const file = table(text, 'Count sheet');
    const clue = reportClue(file);
    if (clue) fail('The count sheet contains a review report field ("' + clue.slice(0, 80) +
        '"). Use a clean template with SKU, Location and absolute counts from a fresh physical count. Do not reuse report rows or differences.');
    if (!mapping || typeof mapping !== 'object') fail('Column mapping must be an object.');
    function get(field) {
      const chosen = mapping[field];
      if (chosen != null && typeof chosen !== 'string') fail('Choose a column heading for ' + field + '.');
      const explicit = !!chosen?.trim();
      return file.column(explicit ? [chosen] : aliases[field], explicit || field !== 'location');
    }
    const cols = {sku: get('sku'), location: get('location'), qty: get('count')};
    if (new Set(Object.values(cols)).size !== 3) fail('Choose different columns for SKU, location and count.');
    for (const field of ['sku','location']) {
      if (cols[field]>=0 && !isFieldColumn(field,file.headers[cols[field]])) {
        fail('Choose a valid '+(field==='sku'?'SKU':'location')+' column. Product names, balances and other fields cannot supply this identifier.');
      }
    }
    const evidence = {
      products: productColumns(file),
      barcodes: file.headers.flatMap((h,i)=>barcodeHeading(h)?[i]:[]),
      otherSku: file.headers.flatMap((h,i)=>i!==cols.sku&&knownSku.has(name(h))?[i]:[]),
      otherLocation: file.headers.flatMap((h,i)=>i!==cols.location&&knownLocation.has(name(h))?[i]:[]),
      // Validate all recognized quantities on the row, including columns the
      // user did not choose. A custom selection cannot erase other evidence.
      otherCounts: file.headers.flatMap((h,i)=>i!==cols.qty && representsQuantity(h) &&
        name(h)!=='onhand(new)' ? [i] : []),
      // An unfamiliar name cannot prove a numeric column is unrelated.
      // Exclude mapped identifiers and known metadata, then check the actual
      // row. Empty cells and nonnumeric notes do not supply a competing value.
      uncertain: file.headers.flatMap((h,i)=>!Object.values(cols).includes(i) &&
        !representsQuantity(h) && (isCountColumn(h) || (identifierHeading(h) && !countMetadata(h) && !reservedCountColumns.has(name(h)))) ? [i] : []),
      handle: file.column(['Handle', 'Product Handle']),
      values: [1,2,3].map(n=>file.column(['Option'+n+' Value'])),
      names: [1,2,3].map(n=>file.column(['Option'+n+' Name'])),
      bin: file.column(['Bin name']),
      current: file.column(['On hand (current)', 'On hand']),
      next: file.column(['On hand (new)'])
    };
    if (!isCountColumn(file.headers[cols.qty])) {
      fail('Use a physical count column such as Counted or On hand (new). Inventory balances and product details cannot be used as counts.');
    }
    if (cols.location < 0 && file.headers.some((h, i) => i !== cols.sku && i !== cols.qty && !countMetadata(h))) {
      fail('Count sheet has an unknown column that could contain a location. Map the location column, add Location, or remove unused columns.');
    }
    return {file, cols, evidence};
  }

  // A blind recount CSV protects formula-like titles with one apostrophe.
  // Accept that exact reversible spelling, never an arbitrary stripped prefix.
  const cleanTitle = text => text.normalize('NFC').trim().replace(/\s+/gu, ' ');
  function productClash(titles, original) {
    let reference = original && original.trim() ? original : '';
    for (const title of titles) {
      if (!title.trim()) continue;
      if (!reference) reference = title;
      else if (cleanTitle(title) !== cleanTitle(reference) &&
               !(formula(reference) && title === "'" + reference)) return true;
    }
    return false;
  }

  // A stocktake may use a copy of the Shopify export. Never silently replace
  // the variant or the old snapshot written on that copy with another one.
  function countEvidenceIssue(cells, source, first, value) {
    const {evidence: e, cols} = source;
    if (!first) return '';
    if (e.otherSku.some(i=>cells[i].trim() && cells[i]!==cells[cols.sku]) ||
        e.otherLocation.some(i=>cells[i].trim() && cells[i].toLowerCase()!==cells[cols.location]?.toLowerCase())) {
      return 'Count sheet identifiers disagree. Check all SKU and location columns before recounting.';
    }
    const conflict=e.otherCounts.find(i=>cells[i].trim() && amount(cells[i],true)!==value);
    if (conflict!==undefined) {
      return 'Quantity columns disagree. Check the selected field against "'+source.file.headers[conflict].slice(0,80)+
        '". Verify the physical count on the original sheet and use one clean quantity column.';
    }
    const uncertain=e.uncertain.find(i=>{
      const raw=cells[i].trim();
      return /^[+\-−]?\s*\d[\d.,'’ \u00a0\u202f]*(?:[eE][+-]?\d+)?%?$/u.test(raw) && amount(raw,true)!==value;
    });
    if (uncertain!==undefined) {
      return 'Another possible quantity column, "'+source.file.headers[uncertain].slice(0,80)+
        '", contains a conflicting number. Verify the original sheet. Use one absolute count and remove unrelated numeric columns from the copy.';
    }
    if ((e.handle >= 0 && cells[e.handle] !== first.handle) ||
        e.values.some((col,i) => col >= 0 && cells[col] !== first.options[i]) ||
        e.names.some((col,i) => col >= 0 && cells[col] !== (first.optionNames[i] ?? ''))) {
      return 'Count sheet names a different Shopify variant. Check Handle and option columns against the opening export.';
    }
    if (e.bin >= 0 && cells[e.bin] !== first.bin) {
      return 'Count sheet bin differs from the opening export. Check the shelf before counting again.';
    }
    if (e.current >= 0 && (amount(cells[e.current], false) !== first.value || first.value === null)) {
      return 'Count sheet On hand (current) differs from the opening export. Check the snapshot and recount.';
    }
    if (e.next >= 0 && e.next !== cols.qty && cells[e.next].trim() && amount(cells[e.next],true) !== value) {
      return 'Count sheet On hand (new) conflicts with the selected count. Verify both numbers before proceeding.';
    }
    return '';
  }

  function amount(value, physical) {
    const raw = value.trim();
    if (!(physical ? /^\d+$/ : /^-?\d+$/).test(raw)) return null;
    const n = Number(raw);
    return Number.isSafeInteger(n) ? n : null;
  }

  function formula(value) {
    return /^(?:[\t\r\n]|[\p{White_Space}\p{Cc}\p{Cf}]*[=+\-@＝＋－＠])/u.test(value);
  }

  function unsafe(value) {
    return !value || value !== value.trim() || /[\p{Cc}\p{Cf}]/u.test(value) || formula(value);
  }

  function keyIssue(sku, location) {
    if (!sku.trim()) return 'Missing SKU. Check the original product and count sheet.';
    if (!location.trim()) return 'Missing location. Enter the exact Shopify location.';
    if (unsafe(sku) || unsafe(location)) return 'Unsafe SKU or location. Check outer spaces, invisible characters and formula prefixes.';
    if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)[eE][+-]?\d+$/.test(sku)) {
      return 'SKU looks like scientific notation. Export the original SKU as text.';
    }
    return '';
  }

  // These folds are only for blocking ambiguous pairs. Never use a folded key
  // to accept a match, or cast a SKU to Number (even very long ones).
  function folded(value) {
    return value.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().toUpperCase();
  }

  function aliasKey(sku, location) {
    let normalized = folded(sku);
    if (/^\d+(?:\.0+)?$/.test(normalized)) {
      normalized = normalized.replace(/\.0+$/, '').replace(/^0+(?=\d)/, '');
    }
    return JSON.stringify([normalized, folded(location)]);
  }

  function stockRecord(cells, cols, identity, label) {
    const handle = cells[cols.handle] ?? '';
    const options = cols.values.map(i => cells[i] ?? '');
    const titles = cols.products.map(i => cells[i]);
    const current = cells[cols.qty];
    const value = amount(current, false);
    let error = '';
    let conflictingTitles;
    if (value === null) {
      error = /^not\s+stocked$/i.test(current.trim())
        ? label + ' says Not stocked. This is not a zero balance.'
        : label + ' needs a whole number in On hand (current).';
    } else if ((cells[cols.next] ?? '').trim() !== '') {
      error = label + ' already has On hand (new) filled in. Use a fresh, unedited export.';
    } else if (productClash(titles, '')) {
      error = label + ' contains conflicting product names. Check the item against a fresh inventory export.';
      conflictingTitles = titles;
    } else if (identity && (unsafe(handle) || !/^[\p{L}\p{M}\p{N}-]+$/u.test(handle) || unsafe(options[0]))) {
      error = label + ' needs a safe Handle and Option1 Value. Check for blanks, spaces and formula prefixes.';
    } else if (identity && (options.some((option, i) =>
        (option && unsafe(option)) || (!option && (cells[cols.names[i]] ?? '').trim())) ||
        (options[2] && !options[1]))) {
      error = label + ' contains an incomplete or unsafe variant option. Check the original export.';
    }
    return {
      handle, options, current, value, error,
      optionNames: cols.names.map(i => cells[i]),
      title: titles.find(t=>t.trim()) || '', conflictingTitles,
      bin: cells[cols.bin] ?? ''
    };
  }

  function resultStatus(group, hasLatest, compareIdentity, compareBin) {
    const {sourceRows: src, first, physical, last} = group;
    const repeats = ['opening', 'count', 'latest'].filter(k => src[k].length > 1);
    if (repeats.length) {
      return ['duplicate', 'Repeated SKU and location in ' + repeats.join(' and ') + '. Check the source rows. No quantities were added.'];
    }
    if (group.alias) {
      return ['collision', 'Multiple SKU or location spellings could refer to this item. Check leading zeros, case and whitespace.'];
    }
    if (group.excelAlias) {
      return ['collision', 'A spreadsheet may have replaced SKU digits after digit 15 with zeros. Recheck both items against the original text identifiers.'];
    }
    if (group.barcodeConflict) {
      return ['collision', 'The same barcode appears under different SKUs in this count. Verify the labels and recount the affected items.'];
    }
    if (group.variant) {
      return ['collision', 'The same Shopify variant appears under multiple SKUs. Check the source locations and resolve the duplicate identity.'];
    }
    if (group.packConflict) {
      return ['invalid', 'Packed dimensions are incomplete or conflict across locations. Verify this variant in the source export.'];
    }
    const keyError = keyIssue(group.sku, group.location);
    if (keyError || first?.error || physical?.error || last?.error) {
      return ['invalid', keyError || first?.error || physical?.error || last?.error];
    }
    if (!first) return ['unknown', 'No exact match in the opening export. Verify the SKU and location.'];
    if (!physical) return ['missed', 'Missing from the count sheet. Recount this item. A missing row is not zero.'];
    if (productClash(physical.titles, first.title.trim() ? first.title : last?.title)) {
      return ['invalid', 'Product names disagree. Check the count sheet and inventory export against the item, label and variant. Resolve any rename or translation before recounting.'];
    }
    if (hasLatest) {
      if (!last) return ['moved', 'Missing from the latest export. Check whether the SKU or location changed.'];
      if (first.title.trim() && last.title.trim() && cleanTitle(first.title) !== cleanTitle(last.title)) {
        return ['moved', 'Product title changed after opening. Check the physical item and confirm any rename before recounting.'];
      }
      if (compareIdentity && (first.handle !== last.handle || first.options.some((v, i) => v !== last.options[i]))) {
        return ['moved', 'The Shopify variant changed after opening. Verify its handle and option values.'];
      }
      if (compareIdentity && first.optionNames.some((v, i) =>
        v !== undefined && last.optionNames[i] !== undefined && v !== last.optionNames[i])) {
        return ['moved', 'A Shopify option name changed after opening. Confirm the variant before recounting.'];
      }
      if (compareBin && first.bin !== last.bin) return ['moved', 'The bin changed after opening. Recheck the physical location.'];
      if (first.value !== last.value) return ['moved', 'On hand changed after opening. Check sales, receipts and transfers before recounting.'];
    }
    if (!Number.isSafeInteger(physical.value - first.value)) return ['invalid', 'Quantity difference exceeds the safe integer range.'];
    if (physical.value === first.value) return ['matched', 'Physical count matches opening on hand.'];
    return ['adjust', 'Physical count differs from opening on hand. Confirm the count before applying.'];
  }

  // An offset is only a review hint. It never changes a row's status or
  // eligibility for export. A null entry permanently excludes that exact SKU.
  function trackOffset(bySku, {sku, first, last}, row) {
    let candidate = bySku.get(sku);
    if (candidate === null) return;
    if (row.status !== 'adjust' && row.status !== 'matched') {
      bySku.set(sku, null);
      return;
    }
    function sameVariant(a, b) {
      return a.handle === b.handle && a.options.every((v, i) => v === b.options[i]) &&
        a.optionNames.every((v, i) => v === b.optionNames[i]);
    }
    if (!candidate) {
      candidate = {first, last, ids: [], opening: 0n, counted: 0n};
      bySku.set(sku, candidate);
    } else if (!sameVariant(first, candidate.first) || (last && !sameVariant(last, candidate.last))) {
      bySku.set(sku, null);
      return;
    }
    // Each accepted group is one distinct location. Integer sums must be
    // exact even if negative opening stock cancels a large positive subtotal.
    candidate.opening += BigInt(row.opening);
    candidate.counted += BigInt(row.counted);
    if (row.status === 'adjust') candidate.ids.push(row.id);
  }

  function reconcile(openingText, countText, latestText = '', mapping = {}) {
    const warnings = [];
    const opening = stock(openingText, 'Opening export', warnings);
    const count = counts(countText, mapping);
    const latest = latestText === '' ? null : stock(latestText, 'Latest export', warnings);
    if (!latest && opening.identity && opening.modern) {
      warnings.push('No latest export. Check for stock changes before importing. On hand (current) stays in the file for Shopify validation.');
    }
    const compatible = opening.modern && opening.identity && (!latest || (latest.modern && latest.identity));
    const aliasIndex = new Map();
    // Only exact, nonblank values in explicit barcode columns can conflict.
    // A repeated code for one SKU across locations is normal. Never use a
    // barcode to assign a quantity, infer a SKU or fall back to another row.
    const scannedCodes = new Map();
    for (const cells of count.file.rows) {
      for (const i of count.evidence.barcodes) {
        const code=cells[i].trim();
        if (!code) continue;
        const sku=cells[count.cols.sku];
        if (!scannedCodes.has(code)) scannedCodes.set(code,sku);
        else if (scannedCodes.get(code)!==sku) scannedCodes.set(code,null);
      }
    }
    const groups = new Map();
    const locations = new Map();
    let extraLatest = 0;

    function ingest(source, key, label, defaultLocation) {
      const {file, cols} = source;
      const isCount = key === 'count';
      const variants = new Map();
      const packs = new Map();
      const hasPacks = source.identity && cols.packed.some(i => i >= 0);
      const requiredOptions = new Map();
      if (source.identity && (cols.values[1] >= 0 || cols.values[2] >= 0)) {
        for (const cells of file.rows) {
          const handle = cells[cols.handle];
          const arity = cells[cols.values[2]] ? 3 : cells[cols.values[1]] ? 2 : 1;
          if (arity > (requiredOptions.get(handle) || 1)) requiredOptions.set(handle, arity);
        }
      }
      if (key === 'opening') {
        for (const cells of file.rows) {
          const location = cells[cols.location];
          const lower = location.toLowerCase();
          // Shopify location names ignore case. A non-unique opening spelling
          // is ambiguous, so keep the raw keys separate and withhold updates.
          if (!locations.has(lower)) locations.set(lower, location);
          else if (locations.get(lower) !== location) locations.set(lower, null);
        }
      }
      file.rows.forEach((cells, index) => {
        const sku = cells[cols.sku];
        const rawLocation = cols.location < 0 ? defaultLocation : cells[cols.location];
        const canonical = locations.get(rawLocation.toLowerCase());
        const location = canonical ?? rawLocation;
        const exact = JSON.stringify([sku, location]);
        let group = groups.get(exact);
        if (!group) {
          group = {sku, location, alias: canonical === null, sourceRows: {opening: [], count: [], latest: []}};
          groups.set(exact, group);
          if (key === 'latest') extraLatest++;
          const alias = aliasKey(sku, location);
          const previous = aliasIndex.get(alias);
          if (previous) previous.alias = group.alias = true;
          else aliasIndex.set(alias, group);
        }
        group.sourceRows[key].push(file.numbers[index]);
        if (isCount) {
          if (source.evidence.barcodes.some(i=>scannedCodes.get(cells[i].trim())===null)) {
            group.barcodeConflict=true;
          }
          const raw = cells[cols.qty];
          const value = amount(raw, true);
          group.physical = {value, titles: source.evidence.products.map(i=>cells[i]),
            error: value !== null ? countEvidenceIssue(cells, source, group.first, value) : raw.trim() === ''
            ? 'Count is blank. Enter 0 only if you verified none are present.'
            : 'Count must be a non-negative whole number. Check decimals, signs and spreadsheet formatting.'};
        } else {
          const rec = stockRecord(cells, cols, source.identity, label);
          const arity = requiredOptions.get(rec.handle);
          if (!rec.error && arity && rec.options.slice(0, arity).some(value => !value)) {
            rec.error = label + ' is missing an option used by other variants of this product. Verify the original export.';
          }
          if (key === 'opening') group.first = rec;
          else group.last = rec;
          if (source.identity && rec.handle && rec.options[0]) {
            const identity = JSON.stringify([folded(rec.handle), ...rec.options.map(folded)]);
            // SKU belongs to the variant. Check every location in this export.
            if (!variants.has(identity)) variants.set(identity, {sku, members: []});
            const variant = variants.get(identity);
            if (variant.sku !== sku) variant.conflict = true;
            variant.members.push(group);
            if (hasPacks) {
              const parts = cols.packed.map(i => (cells[i] ?? '').trim());
              const filled = parts.some(Boolean);
              const invalid = filled && (!['cm', 'in'].includes(parts[3]) ||
                parts.slice(0, 3).some(d => !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(d) || !(Number(d) > 0 && Number.isFinite(Number(d)))));
              const signature = filled ? JSON.stringify([...parts.slice(0, 3).map(Number), parts[3]]) : '';
              if (!packs.has(identity)) packs.set(identity, {signature, members: []});
              const pack = packs.get(identity);
              pack.members.push(group);
              if (invalid || pack.signature !== signature) pack.conflict = true;
            }
          }
        }
      });
      for (const variant of variants.values()) {
        if (variant.conflict) for (const group of variant.members) group.variant = true;
      }
      for (const pack of packs.values()) {
        if (pack.conflict) for (const group of pack.members) group.packConflict = true;
      }
    }

    ingest(opening, 'opening', 'Opening export');
    let single;
    if (count.cols.location < 0) {
      single = locations.values().next().value;
      if (locations.size !== 1 || unsafe(single)) {
        fail('Count sheet needs a Location column. Only a single-location opening export can supply a missing location.');
      }
      if (latest && latest.file.rows.some(cells => cells[latest.cols.location].toLowerCase() !== single.toLowerCase())) {
        fail('Count sheet needs a Location column. The latest export includes a different location. Confirm where the counts were taken.');
      }
      warnings.push('The count sheet has no location column. All counts use the only opening location, "' + single + '".');
    }
    ingest(count, 'count', 'Count sheet', single);
    if (latest) ingest(latest, 'latest', 'Latest export');
    if (extraLatest) warnings.push(extraLatest + ' latest-only SKU/location pairs were left out. They have no opening or count row.');

    // Recognise the specific Excel conversion where digits after the first
    // 15 significant digits are zeroed. Never infer an identity from it.
    for (const group of groups.values()) {
      if (!group.first || !/^\d{16,}$/.test(group.sku)) continue;
      const digits = group.sku.replace(/^0+/, '');
      if (digits.length <= 15 || !/[1-9]/.test(digits.slice(15))) continue;
      const converted = digits.slice(0,15).padEnd(digits.length,'0');
      const candidate = aliasIndex.get(aliasKey(converted, group.location));
      if (candidate && candidate.physical) candidate.excelAlias = group.excelAlias = true;
    }

    const rows = [];
    const updates = new Map();
    const bySku = new Map();
    const prefix = 'run' + (++run) + '-';
    const sameIdentity = !!(latest && latest.identity && opening.identity);
    const sameBin = !!(latest && (opening.cols.bin >= 0 || latest.cols.bin >= 0));

    for (const group of groups.values()) {
      const {sku, location, first, physical, last, sourceRows} = group;
      if (!first && !physical) {
        // A location found only in the latest export makes the SKU incomplete,
        // even though it has no display row in the opening/count review.
        if (compatible) bySku.set(sku, null);
        continue;
      }
      const [status, reason] = resultStatus(group, !!latest, sameIdentity, sameBin);
      const start = sourceRows.opening.length === 1 ? first.value : null;
      const counted = sourceRows.count.length === 1 ? physical.value : null;
      const end = sourceRows.latest.length === 1 ? last.value : null;
      const delta = start === null || counted === null ? null : counted - start;
      const row = {
        id: prefix + (rows.length + 1), sku, title: first?.title || last?.title || '', location,
        opening: start, counted, latest: end, diff: Number.isSafeInteger(delta) ? delta : null,
        status, reason, sourceRows
      };
      // Show the conflicting labels side by side in local review only. Neither
      // the CSV key nor the adjustment payload can change as a result.
      if (status === 'invalid' || status === 'moved') {
        const nonempty = titles => [...new Set(titles.filter(t=>t.trim()))];
        const labels = {
          opening: nonempty(first?.conflictingTitles || [first?.title || '']),
          count: nonempty(physical?.titles || []),
          latest: nonempty(last?.conflictingTitles || [last?.title || ''])
        };
        if (productClash([...labels.opening,...labels.latest,...labels.count],'')) row.productNames=labels;
      }
      rows.push(row);
      if (compatible) trackOffset(bySku, group, row);
      if (status === 'adjust' && compatible) {
        // Export from the verified source snapshot, never mutable UI values.
        updates.set(row.id, {row, sku, location, counted, start, first});
      }
    }
    const offsets = [];
    for (const [sku, candidate] of bySku) {
      if (!candidate || candidate.ids.length < 2 || candidate.opening !== candidate.counted) continue;
      const total = Number(candidate.counted);
      if (Number.isSafeInteger(total)) offsets.push({sku, ids: candidate.ids, opening: total, counted: total});
    }
    const result = {rows, warnings, canExport: compatible, offsets};
    const {values} = opening.cols;
    const optionHeaders = values.map((index, n) => {
      if (index < 0) return null;
      const original = opening.file.headers[index];
      return /^Option [123] Value$/.test(original) ? original : 'Option' + (n + 1) + ' Value';
    });
    sessions.set(result, {updates, compatible, optionHeaders});
    return result;
  }

  function csvCell(value) {
    const s = value == null ? '' : String(value);
    return /[",;\t\r\n]|^\s|\s$/u.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function line(cells) {
    return cells.map(csvCell).join(',') + '\r\n';
  }

  function exportUpdates(result, ids) {
    const session = sessions.get(result);
    if (!session?.compatible || !result.canExport) {
      fail('Updates require a current reconciliation with Shopify All states, Handle, Option1 Value and On hand (current).');
    }
    if (!Array.isArray(ids) || !ids.length) fail('Select at least one adjustment to export.');
    const selected = new Set(ids);
    if (selected.size !== ids.length) fail('An adjustment was selected more than once. Check your selection.');
    const {updates, optionHeaders} = session;
    for (const id of selected) {
      const entry = updates.get(id);
      if (!entry) fail('Only adjustment rows from this reconciliation may be exported. Review your selection.');
      const {row, sku, location, counted, start} = entry;
      if (row.status !== 'adjust' || row.id !== id || row.sku !== sku || row.location !== location ||
          row.counted !== counted || row.opening !== start || row.diff !== counted - start) {
        fail('An adjustment changed after reconciliation. Reconcile the source files again.');
      }
    }
    // Shopify can clear packed dimensions on blank cells. Omit every optional
    // editable field rather than copying or blanking outdated product metadata.
    const out = [line(['Handle', ...optionHeaders.filter(Boolean), 'SKU', 'Location', 'On hand (current)', 'On hand (new)'])];
    for (const [id, entry] of updates) {
      if (!selected.has(id)) continue;
      const {first, sku, location, counted} = entry;
      out.push(line([first.handle, ...first.options.filter((_, index) => optionHeaders[index]),
        sku, location, first.current.trim(), counted]));
    }
    const csv = out.join('');
    checkSize(csv, 'Shopify update CSV');
    return csv;
  }

  function reportCell(value) {
    if (typeof value !== 'string') return value;
    // Apostrophes are for the human review sheet only. Applying this change
    // to the Shopify file would change identifiers and could target a different item.
    return formula(value) ? "'" + value : value;
  }

  function exportReport(rows) {
    if (!Array.isArray(rows)) fail('Choose reconciliation rows to export.');
    const out = ['\ufeff', line(['Status', 'SKU', 'Title', 'Location', 'Opening', 'Counted', 'Latest',
      'Difference', 'Reason', 'Opening rows', 'Count rows', 'Latest rows'])];
    for (const row of rows) {
      const src = row.sourceRows;
      out.push(line([row.status, row.sku, row.title, row.location, row.opening, row.counted, row.latest,
        row.diff, row.reason, src.opening.join(' / '), src.count.join(' / '), src.latest.join(' / ')].map(reportCell)));
    }
    return out.join('');
  }

  const engine = Object.freeze({parse, reconcile, exportUpdates, exportReport, isCountColumn, isFieldColumn, isKnownCount});
  root.CountRelayEngine = engine;
  if (typeof module === 'object' && module && module.exports) module.exports = engine;
})(globalThis);
