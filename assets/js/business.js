(function (config, utils) {
  function roundValue(value, digits) {
    const factor = Math.pow(10, digits || 3);
    return Math.round((Number(value) || 0) * factor) / factor;
  }

  function requirePositiveNumber(value, message) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(message);
    }
  }

  function requireNonNegativeNumber(value, message) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(message);
    }
  }

  function findProductOrThrow(state, productId) {
    const product = state.products.find(function (item) {
      return item.id === productId;
    });

    if (!product) {
      throw new Error("Bebida nao encontrada.");
    }

    return product;
  }

  function findUserOrThrow(state, userId) {
    const user = (state.users || []).find(function (item) {
      return item.id === userId;
    });

    if (!user) {
      throw new Error("Acesso nao encontrado.");
    }

    return user;
  }

  function getMovementLabel(type) {
    return {
      entrada: "Entrada de bebida",
      saida_manual: "Saida manual",
      venda_bebida: "Venda de bebida",
      perda: "Perda",
      ajuste_manual: "Ajuste manual",
    }[type] || "Movimentacao";
  }

  function getStatusLabel(status) {
    return status === "inactive" ? "Inativo" : "Ativo";
  }

  function getBeverages(state, options) {
    const settings = Object.assign(
      {
        includeInactive: true,
        search: "",
        status: "todos",
        category: "todos",
      },
      options || {}
    );
    const searchKey = utils.normalizeKey(settings.search);

    return state.products
      .filter(function (product) {
        if (!settings.includeInactive && product.status === "inactive") {
          return false;
        }
        if (settings.status !== "todos" && product.status !== settings.status) {
          return false;
        }
        if (settings.category !== "todos" && product.category !== settings.category) {
          return false;
        }
        if (!searchKey) {
          return true;
        }

        return utils.normalizeKey(product.name).includes(searchKey);
      })
      .sort(function (left, right) {
        return left.name.localeCompare(right.name, "pt-BR");
      });
  }

  function getUsers(state) {
    return (state.users || []).slice().sort(function (left, right) {
      return String(left.name || "").localeCompare(String(right.name || ""), "pt-BR");
    });
  }

  function ensureUniqueUsername(state, username, currentUserId) {
    const usernameKey = utils.normalizeKey(username);
    const exists = (state.users || []).some(function (user) {
      return user.id !== currentUserId && utils.normalizeKey(user.username) === usernameKey;
    });

    if (exists || usernameKey === utils.normalizeKey(config.ADMIN_LOGIN.username)) {
      throw new Error("Este usuario ja esta em uso.");
    }
  }

  function upsertBeverage(state, beverageInput) {
    const nextState = utils.cloneData(state);
    const existingIndex = nextState.products.findIndex(function (item) {
      return item.id === beverageInput.id;
    });
    const existingProduct = existingIndex >= 0 ? nextState.products[existingIndex] : null;
    const aliases = utils.splitAliases(beverageInput.aliases);

    if (!String(beverageInput.name || "").trim()) {
      throw new Error("Informe o nome da bebida.");
    }

    requireNonNegativeNumber(beverageInput.stockQty, "Informe o estoque da bebida.");
    requireNonNegativeNumber(beverageInput.costPrice, "Informe o custo da bebida.");
    requireNonNegativeNumber(beverageInput.salePrice, "Informe o preco de venda da bebida.");
    requireNonNegativeNumber(beverageInput.minStock, "Informe o estoque minimo da bebida.");

    const normalizedProduct = {
      id: existingProduct ? existingProduct.id : utils.generateId("beb"),
      type: "bebida",
      status: existingProduct ? existingProduct.status : "active",
      name: String(beverageInput.name).trim(),
      aliases: aliases,
      category: String(beverageInput.category || "Outro").trim(),
      unit: beverageInput.unit,
      stockQty: roundValue(beverageInput.stockQty, 3),
      costPrice: roundValue(beverageInput.costPrice, 2),
      salePrice: roundValue(beverageInput.salePrice, 2),
      minStock: roundValue(beverageInput.minStock, 3),
      supplier: String(beverageInput.supplier || "").trim(),
      createdAt: existingProduct ? existingProduct.createdAt : new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      nextState.products[existingIndex] = normalizedProduct;
    } else {
      nextState.products.push(normalizedProduct);
    }

    return nextState;
  }

  function toggleBeverageStatus(state, productId) {
    const nextState = utils.cloneData(state);
    const product = findProductOrThrow(nextState, productId);
    product.status = product.status === "inactive" ? "active" : "inactive";
    return nextState;
  }

  function deleteBeverage(state, productId) {
    const hasHistory = (state.movements || []).some(function (movement) {
      return movement.targetId === productId;
    });

    if (hasHistory) {
      throw new Error("Esta bebida ja possui historico e deve ser apenas inativada.");
    }

    const nextState = utils.cloneData(state);
    nextState.products = nextState.products.filter(function (product) {
      return product.id !== productId;
    });
    return nextState;
  }

  function getStockLabel(product) {
    return utils.formatNumber(product.stockQty) + " " + product.unit;
  }

  function upsertUser(state, userInput) {
    const nextState = utils.cloneData(state);
    const existingIndex = nextState.users.findIndex(function (user) {
      return user.id === userInput.id;
    });
    const existingUser = existingIndex >= 0 ? nextState.users[existingIndex] : null;
    const username = String(userInput.username || "").trim();
    const password = String(userInput.password || "").trim();
    const accessLevel = userInput.accessLevel === "admin" ? "admin" : "user";
    const displayName = String(userInput.name || "").trim() || username;

    if (!username) {
      throw new Error("Informe o usuario de login.");
    }

    if (!password && !existingUser) {
      throw new Error("Informe a senha do acesso.");
    }

    ensureUniqueUsername(nextState, username, existingUser ? existingUser.id : null);

    const normalizedUser = {
      id: existingUser ? existingUser.id : utils.generateId("usr"),
      name: displayName,
      username: username,
      password: password || existingUser.password,
      accessLevel: accessLevel,
      notes: String(userInput.notes || "").trim(),
      status: userInput.status === "inactive" ? "inactive" : "active",
      createdAt: existingUser ? existingUser.createdAt : new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      nextState.users[existingIndex] = normalizedUser;
    } else {
      nextState.users.push(normalizedUser);
    }

    return nextState;
  }

  function toggleUserStatus(state, userId) {
    const nextState = utils.cloneData(state);
    const user = findUserOrThrow(nextState, userId);
    user.status = user.status === "inactive" ? "active" : "inactive";
    return nextState;
  }

  function authenticateUser(state, username, password) {
    const usernameKey = utils.normalizeKey(username);

    return (state.users || []).find(function (user) {
      return (
        user.status === "active" &&
        utils.normalizeKey(user.username) === usernameKey &&
        String(user.password || "") === String(password || "")
      );
    }) || null;
  }

  function buildFinancials(type, product, quantity, stockDelta) {
    if (type === "entrada") {
      return {
        estimatedRevenue: 0,
        estimatedCost: roundValue(quantity * product.costPrice, 2),
        estimatedProfit: 0,
        estimatedLoss: 0,
      };
    }

    if (type === "venda_bebida") {
      const revenue = roundValue(quantity * product.salePrice, 2);
      const cost = roundValue(quantity * product.costPrice, 2);
      return {
        estimatedRevenue: revenue,
        estimatedCost: cost,
        estimatedProfit: roundValue(revenue - cost, 2),
        estimatedLoss: 0,
      };
    }

    if (type === "perda") {
      return {
        estimatedRevenue: 0,
        estimatedCost: 0,
        estimatedProfit: 0,
        estimatedLoss: roundValue(Math.abs(stockDelta) * product.costPrice, 2),
      };
    }

    return {
      estimatedRevenue: 0,
      estimatedCost: 0,
      estimatedProfit: 0,
      estimatedLoss: 0,
    };
  }

  function applyMovement(state, movementInput, actor, options) {
    const nextState = utils.cloneData(state);
    const product = findProductOrThrow(nextState, movementInput.productId);
    const quantity = roundValue(Number(movementInput.quantity || 0), 3);
    const nextStock = Number(movementInput.newStock);
    const settings = Object.assign({ createdAt: new Date().toISOString() }, options || {});
    let stockDelta = 0;

    if (product.status === "inactive") {
      throw new Error("Nao e possivel movimentar bebida inativa.");
    }

    if (movementInput.type === "entrada") {
      requirePositiveNumber(quantity, "Informe a quantidade de entrada.");
      stockDelta = quantity;
      product.stockQty = roundValue(product.stockQty + quantity, 3);
    }

    if (movementInput.type === "saida_manual" || movementInput.type === "perda" || movementInput.type === "venda_bebida") {
      requirePositiveNumber(quantity, "Informe uma quantidade valida.");
      stockDelta = -quantity;
      if (product.stockQty + stockDelta < 0) {
        throw new Error("Estoque insuficiente para " + product.name + ".");
      }
      product.stockQty = roundValue(product.stockQty + stockDelta, 3);
    }

    if (movementInput.type === "ajuste_manual") {
      requireNonNegativeNumber(nextStock, "Informe o estoque final do ajuste.");
      stockDelta = roundValue(nextStock - product.stockQty, 3);
      if (stockDelta === 0) {
        throw new Error("O ajuste nao gerou alteracao no estoque.");
      }
      product.stockQty = roundValue(nextStock, 3);
    }

    const movement = {
      id: utils.generateId("mov"),
      type: movementInput.type,
      label: getMovementLabel(movementInput.type),
      targetType: "bebida",
      targetId: product.id,
      targetName: product.name,
      quantity: movementInput.type === "ajuste_manual" ? stockDelta : quantity,
      unit: product.unit,
      note: String(movementInput.note || "").trim(),
      source: movementInput.source || null,
      resultingStock: product.stockQty,
      financials: buildFinancials(movementInput.type, product, quantity, stockDelta),
      performedBy: actor
        ? {
            id: actor.id || null,
            name: actor.name || actor.username || "Usuario",
            role: actor.role || actor.accessLevel || "user",
          }
        : null,
      createdAt: settings.createdAt,
    };

    nextState.movements.push(movement);
    return nextState;
  }

  function getRecentMovements(state, options) {
    const settings = Object.assign(
      {
        limit: 10,
        performedById: "",
      },
      options || {}
    );

    const items = utils.sortByDateDesc(state.movements).filter(function (movement) {
      if (!settings.performedById) {
        return true;
      }

      return movement.performedBy && movement.performedBy.id === settings.performedById;
    });

    return items.slice(0, settings.limit);
  }

  function getLowStockProducts(state) {
    return state.products
      .filter(function (product) {
        return product.status === "active";
      })
      .filter(function (product) {
        return product.stockQty <= product.minStock;
      })
      .sort(function (left, right) {
        return right.minStock - right.stockQty - (left.minStock - left.stockQty);
      })
      .map(function (product) {
        return Object.assign({}, product, {
          stockStatus: utils.getStockStatus(product.stockQty, product.minStock),
        });
      });
  }

  function getInventoryValue(state) {
    return roundValue(
      state.products.reduce(function (total, product) {
        return total + product.stockQty * product.costPrice;
      }, 0),
      2
    );
  }

  function getDashboardData(state, user) {
    const recentMovements = getRecentMovements(state, {
      limit: config.LOW_STOCK_LIMIT,
      performedById: user && user.accessLevel === "user" ? user.id : "",
    });
    const salesMovements = state.movements.filter(function (movement) {
      return movement.type === "venda_bebida";
    });

    return {
      totalProducts: state.products.length,
      totalActiveProducts: state.products.filter(function (product) {
        return product.status === "active";
      }).length,
      lowStockItems: getLowStockProducts(state),
      inventoryValue: getInventoryValue(state),
      totalUsers: (state.users || []).filter(function (userItem) {
        return userItem.status === "active";
      }).length,
      totalImports: (state.imports || []).length,
      totalSalesQuantity: roundValue(utils.sumBy(salesMovements, function (movement) {
        return Number(movement.quantity || 0);
      }), 3),
      recentMovements: recentMovements,
      recentImports: utils.sortByDateDesc(state.imports, function (item) {
        return item.importedAt;
      }).slice(0, 5),
    };
  }

  function createProductLookup(state) {
    const lookup = new Map();

    state.products.forEach(function (product) {
      [product.name].concat(product.aliases || []).forEach(function (entry) {
        const key = utils.normalizeKey(entry);
        if (key && !lookup.has(key)) {
          lookup.set(key, product);
        }
      });
    });

    return lookup;
  }

  function inferCategoryFromReportName(productName) {
    const name = utils.normalizeKey(productName).toLowerCase();

    if (!name) {
      return "Outro";
    }

    if (
      /heineken|brahma|amstel|antarctica|antartica|skol|stella|bohemia|bud|corona|spaten|petra|itaipava|original|cerveja/.test(name)
    ) {
      return "Cerveja";
    }

    if (/^agua\b|agua sem gas|agua com gas|agua 1 l|agua 1l/.test(name)) {
      return "Agua";
    }

    if (/red bull|monster|guaraviton|energetico/.test(name)) {
      return "Energetico";
    }

    if (/suco|del valle|guaravita/.test(name)) {
      return "Suco";
    }

    if (/vodka|whisky|whiskey|gin|rum|tequila|campari|aperol|licor|cachaca|smirnoff|absolut|ballantines|jager/.test(name)) {
      return "Destilado";
    }

    if (/coca|guarana|fanta|sprite|pepsi|tonica|t[ôo]nica|soda|fys|refrigerante/.test(name)) {
      return "Refrigerante";
    }

    return "Outro";
  }

  function inferUnitFromReportName(productName) {
    const name = utils.normalizeKey(productName).toLowerCase();

    if (!name) {
      return "unidade";
    }

    if (/long neck/.test(name)) {
      return "long neck";
    }

    if (/dose/.test(name)) {
      return "dose";
    }

    if (/caixa/.test(name)) {
      return "caixa";
    }

    if (/lata|350ml|269ml|473ml/.test(name)) {
      return "lata";
    }

    if (/garrafa|600|1 l|1l|2 l|2l|litro|ml/.test(name)) {
      return "garrafa";
    }

    return "unidade";
  }

  function buildAutoCreateItem(reportItem) {
    return Object.assign({}, reportItem, {
      suggestedCategory: inferCategoryFromReportName(reportItem.productName),
      suggestedUnit: inferUnitFromReportName(reportItem.productName),
      stockQty: 0,
      costPrice: 0,
      salePrice: 0,
      minStock: 0,
      supplier: "Cadastro automatico da totalizacao",
      reason: "Sera cadastrada automaticamente ao salvar a totalizacao.",
    });
  }

  function createProductFromImportItem(item) {
    return {
      id: utils.generateId("beb"),
      type: "bebida",
      status: "active",
      name: String(item.productName || "").trim(),
      aliases: [],
      category: item.suggestedCategory || "Outro",
      unit: item.suggestedUnit || "unidade",
      stockQty: 0,
      costPrice: 0,
      salePrice: 0,
      minStock: 0,
      supplier: item.supplier || "Cadastro automatico da totalizacao",
      createdAt: new Date().toISOString(),
    };
  }

  function buildImportPreview(state, parsedReport) {
    const lookup = createProductLookup(state);
    const importedRecord = (state.imports || []).find(function (entry) {
      return entry.id === parsedReport.id;
    }) || null;
    const matchedItems = [];
    const autoCreateItems = [];
    const blockedItems = [];

    parsedReport.items.forEach(function (item) {
      const normalizedNameKey = utils.normalizeKey(item.productName || item.key);
      const matchedProduct = lookup.get(item.key) || lookup.get(normalizedNameKey);

      if (!matchedProduct) {
        autoCreateItems.push(buildAutoCreateItem(item));
        return;
      }

      if (matchedProduct.status === "inactive") {
        blockedItems.push(
          Object.assign({}, item, {
            reason: "Ja existe no sistema, mas esta inativa.",
          })
        );
        return;
      }

      matchedItems.push(
        Object.assign({}, item, {
          reportName: item.productName,
          productId: matchedProduct.id,
          productName: matchedProduct.name,
          stockQty: matchedProduct.stockQty,
          unit: matchedProduct.unit,
        })
      );
    });

    return Object.assign({}, parsedReport, {
      alreadyImported: Boolean(importedRecord),
      importedRecord: importedRecord,
      matchedItems: matchedItems,
      autoCreateItems: autoCreateItems,
      blockedItems: blockedItems,
      matchedQuantity: matchedItems.reduce(function (total, item) {
        return total + item.quantity;
      }, 0),
      autoCreateQuantity: autoCreateItems.reduce(function (total, item) {
        return total + item.quantity;
      }, 0),
      blockedQuantity: blockedItems.reduce(function (total, item) {
        return total + item.quantity;
      }, 0),
    });
  }

  function buildImportSaleMovement(product, item, actor, preview, createdAt) {
    const quantity = roundValue(Number(item.quantity || 0), 3);
    const periodLabel = [preview.periodStart, preview.periodEnd].filter(Boolean).join(" ate ");

    return {
      id: utils.generateId("mov"),
      type: "venda_bebida",
      label: getMovementLabel("venda_bebida"),
      targetType: "bebida",
      targetId: product.id,
      targetName: product.name,
      quantity: quantity,
      unit: product.unit || item.unit || "unidade",
      note: "Importado da totalizacao" + (periodLabel ? " (" + periodLabel + ")" : ""),
      source: {
        type: "weekly_totalization",
        reportId: preview.id,
        reportName: preview.fileName,
        originalName: item.reportName || item.productName,
      },
      resultingStock: product.stockQty,
      financials: buildFinancials("venda_bebida", product, quantity, 0),
      performedBy: actor
        ? {
            id: actor.id || null,
            name: actor.name || actor.username || "Usuario",
            role: actor.role || actor.accessLevel || "user",
          }
        : null,
      createdAt: createdAt,
    };
  }

  function rebuildImportMovements(state, preview, createdItems, actor) {
    const nextState = utils.cloneData(state);
    const productById = new Map();
    const baseDate = new Date();
    const saleItems = [];

    nextState.products.forEach(function (product) {
      productById.set(product.id, product);
    });

    nextState.movements = (nextState.movements || []).filter(function (movement) {
      return !(
        movement &&
        movement.source &&
        movement.source.type === "weekly_totalization" &&
        movement.source.reportId === preview.id
      );
    });

    (preview.matchedItems || []).forEach(function (item) {
      saleItems.push(item);
    });

    (createdItems || []).forEach(function (item) {
      saleItems.push(item);
    });

    saleItems.forEach(function (item, index) {
      const product = productById.get(item.productId);
      if (!product) {
        return;
      }

      nextState.movements.push(
        buildImportSaleMovement(
          product,
          item,
          actor,
          preview,
          new Date(baseDate.getTime() + index * 1000).toISOString()
        )
      );
    });

    return {
      state: nextState,
      movementCount: saleItems.length,
    };
  }

  function saveReportImport(state, preview, actor) {
    if (!preview) {
      throw new Error("Carregue uma totalizacao antes de importar.");
    }

    const registrationResult = registerPreviewProducts(state, preview);
    const movementResult = rebuildImportMovements(
      registrationResult.state,
      preview,
      registrationResult.createdItems,
      actor
    );
    const nextState = movementResult.state;
    const createdItems = registrationResult.createdItems;
    const existingImportIndex = (nextState.imports || []).findIndex(function (entry) {
      return entry.id === preview.id;
    });

    const importRecord = {
      id: preview.id,
      fileName: preview.fileName,
      periodStart: preview.periodStart,
      periodEnd: preview.periodEnd,
      importedAt: new Date().toISOString(),
      importedBy: actor
        ? {
            id: actor.id || null,
            name: actor.name || actor.username || "Usuario",
            role: actor.role || actor.accessLevel || "user",
          }
        : null,
      matchedCount: preview.matchedItems.length,
      autoCreatedCount: createdItems.length,
      unmatchedCount: (preview.blockedItems || []).length,
      movementCount: movementResult.movementCount,
      totalQuantity: preview.totalQuantity,
      totalValue: roundValue(preview.totalValue, 2),
      matchedItems: preview.matchedItems.map(function (item) {
        return {
          reportName: item.reportName || item.productName,
          productId: item.productId || null,
          productName: item.productName,
          quantity: item.quantity,
          unit: item.unit,
        };
      }),
      autoCreatedItems: createdItems.map(function (item) {
        return {
          productId: item.productId || null,
          productName: item.productName,
          quantity: item.quantity,
          unit: item.unit,
          category: item.category,
        };
      }),
      unmatchedItems: (preview.blockedItems || []).map(function (item) {
        return {
          productName: item.productName,
          quantity: item.quantity,
          reason: item.reason,
        };
      }),
    };

    if (existingImportIndex >= 0) {
      nextState.imports[existingImportIndex] = importRecord;
    } else {
      nextState.imports.push(importRecord);
    }

    return nextState;
  }

  function registerPreviewProducts(state, preview) {
    if (!preview) {
      throw new Error("Carregue uma totalizacao antes de cadastrar bebidas.");
    }

    const nextState = utils.cloneData(state);
    const lookup = createProductLookup(nextState);
    const createdItems = [];

    (preview.autoCreateItems || []).forEach(function (item) {
      const normalizedNameKey = utils.normalizeKey(item.productName || item.key);
      const existingProduct = lookup.get(item.key) || lookup.get(normalizedNameKey);

      if (existingProduct) {
        return;
      }

      const product = createProductFromImportItem(item);
      nextState.products.push(product);
      lookup.set(normalizedNameKey, product);
      createdItems.push(
        Object.assign({}, item, {
          productId: product.id,
          productName: product.name,
          unit: product.unit,
          category: product.category,
        })
      );
    });

    return {
      state: nextState,
      createdItems: createdItems,
    };
  }

  window.BarAraujoBusiness = {
    applyMovement: applyMovement,
    authenticateUser: authenticateUser,
    buildImportPreview: buildImportPreview,
    deleteBeverage: deleteBeverage,
    saveReportImport: saveReportImport,
    getBeverages: getBeverages,
    getDashboardData: getDashboardData,
    getUsers: getUsers,
    getInventoryValue: getInventoryValue,
    getLowStockProducts: getLowStockProducts,
    getMovementLabel: getMovementLabel,
    getRecentMovements: getRecentMovements,
    getStatusLabel: getStatusLabel,
    getStockLabel: getStockLabel,
    registerPreviewProducts: registerPreviewProducts,
    toggleBeverageStatus: toggleBeverageStatus,
    toggleUserStatus: toggleUserStatus,
    upsertBeverage: upsertBeverage,
    upsertUser: upsertUser,
  };
})(window.BarAraujoConfig, window.BarAraujoUtils);
