(function () {
  const numberFormatter = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

  const moneyFormatter = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });

  function cloneData(data) {
    return JSON.parse(JSON.stringify(data));
  }

  function generateId(prefix) {
    return prefix + "_" + Date.now() + "_" + Math.random().toString(16).slice(2, 8);
  }

  function formatCurrency(value) {
    return moneyFormatter.format(Number(value || 0));
  }

  function formatNumber(value) {
    return numberFormatter.format(Number(value || 0));
  }

  function formatDateTime(value) {
    return value ? dateFormatter.format(new Date(value)) : "-";
  }

  function parseNumber(value) {
    if (typeof value === "number") {
      return value;
    }

    const text = String(value || "").trim();
    let normalized = text;

    if (text.includes(",") && text.includes(".")) {
      normalized = text.replace(/\./g, "").replace(",", ".");
    } else if (text.includes(",")) {
      normalized = text.replace(",", ".");
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function normalizeKey(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();
  }

  function splitAliases(value) {
    if (Array.isArray(value)) {
      return value
        .map(function (entry) {
          return String(entry || "").trim();
        })
        .filter(Boolean);
    }

    return String(value || "")
      .split(",")
      .map(function (entry) {
        return entry.trim();
      })
      .filter(Boolean);
  }

  function getStockStatus(stockQty, minStock) {
    if (stockQty <= 0) {
      return "critical";
    }

    if (stockQty <= minStock) {
      return stockQty <= minStock * 0.5 ? "critical" : "warning";
    }

    return "ok";
  }

  function sumBy(items, selector) {
    return items.reduce(function (total, item) {
      return total + selector(item);
    }, 0);
  }

  function sortByDateDesc(items, selector) {
    const resolver = selector || function (item) {
      return item.createdAt;
    };

    return items.slice().sort(function (left, right) {
      return new Date(resolver(right)).getTime() - new Date(resolver(left)).getTime();
    });
  }

  function buildHash(value) {
    const text = String(value || "");
    let hash = 0;
    let index;

    for (index = 0; index < text.length; index += 1) {
      hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
    }

    return "h" + hash.toString(16);
  }

  window.BarAraujoUtils = {
    buildHash: buildHash,
    cloneData: cloneData,
    escapeHtml: escapeHtml,
    formatCurrency: formatCurrency,
    formatDateTime: formatDateTime,
    formatNumber: formatNumber,
    generateId: generateId,
    getStockStatus: getStockStatus,
    normalizeKey: normalizeKey,
    parseNumber: parseNumber,
    sortByDateDesc: sortByDateDesc,
    splitAliases: splitAliases,
    sumBy: sumBy,
  };
})();
