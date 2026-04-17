(function (config, storage, parser, business, ui, utils) {
  const dom = {
    appShell: document.getElementById("app-shell"),
    loginShell: document.getElementById("login-shell"),
    loginForm: document.getElementById("login-form"),
    nav: document.getElementById("sidebar-nav"),
    viewTitle: document.getElementById("view-title"),
    authUserPill: document.getElementById("auth-user-pill"),
    syncStatusPill: document.getElementById("sync-status-pill"),
    storageModeTitle: document.getElementById("storage-mode-title"),
    storageModeDescription: document.getElementById("storage-mode-description"),
    views: Array.from(document.querySelectorAll(".view")),
    roots: {
      dashboard: document.getElementById("dashboard-root"),
      beverages: document.getElementById("beverages-root"),
      movements: document.getElementById("movements-root"),
      imports: document.getElementById("imports-root"),
      accesses: document.getElementById("accesses-root"),
    },
    toast: document.getElementById("toast"),
  };

  let state = storage.loadState();
  const dirtyViews = new Set(["dashboard", "beverages", "movements", "imports", "accesses"]);
  let cloudSyncPromise = Promise.resolve();
  const authState = loadSession();

  const uiState = {
    currentView: "dashboard",
    editingBeverageId: null,
    editingUserId: null,
    searchTerm: "",
    statusFilter: "todos",
    categoryFilter: "todos",
    movementType: "entrada",
    selectedMovementProductId: null,
    movementQuantity: "1",
    movementNote: "",
    importPreview: null,
  };

  function showToast(message, tone) {
    dom.toast.textContent = message;
    dom.toast.className = "toast is-visible " + (tone || "success");
    window.clearTimeout(showToast.timeoutId);
    showToast.timeoutId = window.setTimeout(function () {
      dom.toast.className = "toast";
    }, 2800);
  }

  function readSessionValue() {
    try {
      return window.sessionStorage.getItem(config.SESSION_KEY);
    } catch (error) {
      return null;
    }
  }

  function writeSessionValue(value) {
    try {
      window.sessionStorage.setItem(config.SESSION_KEY, value);
    } catch (error) {
      console.warn("Nao foi possivel salvar a sessao.", error);
    }
  }

  function clearSessionValue() {
    try {
      window.sessionStorage.removeItem(config.SESSION_KEY);
    } catch (error) {
      console.warn("Nao foi possivel limpar a sessao.", error);
    }
  }

  function loadSession() {
    const rawValue = readSessionValue();

    if (!rawValue) {
      return { isAuthenticated: false, user: null };
    }

    try {
      const parsed = JSON.parse(rawValue);
      const accessLevel = parsed && parsed.accessLevel;
      const isValidAccess = accessLevel === "admin" || accessLevel === "user";

      if (!isValidAccess) {
        clearSessionValue();
        return { isAuthenticated: false, user: null };
      }

      if (parsed && Object.prototype.hasOwnProperty.call(parsed, "password")) {
        delete parsed.password;
        writeSessionValue(JSON.stringify(parsed));
      }

      return {
        isAuthenticated: true,
        user: parsed || null,
      };
    } catch (error) {
      clearSessionValue();
      return { isAuthenticated: false, user: null };
    }
  }

  function persistSession(user) {
    authState.isAuthenticated = true;
    authState.user = user;
    writeSessionValue(JSON.stringify(user));
  }

  function clearSession() {
    authState.isAuthenticated = false;
    authState.user = null;
    clearSessionValue();
  }

  function isAdmin() {
    return Boolean(authState.user && authState.user.accessLevel === "admin");
  }

  function isBootstrapAdmin() {
    return Boolean(authState.user && authState.user.id === "bootstrap-admin");
  }

  function getCurrentUser() {
    return authState.user;
  }

  function getAllowedViews() {
    if (!authState.isAuthenticated) {
      return [];
    }

    return isAdmin() ? ["dashboard", "beverages", "movements", "imports", "accesses"] : ["movements"];
  }

  function getDefaultView() {
    return isAdmin() ? "dashboard" : "movements";
  }

  function canAccessView(view) {
    return getAllowedViews().includes(view);
  }

  function updateAuthUi() {
    if (dom.loginShell) {
      dom.loginShell.classList.toggle("is-hidden", authState.isAuthenticated);
    }

    if (dom.appShell) {
      dom.appShell.classList.toggle("is-hidden", !authState.isAuthenticated);
    }

    if (dom.authUserPill) {
      dom.authUserPill.textContent = authState.user
        ? authState.user.name + " | " + (isAdmin() ? "Administrador" : "Usuario")
        : "Acesso";
    }

    Array.from(dom.nav.querySelectorAll("[data-view]")).forEach(function (button) {
      button.classList.toggle("is-hidden", !canAccessView(button.dataset.view));
    });
  }

  function updateStorageStatus(options) {
    if (!dom.syncStatusPill || !dom.storageModeTitle || !dom.storageModeDescription) {
      return;
    }

    const hasCloud = Boolean(window.BarAraujoFirebaseService && window.BarAraujoFirebaseService.isEnabled());
    const isSynced = Boolean(options && options.isSynced);

    if (hasCloud) {
      dom.storageModeTitle.textContent = "Firebase conectado";
      dom.storageModeDescription.textContent = "Os dados ficam locais e tambem sincronizam com a nuvem.";
      dom.syncStatusPill.textContent = isSynced ? "Firebase sincronizado" : "Firebase conectado";
      return;
    }

    dom.storageModeTitle.textContent = "MVP local";
    dom.storageModeDescription.textContent = "Os dados ficam salvos no navegador.";
    dom.syncStatusPill.textContent = "Modo local";
  }

  function validateSessionAgainstState() {
    if (!authState.isAuthenticated || isBootstrapAdmin()) {
      return;
    }

    const user = (state.users || []).find(function (item) {
      return item.id === authState.user.id;
    });

    if (!user || user.status !== "active") {
      clearSession();
      updateAuthUi();
      showToast("Seu acesso foi removido ou inativado. Entre novamente.", "error");
      return;
    }

    authState.user = {
      id: user.id,
      username: user.username,
      name: user.name || user.username,
      role: user.accessLevel === "admin" ? "Administrador" : "Usuario",
      accessLevel: user.accessLevel,
    };
    writeSessionValue(JSON.stringify(authState.user));
  }

  function markDirty(views) {
    views.forEach(function (view) {
      dirtyViews.add(view);
    });
  }

  function markAllDirty() {
    markDirty(["dashboard", "beverages", "movements", "imports", "accesses"]);
  }

  function persistState(nextState) {
    state = storage.saveState(nextState);
    validateSessionAgainstState();
    markAllDirty();
    scheduleCloudSync();
  }

  function scheduleCloudSync() {
    const snapshot = utils.cloneData(state);

    cloudSyncPromise = cloudSyncPromise
      .then(function () {
        return storage.syncCloudState(snapshot);
      })
      .then(function (didSync) {
        updateStorageStatus({ isSynced: didSync });
      })
      .catch(function (error) {
        console.error("Falha ao sincronizar com Firebase.", error);
        updateStorageStatus();
      });
  }

  async function bootstrapCloudState() {
    try {
      const cloudState = await storage.loadCloudState();

      if (cloudState) {
        state = storage.saveState(cloudState);
        validateSessionAgainstState();
        markAllDirty();
        renderAndStay();
        updateStorageStatus({ isSynced: true });
        return;
      }

      if (window.BarAraujoFirebaseService && window.BarAraujoFirebaseService.isEnabled()) {
        updateStorageStatus();
        scheduleCloudSync();
        return;
      }

      updateStorageStatus();
    } catch (error) {
      console.error("Falha ao inicializar dados remotos.", error);
      updateStorageStatus();
      showToast("Firebase indisponivel. Sistema segue em modo local.", "error");
    }
  }

  function resetBeverageForm() {
    uiState.editingBeverageId = null;
    markDirty(["beverages"]);
  }

  function resetUserForm() {
    uiState.editingUserId = null;
    markDirty(["accesses"]);
  }

  function resetImportPreview() {
    uiState.importPreview = null;
    markDirty(["imports"]);
  }

  function openNewBeverageForm() {
    resetBeverageForm();
    setActiveView("beverages");
  }

  function openNewUserForm() {
    resetUserForm();
    setActiveView("accesses");
  }

  function setActiveView(view) {
    if (!canAccessView(view)) {
      return;
    }

    uiState.currentView = view;
    dom.viewTitle.textContent = config.VIEW_TITLES[view];

    dom.views.forEach(function (section) {
      section.classList.toggle("is-active", section.dataset.view === view);
    });

    Array.from(dom.nav.querySelectorAll(".nav-link")).forEach(function (button) {
      button.classList.toggle("active", button.dataset.view === view);
    });

    renderCurrentView();
  }

  function syncUiState() {
    const beverages = business.getBeverages(state, { includeInactive: false });
    const selected = beverages.find(function (product) {
      return product.id === uiState.selectedMovementProductId;
    }) || beverages[0] || null;

    if (!isAdmin()) {
      uiState.movementType = "entrada";
    }

    uiState.selectedMovementProductId = selected ? selected.id : null;

    if (uiState.editingBeverageId && !state.products.find(function (product) { return product.id === uiState.editingBeverageId; })) {
      resetBeverageForm();
    }

    if (uiState.editingUserId && !state.users.find(function (user) { return user.id === uiState.editingUserId; })) {
      resetUserForm();
    }

    if (!canAccessView(uiState.currentView)) {
      uiState.currentView = getDefaultView();
    }
  }

  function renderCurrentView() {
    syncUiState();

    if (!dirtyViews.has(uiState.currentView)) {
      return;
    }

    const root = dom.roots[uiState.currentView];
    if (!root) {
      return;
    }

    if (uiState.currentView === "dashboard") {
      root.innerHTML = ui.renderDashboardView({
        dashboard: business.getDashboardData(state, getCurrentUser()),
        isAdmin: isAdmin(),
      });
    }

    if (uiState.currentView === "beverages") {
      root.innerHTML = ui.renderBeveragesView({
        state: state,
        uiState: uiState,
        beverages: business.getBeverages(state, {
          search: uiState.searchTerm,
          status: uiState.statusFilter,
          category: uiState.categoryFilter,
        }),
      });
    }

    if (uiState.currentView === "movements") {
      root.innerHTML = ui.renderMovementsView({
        uiState: uiState,
        isAdmin: isAdmin(),
        beverages: business.getBeverages(state, { includeInactive: false }),
        movements: business.getRecentMovements(state, {
          limit: 12,
          performedById: isAdmin() ? "" : (getCurrentUser() ? getCurrentUser().id : ""),
        }),
      });
    }

    if (uiState.currentView === "imports") {
      root.innerHTML = ui.renderImportsView({
        preview: uiState.importPreview,
        imports: utils.sortByDateDesc(state.imports, function (item) {
          return item.importedAt;
        }),
      });
    }

    if (uiState.currentView === "accesses") {
      root.innerHTML = ui.renderAccessesView({
        state: state,
        uiState: uiState,
        users: business.getUsers(state),
      });
    }

    dirtyViews.delete(uiState.currentView);
  }

  function renderAndStay() {
    markDirty([uiState.currentView]);
    renderCurrentView();
  }

  function loadBeverageIntoForm(productId) {
    if (!isAdmin()) {
      return;
    }

    const product = state.products.find(function (item) {
      return item.id === productId;
    });

    if (!product) {
      return;
    }

    uiState.editingBeverageId = product.id;
    markDirty(["beverages"]);
    setActiveView("beverages");
  }

  function loadUserIntoForm(userId) {
    if (!isAdmin()) {
      return;
    }

    const user = state.users.find(function (item) {
      return item.id === userId;
    });

    if (!user) {
      return;
    }

    uiState.editingUserId = user.id;
    markDirty(["accesses"]);
    setActiveView("accesses");
  }

  function executeEditBeverage(productId) {
    loadBeverageIntoForm(productId);
  }

  function executeToggleBeverageStatus(productId) {
    if (!isAdmin()) {
      showToast("Seu perfil nao tem acesso a esta area.", "error");
      return;
    }

    try {
      persistState(business.toggleBeverageStatus(state, productId));
      showToast("Status da bebida atualizado.");
      renderCurrentView();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function executeDeleteBeverage(productId) {
    if (!isAdmin()) {
      showToast("Seu perfil nao tem acesso a esta area.", "error");
      return;
    }

    try {
      persistState(business.deleteBeverage(state, productId));
      if (uiState.editingBeverageId === productId) {
        resetBeverageForm();
      }
      showToast("Bebida excluida com sucesso.");
      renderCurrentView();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function executeEditUser(userId) {
    loadUserIntoForm(userId);
  }

  function executeToggleUserStatus(userId) {
    if (!isAdmin()) {
      showToast("Seu perfil nao tem acesso a esta area.", "error");
      return;
    }

    try {
      persistState(business.toggleUserStatus(state, userId));
      if (uiState.editingUserId === userId) {
        resetUserForm();
      }
      showToast("Status do acesso atualizado.");
      renderCurrentView();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function getCurrentActor() {
    if (isBootstrapAdmin()) {
      return {
        id: "bootstrap-admin",
        username: config.ADMIN_LOGIN.username,
        name: config.ADMIN_LOGIN.username,
        role: config.ADMIN_LOGIN.role,
        accessLevel: "admin",
      };
    }

    return getCurrentUser();
  }

  function getEventElement(event) {
    if (event.target && typeof event.target.closest === "function") {
      return event.target;
    }

    if (event.target && event.target.parentElement) {
      return event.target.parentElement;
    }

    return null;
  }

  function registerImportProducts(preview) {
    const registration = business.registerPreviewProducts(state, preview);
    const createdCount = registration.createdItems.length;

    if (!createdCount) {
      return {
        createdCount: 0,
        refreshedPreview: business.buildImportPreview(state, preview),
      };
    }

    persistState(registration.state);

    return {
      createdCount: createdCount,
      refreshedPreview: business.buildImportPreview(state, preview),
    };
  }

  function executeRegisterImportProducts() {
    if (!isAdmin()) {
      showToast("Seu perfil nao tem acesso a esta area.", "error");
      return;
    }

    try {
      const result = registerImportProducts(uiState.importPreview);
      uiState.importPreview = result.refreshedPreview;
      markDirty(["imports", "beverages"]);
      renderAndStay();
      showToast(result.createdCount + " bebidas cadastradas automaticamente.");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function executeSaveImport() {
    if (!isAdmin()) {
      showToast("Seu perfil nao tem acesso a esta area.", "error");
      return;
    }

    try {
      const importedCount = uiState.importPreview ? uiState.importPreview.totalQuantity : 0;
      const autoCreatedNames = uiState.importPreview
        ? (uiState.importPreview.autoCreateItems || []).map(function (item) { return item.productName; })
        : [];
      const autoCreatedCount = autoCreatedNames.length;
      const alreadyImported = uiState.importPreview ? uiState.importPreview.alreadyImported : false;
      persistState(business.saveReportImport(state, uiState.importPreview, getCurrentActor()));
      resetImportPreview();
      showToast(
        (alreadyImported ? "Totalizacao atualizada" : "Totalizacao salva") +
        " com " + importedCount + " vendas lancadas e " + autoCreatedCount + " bebidas novas cadastradas."
      );

      if (autoCreatedCount) {
        const firstCreatedProduct = state.products.find(function (product) {
          return autoCreatedNames.includes(product.name);
        });

        uiState.searchTerm = "";
        uiState.statusFilter = "todos";
        uiState.categoryFilter = "todos";

        if (firstCreatedProduct) {
          uiState.editingBeverageId = firstCreatedProduct.id;
        }

        markDirty(["beverages"]);
        setActiveView("beverages");
        return;
      }

      setActiveView("movements");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function executeClearImportPreview() {
    resetImportPreview();
    renderAndStay();
  }

  function handleNavClick(event) {
    const target = getEventElement(event);
    const button = target ? target.closest("[data-view]") : null;
    if (!button) {
      return false;
    }

    if (!canAccessView(button.dataset.view)) {
      showToast("Seu perfil nao tem acesso a esta area.", "error");
      return true;
    }

    setActiveView(button.dataset.view);
    return true;
  }

  function handleDocumentClick(event) {
    const target = getEventElement(event);
    if (!target) {
      return;
    }

    const openViewButton = target.closest("[data-open-view]");
    if (openViewButton) {
      setActiveView(openViewButton.dataset.openView);
      return;
    }

    if (target.id === "logout-button") {
      clearSession();
      updateAuthUi();
      setActiveView("dashboard");
      showToast("Sessao encerrada.");
      return;
    }

    if (handleNavClick(event)) {
      return;
    }

    if (target.closest("[data-open-new-beverage]")) {
      openNewBeverageForm();
      return;
    }

    if (target.closest("[data-open-new-user]")) {
      openNewUserForm();
      return;
    }

    const editBeverageButton = target.closest("[data-edit-beverage]");
    if (editBeverageButton) {
      executeEditBeverage(editBeverageButton.dataset.editBeverage);
      return;
    }

    const editUserButton = target.closest("[data-edit-user]");
    if (editUserButton) {
      executeEditUser(editUserButton.dataset.editUser);
      return;
    }

    if (target.id === "cancel-beverage-edit") {
      resetBeverageForm();
      renderAndStay();
      return;
    }

    if (target.id === "cancel-user-edit") {
      resetUserForm();
      renderAndStay();
      return;
    }

    const toggleBeverageButton = target.closest("[data-toggle-beverage-status]");
    if (toggleBeverageButton) {
      executeToggleBeverageStatus(toggleBeverageButton.dataset.toggleBeverageStatus);
      return;
    }

    const deleteBeverageButton = target.closest("[data-delete-beverage]");
    if (deleteBeverageButton) {
      executeDeleteBeverage(deleteBeverageButton.dataset.deleteBeverage);
      return;
    }

    const toggleUserButton = target.closest("[data-toggle-user-status]");
    if (toggleUserButton) {
      executeToggleUserStatus(toggleUserButton.dataset.toggleUserStatus);
      return;
    }

    if (target.closest("[data-clear-import-preview]")) {
      executeClearImportPreview();
      return;
    }

    if (target.closest("[data-register-import-products]") && isAdmin()) {
      executeRegisterImportProducts();
      return;
    }

    if ((target.closest("[data-save-import]") || target.closest("[data-apply-import]")) && isAdmin()) {
      executeSaveImport();
      return;
    }
  }

  async function handleReportFileChange(input) {
    if (!isAdmin()) {
      return;
    }

    const file = input.files && input.files[0];
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      const parsedReport = parser.parse(text, file.name);
      uiState.importPreview = business.buildImportPreview(state, parsedReport);

      if (uiState.importPreview.autoCreateItems && uiState.importPreview.autoCreateItems.length) {
        const shouldRegister = typeof window.confirm === "function"
          ? window.confirm(
              "Encontrei " + uiState.importPreview.autoCreateItems.length +
              " bebidas novas. Deseja cadastrar automaticamente agora?"
            )
          : false;

        if (shouldRegister) {
          const result = registerImportProducts(uiState.importPreview);
          uiState.importPreview = result.refreshedPreview;
          showToast(result.createdCount + " bebidas cadastradas automaticamente.");
        }
      }

      markDirty(["imports"]);
      setActiveView("imports");
      showToast("Totalizacao analisada com sucesso.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      input.value = "";
    }
  }

  function handleDocumentChange(event) {
    if (event.target.id === "beverage-category-filter") {
      uiState.categoryFilter = event.target.value;
      markDirty(["beverages"]);
      renderAndStay();
      return;
    }

    if (event.target.id === "beverage-status-filter") {
      uiState.statusFilter = event.target.value;
      markDirty(["beverages"]);
      renderAndStay();
      return;
    }

    if (event.target.id === "movement-type-select") {
      uiState.movementType = event.target.value;
      markDirty(["movements"]);
      renderAndStay();
      return;
    }

    if (event.target.id === "movement-product-select") {
      uiState.selectedMovementProductId = event.target.value;
      return;
    }

    if (event.target.id === "report-file-input") {
      handleReportFileChange(event.target);
    }
  }

  function handleDocumentInput(event) {
    if (event.target.id === "beverage-search-input") {
      uiState.searchTerm = event.target.value;
      markDirty(["beverages"]);
      renderAndStay();
      return;
    }

    if (event.target.name === "quantity" && event.target.form && event.target.form.id === "movement-form") {
      uiState.movementQuantity = event.target.value;
      return;
    }

    if (event.target.name === "note" && event.target.form && event.target.form.id === "movement-form") {
      uiState.movementNote = event.target.value;
    }
  }

  function handleBeverageSubmit(form) {
    try {
      const formData = new FormData(form);
      persistState(
        business.upsertBeverage(state, {
          id: formData.get("id") || null,
          name: formData.get("name"),
          aliases: formData.get("aliases"),
          category: formData.get("category"),
          unit: formData.get("unit"),
          stockQty: utils.parseNumber(formData.get("stockQty")),
          costPrice: utils.parseNumber(formData.get("costPrice")),
          salePrice: utils.parseNumber(formData.get("salePrice")),
          minStock: utils.parseNumber(formData.get("minStock")),
          supplier: formData.get("supplier"),
        })
      );
      resetBeverageForm();
      showToast("Bebida salva com sucesso.");
      setActiveView("beverages");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function handleUserSubmit(form) {
    try {
      const formData = new FormData(form);
      persistState(
        business.upsertUser(state, {
          id: formData.get("id") || null,
          name: formData.get("name"),
          username: formData.get("username"),
          password: formData.get("password"),
          accessLevel: formData.get("accessLevel"),
          status: formData.get("status"),
          notes: formData.get("notes"),
        })
      );
      resetUserForm();
      showToast("Acesso salvo com sucesso.");
      setActiveView(canAccessView("accesses") ? "accesses" : getDefaultView());
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function handleMovementSubmit(form) {
    try {
      const formData = new FormData(form);
      const movementType = isAdmin() ? formData.get("type") : "entrada";
      persistState(
        business.applyMovement(
          state,
          {
            type: movementType,
            productId: formData.get("productId"),
            quantity: utils.parseNumber(formData.get("quantity")),
            newStock: utils.parseNumber(formData.get("newStock")),
            note: formData.get("note"),
          },
          getCurrentActor()
        )
      );
      uiState.movementQuantity = "1";
      uiState.movementNote = "";
      markDirty(["movements", "dashboard", "beverages"]);
      showToast(isAdmin() ? "Movimentacao registrada com sucesso." : "Entrada registrada com sucesso.");
      setActiveView("movements");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function handleLoginSubmit(form) {
    const formData = new FormData(form);
    const username = String(formData.get("username") || "");
    const password = String(formData.get("password") || "");

    if (
      utils.normalizeKey(username) === utils.normalizeKey(config.ADMIN_LOGIN.username) &&
      password === config.ADMIN_LOGIN.password
    ) {
      persistSession({
        id: "bootstrap-admin",
        username: config.ADMIN_LOGIN.username,
        name: config.ADMIN_LOGIN.username,
        role: config.ADMIN_LOGIN.role,
        accessLevel: "admin",
      });
      updateAuthUi();
      setActiveView(getDefaultView());
      showToast("Login de administrador realizado com sucesso.");
      form.reset();
      return;
    }

    const user = business.authenticateUser(state, username, password);
    if (!user) {
      showToast("Usuario ou senha invalidos.", "error");
      return;
    }

    persistSession({
      id: user.id,
      username: user.username,
      name: user.name || user.username,
      role: user.accessLevel === "admin" ? "Administrador" : "Usuario",
      accessLevel: user.accessLevel,
    });
    updateAuthUi();
    setActiveView(getDefaultView());
    showToast("Login realizado com sucesso.");
    form.reset();
  }

  function handleDocumentSubmit(event) {
    if (event.target.id === "login-form") {
      event.preventDefault();
      handleLoginSubmit(event.target);
      return;
    }

    if (event.target.id === "beverage-form" && isAdmin()) {
      event.preventDefault();
      handleBeverageSubmit(event.target);
      return;
    }

    if (event.target.id === "user-form" && isAdmin()) {
      event.preventDefault();
      handleUserSubmit(event.target);
      return;
    }

    if (event.target.id === "movement-form") {
      event.preventDefault();
      handleMovementSubmit(event.target);
    }
  }

  function bindEvents() {
    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("change", handleDocumentChange);
    document.addEventListener("input", handleDocumentInput);
    document.addEventListener("submit", handleDocumentSubmit);
  }

  bindEvents();
  window.BarAraujoAppActions = {
    handleEditBeverage: executeEditBeverage,
    handleToggleBeverageStatus: executeToggleBeverageStatus,
    handleDeleteBeverage: executeDeleteBeverage,
    handleEditUser: executeEditUser,
    handleToggleUserStatus: executeToggleUserStatus,
    handleClearImportPreview: executeClearImportPreview,
    handleRegisterImportProducts: executeRegisterImportProducts,
    handleSaveImport: executeSaveImport,
  };
  updateStorageStatus();
  updateAuthUi();
  syncUiState();
  setActiveView(authState.isAuthenticated ? getDefaultView() : "dashboard");
  bootstrapCloudState();
})(window.BarAraujoConfig, window.BarAraujoStorage, window.BarAraujoReportParser, window.BarAraujoBusiness, window.BarAraujoUI, window.BarAraujoUtils);
