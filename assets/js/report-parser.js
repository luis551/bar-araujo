(function (config, utils) {
  function parsePeriodValue(text, label) {
    const regex = new RegExp(label + "[^\\d\\n]*(\\d{2}\\/\\d{2}\\/\\d{4})", "i");
    const match = text.match(regex);
    return match ? match[1] : "";
  }

  function findGeneralSummaryIndex(lines) {
    return lines.findIndex(function (line) {
      return utils.normalizeKey(line).includes(utils.normalizeKey(config.REPORT_IMPORT.sourceTitle));
    });
  }

  function addItem(map, productName, quantity, total) {
    const key = utils.normalizeKey(productName);
    const current = map.get(key) || {
      key: key,
      productName: String(productName || "").trim(),
      quantity: 0,
      total: 0,
      occurrences: 0,
    };

    current.quantity += quantity;
    current.total += total;
    current.occurrences += 1;
    map.set(key, current);
  }

  function parseSummaryItems(lines, startIndex) {
    const items = new Map();
    let inBeverageGroup = false;

    lines.slice(startIndex + 1).some(function (rawLine) {
      const line = rawLine.replace(/\r/g, "");
      const trimmed = line.trim();
      const normalized = utils.normalizeKey(trimmed);

      if (!trimmed) {
        return false;
      }

      if (/^\*TOT\.GERAL/.test(trimmed)) {
        return true;
      }

      if (/^\*\*/.test(trimmed)) {
        inBeverageGroup = config.REPORT_IMPORT.allowedGroups.some(function (groupLabel) {
          return normalized === utils.normalizeKey(groupLabel);
        });
        return false;
      }

      if (!inBeverageGroup) {
        return false;
      }

      if (/^\*TOT\.SUBGRUPO/.test(trimmed)) {
        inBeverageGroup = false;
        return false;
      }

      if (trimmed.startsWith("PRODUTO") || /^-+$/.test(trimmed)) {
        return false;
      }

      const match = trimmed.match(/^(.*\S)\s+(\d+)\s+([\d.,]+)$/);
      if (!match) {
        return false;
      }

      addItem(
        items,
        match[1],
        Number(match[2]),
        utils.parseNumber(match[3])
      );

      return false;
    });

    return Array.from(items.values()).sort(function (left, right) {
      return right.quantity - left.quantity;
    });
  }

  function parse(text, fileName) {
    const reportText = String(text || "");
    const lines = reportText.split(/\n/);
    const summaryIndex = findGeneralSummaryIndex(lines);

    if (summaryIndex < 0) {
      throw new Error("Nao encontrei a secao de resumo geral de produtos no relatorio.");
    }

    const items = parseSummaryItems(lines, summaryIndex);
    if (!items.length) {
      throw new Error("Nao encontrei bebidas validas para importar no resumo geral.");
    }

    return {
      id: utils.buildHash(reportText),
      fileName: fileName || "relatorio-semanal.txt",
      periodStart: parsePeriodValue(reportText, "Inicio"),
      periodEnd: parsePeriodValue(reportText, "Fechamento"),
      importedAt: new Date().toISOString(),
      sourceTitle: config.REPORT_IMPORT.sourceTitle,
      items: items,
      totalQuantity: items.reduce(function (total, item) {
        return total + item.quantity;
      }, 0),
      totalValue: items.reduce(function (total, item) {
        return total + item.total;
      }, 0),
    };
  }

  window.BarAraujoReportParser = {
    parse: parse,
  };
})(window.BarAraujoConfig, window.BarAraujoUtils);
