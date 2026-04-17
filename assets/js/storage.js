(function (config, firebaseService, mockData, utils) {
  function normalizeProduct(product) {
    if (!product || product.type && product.type !== "bebida") {
      return null;
    }

    return Object.assign(
      {
        type: "bebida",
        status: "active",
        aliases: [],
        supplier: "",
      },
      product,
      {
        aliases: utils.splitAliases(product && product.aliases),
      }
    );
  }

  function normalizeMovement(movement) {
    if (!movement) {
      return null;
    }

    const targetType = movement.targetType || movement.productType || "bebida";
    if (targetType !== "bebida") {
      return null;
    }

    return Object.assign(
      {
        type: "entrada",
        label: "Entrada de bebida",
        note: "",
        source: null,
        performedBy: null,
        financials: {
          estimatedRevenue: 0,
          estimatedCost: 0,
          estimatedProfit: 0,
          estimatedLoss: 0,
        },
      },
      movement
    );
  }

  function normalizeUser(user) {
    return Object.assign(
      {
        status: "active",
        accessLevel: "user",
        name: "",
        notes: "",
        username: "",
        password: "",
      },
      user,
      {
        accessLevel: user && user.accessLevel === "admin" ? "admin" : "user",
      }
    );
  }

  function normalizeImport(item) {
    return Object.assign(
      {
        matchedCount: 0,
        autoCreatedCount: 0,
        unmatchedCount: 0,
        movementCount: 0,
        totalQuantity: 0,
        totalValue: 0,
        importedBy: null,
        matchedItems: [],
        autoCreatedItems: [],
        unmatchedItems: [],
      },
      item
    );
  }

  function normalizeState(data) {
    const legacyUsers = Array.isArray(data && data.employees) ? data.employees : [];
    const sourceUsers = Array.isArray(data && data.users) ? data.users : legacyUsers;

    return {
      products: Array.isArray(data && data.products)
        ? data.products.map(normalizeProduct).filter(Boolean)
        : [],
      movements: Array.isArray(data && data.movements)
        ? data.movements.map(normalizeMovement).filter(Boolean)
        : [],
      users: sourceUsers
        ? sourceUsers.map(normalizeUser)
        : [],
      imports: Array.isArray(data && data.imports)
        ? data.imports.map(normalizeImport)
        : [],
      meta: data && data.meta ? data.meta : { version: 6 },
    };
  }

  function readStorage() {
    try {
      return window.localStorage.getItem(config.STORAGE_KEY);
    } catch (error) {
      console.warn("LocalStorage indisponivel. Usando apenas memoria da pagina.", error);
      return null;
    }
  }

  function writeStorage(value) {
    try {
      window.localStorage.setItem(config.STORAGE_KEY, value);
    } catch (error) {
      console.warn("Nao foi possivel gravar no localStorage.", error);
    }
  }

  function loadState() {
    const rawValue = readStorage();

    if (!rawValue) {
      const seededState = mockData.createMockState();
      saveState(seededState);
      return normalizeState(seededState);
    }

    try {
      return normalizeState(JSON.parse(rawValue));
    } catch (error) {
      console.error("Erro ao carregar dados locais. Restaurando mock inicial.", error);
      const seededState = mockData.createMockState();
      saveState(seededState);
      return normalizeState(seededState);
    }
  }

  async function loadCloudState() {
    if (!firebaseService || !firebaseService.isEnabled()) {
      return null;
    }

    try {
      const remoteState = await firebaseService.loadState();
      return remoteState ? normalizeState(remoteState) : null;
    } catch (error) {
      console.error("Erro ao carregar dados do Firebase.", error);
      return null;
    }
  }

  async function syncCloudState(state) {
    if (!firebaseService || !firebaseService.isEnabled()) {
      return false;
    }

    try {
      await firebaseService.saveState(normalizeState(state));
      return true;
    } catch (error) {
      console.error("Erro ao sincronizar dados com o Firebase.", error);
      throw error;
    }
  }

  function saveState(state) {
    const nextState = normalizeState(
      Object.assign({}, state, {
        meta: Object.assign({}, state.meta || {}, {
          updatedAt: new Date().toISOString(),
          version: 6,
        }),
      })
    );

    writeStorage(JSON.stringify(nextState));
    return utils.cloneData(nextState);
  }

  window.BarAraujoStorage = {
    loadState: loadState,
    loadCloudState: loadCloudState,
    normalizeState: normalizeState,
    saveState: saveState,
    syncCloudState: syncCloudState,
  };
})(window.BarAraujoConfig, window.BarAraujoFirebaseService, window.BarAraujoMockData, window.BarAraujoUtils);
