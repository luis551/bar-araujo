(function () {
  window.BarAraujoConfig = {
    STORAGE_KEY: "bar-araujo-stock-v2",
    SESSION_KEY: "bar-araujo-session-v2",
    VIEW_TITLES: {
      dashboard: "Dashboard",
      beverages: "Cadastro de bebidas",
      movements: "Movimentacoes",
      imports: "Totalizacoes",
      accesses: "Acessos",
    },
    ADMIN_LOGIN: {
      username: "Expeto",
      password: "1511",
      role: "Administrador",
      accessLevel: "admin",
    },
    PRODUCT_STATUS: [
      { value: "active", label: "Ativo" },
      { value: "inactive", label: "Inativo" },
    ],
    ACCESS_LEVELS: [
      { value: "user", label: "Usuario" },
      { value: "admin", label: "Administrador" },
    ],
    MOVEMENT_TYPES_ADMIN: [
      { value: "entrada", label: "Entrada de bebida" },
      { value: "saida_manual", label: "Saida manual" },
      { value: "venda_bebida", label: "Venda de bebida" },
      { value: "perda", label: "Perda" },
      { value: "ajuste_manual", label: "Ajuste manual" },
    ],
    MOVEMENT_TYPES_USER: [
      { value: "entrada", label: "Entrada de bebida" },
    ],
    BEVERAGE_UNITS: ["unidade", "garrafa", "lata", "long neck", "dose", "caixa"],
    BEVERAGE_CATEGORIES: [
      "Cerveja",
      "Refrigerante",
      "Agua",
      "Energetico",
      "Suco",
      "Destilado",
      "Outro",
    ],
    LOW_STOCK_LIMIT: 8,
    REPORT_IMPORT: {
      sourceTitle: "RESUMO DE VENDAS DOS PRODUTOS GERAL",
      allowedGroups: ["BEBIDAS", "BEBIDAS IFOOD"],
    },
  };
})();
