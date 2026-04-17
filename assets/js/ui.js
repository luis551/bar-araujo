(function (config, business, utils) {
  function renderOptions(options, selectedValue) {
    return options.map(function (option) {
      const value = typeof option === "string" ? option : option.value;
      const label = typeof option === "string" ? option : option.label;
      const selected = value === selectedValue ? " selected" : "";
      return '<option value="' + utils.escapeHtml(value) + '"' + selected + ">" + utils.escapeHtml(label) + "</option>";
    }).join("");
  }

  function fieldText(label, control, className) {
    return '<label' + (className ? ' class="' + className + '"' : "") + ">" + utils.escapeHtml(label) + control + "</label>";
  }

  function renderStatusBadge(status) {
    const className = status === "inactive" ? "neutral" : "success";
    return '<span class="badge ' + className + '">' + business.getStatusLabel(status) + "</span>";
  }

  function renderStockBadge(level) {
    const label = level === "critical" ? "Critico" : level === "warning" ? "Atencao" : "Ok";
    return '<span class="badge ' + level + '">' + label + "</span>";
  }

  function renderDashboardView(context) {
    const dashboard = context.dashboard;
    const isAdmin = context.isAdmin;
    const cards = [
      { label: "Bebidas cadastradas", value: utils.formatNumber(dashboard.totalProducts) },
      { label: "Bebidas ativas", value: utils.formatNumber(dashboard.totalActiveProducts) },
      { label: "Estoque baixo", value: utils.formatNumber(dashboard.lowStockItems.length) },
      { label: "Valor em estoque", value: utils.formatCurrency(dashboard.inventoryValue) },
      { label: "Vendas lancadas", value: utils.formatNumber(dashboard.totalSalesQuantity) },
    ];

    if (isAdmin) {
      cards.push({ label: "Acessos ativos", value: utils.formatNumber(dashboard.totalUsers) });
      cards.push({ label: "Totalizacoes importadas", value: utils.formatNumber(dashboard.totalImports) });
    }

    return (
      '<div class="stat-grid">' +
      cards.map(function (card) {
        return '<article class="stat-card"><span>' + utils.escapeHtml(card.label) + "</span><strong>" + utils.escapeHtml(card.value) + "</strong></article>";
      }).join("") +
      "</div>" +
      '<article class="panel">' +
      '<div class="panel-header split">' +
      '<div><p class="eyebrow">Acoes rapidas</p><h2>' + (isAdmin ? "Administracao de bebidas" : "Entrada de bebidas") + '</h2></div>' +
      '<div class="toolbar">' +
      '<button class="primary-btn" type="button" data-open-view="movements">Abrir movimentacoes</button>' +
      (isAdmin ? '<button class="ghost-btn" type="button" data-open-view="imports">Importar totalizacao</button>' : "") +
      (isAdmin ? '<button class="ghost-btn" type="button" data-open-view="beverages">Cadastrar bebida</button>' : "") +
      (isAdmin ? '<button class="ghost-btn" type="button" data-open-view="accesses">Gerenciar acessos</button>' : "") +
      "</div>" +
      "</div>" +
      '<p class="helper-text">' + (isAdmin
        ? "Use o cadastro de bebidas, a importacao da totalizacao e a area de acessos no mesmo painel."
        : "Seu acesso permite apenas registrar entrada de bebidas no estoque.") + "</p>" +
      "</article>" +
      '<div class="content-grid two-columns">' +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Alertas</p><h2>Bebidas com estoque baixo</h2></div></div>' +
      renderLowStockTable(dashboard.lowStockItems) +
      "</article>" +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Historico</p><h2>Ultimas movimentacoes</h2></div></div>' +
      renderMovementTable(dashboard.recentMovements, "Nenhuma movimentacao registrada ainda.") +
      "</article>" +
      "</div>" +
      (isAdmin
        ? '<article class="panel"><div class="panel-header"><div><p class="eyebrow">Importacoes</p><h2>Ultimas totalizacoes importadas</h2></div></div>' +
          renderImportHistoryTable(dashboard.recentImports, "Nenhuma totalizacao importada ainda.") +
          "</article>"
        : "")
    );
  }

  function renderLowStockTable(items) {
    if (!items.length) {
      return '<div class="empty-state">Nenhuma bebida abaixo do estoque minimo neste momento.</div>';
    }

    return (
      '<div class="table-wrap"><table><thead><tr><th>Bebida</th><th>Categoria</th><th>Estoque</th><th>Minimo</th><th>Status</th></tr></thead><tbody>' +
      items.map(function (item) {
        return (
          "<tr>" +
          "<td>" + utils.escapeHtml(item.name) + "</td>" +
          "<td>" + utils.escapeHtml(item.category) + "</td>" +
          "<td>" + utils.escapeHtml(business.getStockLabel(item)) + "</td>" +
          "<td>" + utils.formatNumber(item.minStock) + " " + utils.escapeHtml(item.unit) + "</td>" +
          "<td>" + renderStockBadge(item.stockStatus) + "</td>" +
          "</tr>"
        );
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function renderMovementTable(movements, emptyMessage) {
    if (!movements.length) {
      return '<div class="empty-state">' + utils.escapeHtml(emptyMessage) + "</div>";
    }

    return (
      '<div class="table-wrap"><table><thead><tr><th>Data</th><th>Tipo</th><th>Bebida</th><th>Qtd.</th><th>Usuario</th><th>Observacao</th></tr></thead><tbody>' +
      movements.map(function (movement) {
        return (
          "<tr>" +
          "<td>" + utils.escapeHtml(utils.formatDateTime(movement.createdAt)) + "</td>" +
          "<td>" + utils.escapeHtml(movement.label) + "</td>" +
          "<td>" + utils.escapeHtml(movement.targetName) + "</td>" +
          "<td>" + utils.formatNumber(movement.quantity) + " " + utils.escapeHtml(movement.unit) + "</td>" +
          "<td>" + utils.escapeHtml(movement.performedBy ? movement.performedBy.name : "-") + "</td>" +
          "<td>" + utils.escapeHtml(movement.note || "-") + "</td>" +
          "</tr>"
        );
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function renderBeverageActionButtons(product) {
    const toggleLabel = product.status === "inactive" ? "Ativar" : "Inativar";

    return (
      '<div class="table-actions">' +
      '<button class="table-action" type="button" data-edit-beverage="' + product.id + '" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleEditBeverage(\'' + product.id + '\')">Editar</button>' +
      '<button class="table-action" type="button" data-toggle-beverage-status="' + product.id + '" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleToggleBeverageStatus(\'' + product.id + '\')">' + toggleLabel + "</button>" +
      '<button class="table-action danger" type="button" data-delete-beverage="' + product.id + '" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleDeleteBeverage(\'' + product.id + '\')">Excluir</button>' +
      "</div>"
    );
  }

  function renderBeveragesView(context) {
    const state = context.state;
    const uiState = context.uiState;
    const editingProduct = uiState.editingBeverageId
      ? state.products.find(function (product) {
          return product.id === uiState.editingBeverageId;
        })
      : null;
    const beverages = context.beverages;

    return (
      '<div class="content-grid two-columns">' +
      '<article class="panel">' +
      '<div class="panel-header split"><div><p class="eyebrow">Cadastro</p><h2>' + (editingProduct ? "Editar bebida" : "Nova bebida") + '</h2></div><button class="ghost-btn" type="button" data-open-new-beverage="true">Limpar formulario</button></div>' +
      '<form id="beverage-form">' +
      '<input type="hidden" name="id" value="' + utils.escapeHtml(editingProduct ? editingProduct.id : "") + '">' +
      '<div class="form-grid">' +
      fieldText("Nome da bebida", '<input name="name" required value="' + utils.escapeHtml(editingProduct ? editingProduct.name : "") + '">') +
      fieldText("Categoria", '<select name="category">' + renderOptions(config.BEVERAGE_CATEGORIES, editingProduct ? editingProduct.category : "Cerveja") + "</select>") +
      fieldText("Unidade", '<select name="unit">' + renderOptions(config.BEVERAGE_UNITS, editingProduct ? editingProduct.unit : "garrafa") + "</select>") +
      fieldText("Quantidade em estoque", '<input name="stockQty" type="number" min="0" step="0.001" required value="' + (editingProduct ? editingProduct.stockQty : "") + '">') +
      fieldText("Preco de custo", '<input name="costPrice" type="number" min="0" step="0.01" required value="' + (editingProduct ? editingProduct.costPrice : "") + '">') +
      fieldText("Preco de venda", '<input name="salePrice" type="number" min="0" step="0.01" required value="' + (editingProduct ? editingProduct.salePrice : "") + '">') +
      fieldText("Estoque minimo", '<input name="minStock" type="number" min="0" step="0.001" required value="' + (editingProduct ? editingProduct.minStock : "") + '">') +
      fieldText("Fornecedor", '<input name="supplier" value="' + utils.escapeHtml(editingProduct ? editingProduct.supplier : "") + '">') +
      fieldText("Aliases do relatorio", '<input name="aliases" value="' + utils.escapeHtml(editingProduct ? (editingProduct.aliases || []).join(", ") : "") + '" placeholder="Ex.: COCA COLA LATA, Coca lata">', "span-2") +
      "</div>" +
      '<p class="helper-text">Use aliases para nomes que aparecem diferentes no relatorio semanal.</p>' +
      '<div class="form-actions">' +
      '<button class="primary-btn" type="submit">' + (editingProduct ? "Salvar bebida" : "Cadastrar bebida") + "</button>" +
      (editingProduct ? '<button class="ghost-btn" id="cancel-beverage-edit" type="button">Cancelar edicao</button>' : "") +
      "</div>" +
      "</form>" +
      "</article>" +
      '<article class="panel">' +
      '<div class="panel-header split">' +
      '<div><p class="eyebrow">Consulta</p><h2>Bebidas cadastradas</h2></div>' +
      '<div class="toolbar">' +
      fieldText("Categoria", '<select id="beverage-category-filter">' + renderOptions([{ value: "todos", label: "Todas" }].concat(config.BEVERAGE_CATEGORIES), uiState.categoryFilter) + "</select>", "toolbar-field") +
      fieldText("Status", '<select id="beverage-status-filter">' + renderOptions([{ value: "todos", label: "Todos" }].concat(config.PRODUCT_STATUS), uiState.statusFilter) + "</select>", "toolbar-field") +
      fieldText("Busca", '<input id="beverage-search-input" value="' + utils.escapeHtml(uiState.searchTerm || "") + '" placeholder="Nome da bebida">', "toolbar-field") +
      "</div>" +
      "</div>" +
      '<div class="table-wrap"><table><thead><tr><th>Bebida</th><th>Estoque</th><th>Precos</th><th>Aliases</th><th>Status</th><th>Acoes</th></tr></thead><tbody>' +
      (beverages.length
        ? beverages.map(function (product) {
            return (
              "<tr>" +
              "<td><strong>" + utils.escapeHtml(product.name) + "</strong><small class=\"cell-note\">" + utils.escapeHtml(product.category) + "</small></td>" +
              "<td>" + utils.escapeHtml(business.getStockLabel(product)) + "<small class=\"cell-note\">Min.: " + utils.formatNumber(product.minStock) + " " + utils.escapeHtml(product.unit) + "</small></td>" +
              "<td>Custo: " + utils.escapeHtml(utils.formatCurrency(product.costPrice)) + "<small class=\"cell-note\">Venda: " + utils.escapeHtml(utils.formatCurrency(product.salePrice)) + "</small></td>" +
              "<td>" + utils.escapeHtml((product.aliases || []).join(", ") || "-") + "</td>" +
              "<td>" + renderStatusBadge(product.status) + "</td>" +
              "<td>" + renderBeverageActionButtons(product) + "</td>" +
              "</tr>"
            );
          }).join("")
        : '<tr><td colspan="6"><div class="empty-state">Nenhuma bebida encontrada para o filtro atual.</div></td></tr>') +
      "</tbody></table></div>" +
      "</article>" +
      "</div>"
    );
  }

  function renderMovementsView(context) {
    const uiState = context.uiState;
    const products = context.beverages;
    const selectedProduct = products.find(function (product) {
      return product.id === uiState.selectedMovementProductId;
    }) || products[0] || null;
    const movementTypes = context.isAdmin ? config.MOVEMENT_TYPES_ADMIN : config.MOVEMENT_TYPES_USER;
    const rows = context.movements;
    const canSubmit = Boolean(selectedProduct);

    return (
      '<div class="content-grid two-columns">' +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Lancamento</p><h2>' + (context.isAdmin ? "Movimentar bebidas" : "Entrada de bebidas") + "</h2></div></div>" +
      '<form id="movement-form">' +
      '<div class="form-grid">' +
      (context.isAdmin
        ? fieldText("Tipo de movimentacao", '<select id="movement-type-select" name="type">' + renderOptions(movementTypes, uiState.movementType) + "</select>")
        : '<input type="hidden" name="type" value="entrada">') +
      fieldText(
        "Bebida",
        '<select name="productId" id="movement-product-select"' + (canSubmit ? "" : " disabled") + ">" +
          renderOptions(
            products.map(function (product) {
              return {
                value: product.id,
                label: product.name + " - " + business.getStockLabel(product),
              };
            }),
            selectedProduct ? selectedProduct.id : ""
          ) +
        "</select>"
      ) +
      (
        uiState.movementType === "ajuste_manual"
          ? fieldText("Estoque final", '<input name="newStock" type="number" min="0" step="0.001" required value="">')
          : fieldText("Quantidade", '<input name="quantity" type="number" min="0" step="0.001" required value="' + utils.escapeHtml(uiState.movementQuantity || "1") + '">')
      ) +
      fieldText("Observacao", '<textarea name="note" rows="4" placeholder="Fornecedor, lote, conferencia ou motivo da movimentacao.">' + utils.escapeHtml(uiState.movementNote || "") + "</textarea>", "span-2") +
      "</div>" +
      '<p class="helper-text">' + (context.isAdmin
        ? "Administrador pode registrar entradas, saidas, perdas, vendas e ajustes."
        : "Usuario pode registrar somente entrada de bebidas.") + "</p>" +
      '<div class="form-actions"><button class="primary-btn" type="submit"' + (canSubmit ? "" : " disabled") + '>' + (context.isAdmin ? "Registrar movimentacao" : "Registrar entrada") + "</button></div>" +
      "</form>" +
      "</article>" +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Historico</p><h2>' + (context.isAdmin ? "Ultimas movimentacoes" : "Suas ultimas entradas") + "</h2></div></div>" +
      renderMovementTable(rows, "Nenhuma movimentacao encontrada.") +
      "</article>" +
      "</div>"
    );
  }

  function renderImportPreview(preview) {
    return (
      '<div class="stack">' +
      '<div class="detail-grid">' +
      detailCard("Arquivo", preview.fileName) +
      detailCard("Periodo inicial", preview.periodStart || "-") +
      detailCard("Periodo final", preview.periodEnd || "-") +
      detailCard("Qtd. total no relatorio", utils.formatNumber(preview.totalQuantity)) +
      detailCard("Qtd. ja cadastrada", utils.formatNumber(preview.matchedQuantity)) +
      detailCard("Qtd. nova", utils.formatNumber(preview.autoCreateQuantity || 0)) +
      detailCard("Qtd. revisar", utils.formatNumber(preview.blockedQuantity || 0)) +
      "</div>" +
      '<p class="helper-text">As bebidas repetidas nas categorias do resumo geral foram somadas automaticamente. Ao salvar, o sistema cadastra o que faltar e lanca as quantidades vendidas em movimentacoes como venda de bebida.</p>' +
      '<article class="panel import-inner-panel"><div class="panel-header"><div><p class="eyebrow">Conferidos</p><h2>Bebidas identificadas no sistema</h2></div></div>' +
      renderImportMatchTable(preview.matchedItems, "Nenhuma bebida combinada com o cadastro atual.") +
      "</article>" +
      '<article class="panel import-inner-panel"><div class="panel-header split"><div><p class="eyebrow">Cadastro automatico</p><h2>Novas bebidas que serao cadastradas</h2></div>' +
      ((preview.autoCreateItems || []).length
        ? '<button class="ghost-btn" type="button" data-register-import-products="true" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleRegisterImportProducts()">Cadastrar agora</button>'
        : "") +
      "</div>" +
      renderImportAutoCreateTable(preview.autoCreateItems || [], "Nenhuma bebida nova encontrada. A totalizacao esta pronta para ser salva.") +
      "</article>" +
      '<article class="panel import-inner-panel"><div class="panel-header"><div><p class="eyebrow">Revisao manual</p><h2>Bebidas que exigem conferencia</h2></div></div>' +
      renderImportUnmatchedTable(preview.blockedItems || [], "Nenhuma bebida pendente para revisao.") +
      "</article>" +
      '<div class="form-actions">' +
      '<button class="primary-btn" id="save-import-button" type="button" data-save-import="true" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleSaveImport()"' + (!preview.totalQuantity ? " disabled" : "") + '>' + (preview.alreadyImported ? "Atualizar totalizacao" : "Salvar totalizacao") + "</button>" +
      '<button class="ghost-btn" id="clear-import-preview-button" type="button" data-clear-import-preview="true" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleClearImportPreview()">Limpar analise</button>' +
      "</div>" +
      (preview.alreadyImported
        ? '<p class="helper-text">Esta totalizacao ja existe no historico desde ' + utils.escapeHtml(utils.formatDateTime(preview.importedRecord.importedAt)) + ". Salvar novamente vai atualizar o registro e cadastrar automaticamente o que ainda faltar.</p>"
        : "") +
      "</div>"
    );
  }

  function renderImportMatchTable(items, emptyMessage) {
    if (!items.length) {
      return '<div class="empty-state">' + utils.escapeHtml(emptyMessage) + "</div>";
    }

    return (
      '<div class="table-wrap compact-table"><table><thead><tr><th>No relatorio</th><th>No sistema</th><th>Qtd.</th><th>Estoque atual</th></tr></thead><tbody>' +
      items.map(function (item) {
        return (
          "<tr>" +
          "<td>" + utils.escapeHtml(item.reportName || item.productName) + "</td>" +
          "<td>" + utils.escapeHtml(item.productName) + "</td>" +
          "<td>" + utils.formatNumber(item.quantity) + " " + utils.escapeHtml(item.unit) + "</td>" +
          "<td>" + utils.formatNumber(item.stockQty) + " " + utils.escapeHtml(item.unit) + "</td>" +
          "</tr>"
        );
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function renderImportUnmatchedTable(items, emptyMessage) {
    if (!items.length) {
      return '<div class="empty-state">' + utils.escapeHtml(emptyMessage) + "</div>";
    }

    return (
      '<div class="table-wrap compact-table"><table><thead><tr><th>Bebida do relatorio</th><th>Qtd.</th><th>Motivo</th></tr></thead><tbody>' +
      items.map(function (item) {
        return (
          "<tr>" +
          "<td>" + utils.escapeHtml(item.productName) + "</td>" +
          "<td>" + utils.formatNumber(item.quantity) + "</td>" +
          "<td>" + utils.escapeHtml(item.reason) + "</td>" +
          "</tr>"
        );
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function renderImportAutoCreateTable(items, emptyMessage) {
    if (!items.length) {
      return '<div class="empty-state">' + utils.escapeHtml(emptyMessage) + "</div>";
    }

    return (
      '<div class="table-wrap compact-table"><table><thead><tr><th>Bebida</th><th>Qtd.</th><th>Categoria sugerida</th><th>Unidade sugerida</th></tr></thead><tbody>' +
      items.map(function (item) {
        return (
          "<tr>" +
          "<td>" + utils.escapeHtml(item.productName) + "</td>" +
          "<td>" + utils.formatNumber(item.quantity) + "</td>" +
          "<td>" + utils.escapeHtml(item.suggestedCategory || "Outro") + "</td>" +
          "<td>" + utils.escapeHtml(item.suggestedUnit || "unidade") + "</td>" +
          "</tr>"
        );
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function renderImportHistoryTable(items, emptyMessage) {
    if (!items.length) {
      return '<div class="empty-state">' + utils.escapeHtml(emptyMessage) + "</div>";
    }

    return (
      '<div class="table-wrap compact-table"><table><thead><tr><th>Arquivo</th><th>Periodo</th><th>Qtd.</th><th>Ja cadastradas</th><th>Novas</th><th>Pendentes</th><th>Importado em</th></tr></thead><tbody>' +
      items.map(function (item) {
        const period = [item.periodStart, item.periodEnd].filter(Boolean).join(" ate ");
        return (
          "<tr>" +
          "<td>" + utils.escapeHtml(item.fileName) + "</td>" +
          "<td>" + utils.escapeHtml(period || "-") + "</td>" +
          "<td>" + utils.formatNumber(item.totalQuantity) + "</td>" +
          "<td>" + utils.formatNumber(item.matchedCount) + "</td>" +
          "<td>" + utils.formatNumber(item.autoCreatedCount || 0) + "</td>" +
          "<td>" + utils.formatNumber(item.unmatchedCount) + "</td>" +
          "<td>" + utils.escapeHtml(utils.formatDateTime(item.importedAt)) + "</td>" +
          "</tr>"
        );
      }).join("") +
      "</tbody></table></div>"
    );
  }

  function renderImportsView(context) {
    return (
      '<div class="stack">' +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Totalizacao semanal</p><h2>Importar totalizacao sem baixar estoque</h2></div></div>' +
      '<label class="upload-box">' +
      '<span>Selecione o arquivo `.txt` da totalizacao semanal</span>' +
      '<input id="report-file-input" type="file" accept=".txt,text/plain">' +
      "</label>" +
      '<p class="helper-text">A leitura usa o resumo geral de produtos, soma bebidas repetidas nas categorias de bebidas e salva a totalizacao apenas para conferencia.</p>' +
      (context.preview ? renderImportPreview(context.preview) : '<div class="empty-state">Selecione uma totalizacao para analisar e salvar.</div>') +
      "</article>" +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Historico</p><h2>Totalizacoes ja importadas</h2></div></div>' +
      renderImportHistoryTable(context.imports, "Nenhuma totalizacao importada ainda.") +
      "</article>" +
      "</div>"
    );
  }

  function renderUserActionButtons(user) {
    const toggleLabel = user.status === "inactive" ? "Ativar" : "Inativar";

    return (
      '<div class="table-actions">' +
      '<button class="table-action" type="button" data-edit-user="' + user.id + '" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleEditUser(\'' + user.id + '\')">Editar</button>' +
      '<button class="table-action" type="button" data-toggle-user-status="' + user.id + '" onclick="window.BarAraujoAppActions && window.BarAraujoAppActions.handleToggleUserStatus(\'' + user.id + '\')">' + toggleLabel + "</button>" +
      "</div>"
    );
  }

  function renderAccessesView(context) {
    const state = context.state;
    const uiState = context.uiState;
    const users = context.users;
    const editingUser = uiState.editingUserId
      ? state.users.find(function (user) {
          return user.id === uiState.editingUserId;
        })
      : null;

    return (
      '<div class="content-grid two-columns">' +
      '<article class="panel">' +
      '<div class="panel-header split"><div><p class="eyebrow">Login</p><h2>' + (editingUser ? "Editar acesso" : "Novo acesso") + '</h2></div><button class="ghost-btn" type="button" data-open-new-user="true">Limpar formulario</button></div>' +
      '<form id="user-form">' +
      '<input type="hidden" name="id" value="' + utils.escapeHtml(editingUser ? editingUser.id : "") + '">' +
      '<div class="form-grid">' +
      fieldText("Nome para mostrar", '<input name="name" value="' + utils.escapeHtml(editingUser ? editingUser.name : "") + '" placeholder="Ex.: Carlos">') +
      fieldText("Usuario de login", '<input name="username" required value="' + utils.escapeHtml(editingUser ? editingUser.username : "") + '">') +
      fieldText("Senha", '<input name="password" type="password"' + (editingUser ? "" : " required") + ' placeholder="' + utils.escapeHtml(editingUser ? "Deixe em branco para manter a atual" : "Digite a senha") + '">') +
      fieldText("Tipo de acesso", '<select name="accessLevel">' + renderOptions(config.ACCESS_LEVELS, editingUser ? editingUser.accessLevel : "user") + "</select>") +
      fieldText("Status", '<select name="status">' + renderOptions(config.PRODUCT_STATUS, editingUser ? editingUser.status : "active") + "</select>") +
      fieldText("Observacoes", '<textarea name="notes" rows="4">' + utils.escapeHtml(editingUser ? editingUser.notes : "") + "</textarea>", "span-2") +
      "</div>" +
      '<p class="helper-text">O acesso fixo principal nao aparece nesta lista. Ele continua como acesso de seguranca do sistema.</p>' +
      '<div class="form-actions">' +
      '<button class="primary-btn" type="submit">' + (editingUser ? "Salvar acesso" : "Cadastrar acesso") + "</button>" +
      (editingUser ? '<button class="ghost-btn" id="cancel-user-edit" type="button">Cancelar edicao</button>' : "") +
      "</div>" +
      "</form>" +
      "</article>" +
      '<article class="panel">' +
      '<div class="panel-header"><div><p class="eyebrow">Permissoes</p><h2>Acessos cadastrados</h2></div></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Nome</th><th>Usuario</th><th>Perfil</th><th>Status</th><th>Acoes</th></tr></thead><tbody>' +
      (users.length
        ? users.map(function (user) {
            return (
              "<tr>" +
              "<td>" + utils.escapeHtml(user.name || user.username) + "</td>" +
              "<td>" + utils.escapeHtml(user.username) + "</td>" +
              "<td>" + utils.escapeHtml(user.accessLevel === "admin" ? "Administrador" : "Usuario") + "</td>" +
              "<td>" + renderStatusBadge(user.status) + "</td>" +
              "<td>" + renderUserActionButtons(user) + "</td>" +
              "</tr>"
            );
          }).join("")
        : '<tr><td colspan="5"><div class="empty-state">Nenhum acesso cadastrado ainda.</div></td></tr>') +
      "</tbody></table></div>" +
      "</article>" +
      "</div>"
    );
  }

  function detailCard(label, value) {
    return '<article class="detail-card"><span>' + utils.escapeHtml(label) + "</span><strong>" + utils.escapeHtml(value) + "</strong></article>";
  }

  window.BarAraujoUI = {
    renderAccessesView: renderAccessesView,
    renderBeveragesView: renderBeveragesView,
    renderDashboardView: renderDashboardView,
    renderImportsView: renderImportsView,
    renderMovementsView: renderMovementsView,
  };
})(window.BarAraujoConfig, window.BarAraujoBusiness, window.BarAraujoUtils);
