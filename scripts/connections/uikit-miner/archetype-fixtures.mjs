/**
 * Canonical, site-agnostic structural `EnvironmentView` fixtures representing
 * five dominant web UI kits for offline deterministic render-mining.
 *
 * Every `view` uses only declared `showToModel: true` `webEnvironment` attributes
 * and real `webEnvironment` actions. Component grammar hints sit outside `view`
 * in `componentHints` so the miner traverses pure structural trees without
 * reading kit identifiers or site-specific labels.
 */

export const UI_KIT_IDS = Object.freeze([
  "mui",
  "radix",
  "headlessui",
  "shopify-dawn",
  "woocommerce"
]);

function node(ref, attributes, actions = [], children = []) {
  const out = { ref, attributes: { ...attributes } };
  if (actions.length > 0) {
    out.actions = [...actions];
  }
  if (children.length > 0) {
    out.children = [...children];
  }
  return out;
}

function view(nodes, context) {
  return {
    nodes: [...nodes],
    settled: true,
    ...(context !== undefined ? { context: { ...context } } : {})
  };
}

function buildMuiFixtures() {
  return [
    {
      id: "mui.select-sort-closed",
      kit: "mui",
      kitLabel: "Material UI",
      categories: ["sort_trigger"],
      componentHints: ["MuiSelect combobox trigger above dominant list"],
      view: view(
        [
          node(
            "mui-sort-cb",
            {
              kind: "combobox",
              name: "Sort by",
              text: "Relevance",
              value: "Relevance",
              closed: true,
              aboveList: "mui-grid",
              zone: "main"
            },
            ["click"]
          ),
          node(
            "mui-grid",
            { kind: "list", listRole: "dominant", zone: "main" },
            ["read_list"],
            [
              node("mui-item-1", { kind: "article", text: "Catalog Item A" }, [], [
                node("mui-item-1-title", { kind: "h2", text: "Catalog Item A" }),
                node("mui-item-1-price", { kind: "text", visualRole: "price", prominence: "high", text: "$40.00" })
              ]),
              node("mui-item-2", { kind: "article", text: "Catalog Item B" }, [], [
                node("mui-item-2-title", { kind: "h2", text: "Catalog Item B" }),
                node("mui-item-2-price", { kind: "text", visualRole: "price", prominence: "high", text: "$55.00" })
              ])
            ]
          )
        ],
        { url: "https://catalog.example.test/items", title: "Catalog Listing" }
      )
    },
    {
      id: "mui.select-sort-portal-open",
      kit: "mui",
      kitLabel: "Material UI",
      categories: ["sort_trigger", "portal_listbox"],
      componentHints: ["MuiSelect open combobox paired with MuiPopover portal listbox"],
      view: view(
        [
          node(
            "mui-sort-cb-open",
            {
              kind: "combobox",
              name: "Sort by",
              value: "Relevance",
              open: true,
              aboveList: "mui-grid-open",
              zone: "main"
            },
            ["click"]
          ),
          node("mui-grid-open", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"]),
          node(
            "mui-sort-portal",
            {
              kind: "listbox",
              name: "Sort by",
              zone: "overlay",
              origin: "agent_opened"
            },
            [],
            [
              node("mui-opt-rel", { kind: "option", text: "Relevance", selected: true }, ["click"]),
              node("mui-opt-asc", { kind: "option", text: "Price: Low to High" }, ["click"]),
              node("mui-opt-new", { kind: "option", text: "Newest" }, ["click"])
            ]
          )
        ],
        { url: "https://catalog.example.test/items", title: "Catalog Listing" }
      )
    },
    {
      id: "mui.dialog-modal",
      kit: "mui",
      kitLabel: "Material UI",
      categories: ["modal_close"],
      componentHints: ["MuiDialog modal backdrop with icon-only close button"],
      view: view(
        [
          node(
            "mui-dialog-backdrop",
            { kind: "dialog", modal: true, layer: "dialog", name: "Preferences", zone: "overlay" },
            [],
            [
              node(
                "mui-dialog-title-bar",
                { kind: "group", zone: "overlay" },
                [],
                [
                  node("mui-dialog-h2", { kind: "h2", text: "Preferences" }),
                  node(
                    "mui-dialog-close",
                    {
                      kind: "button",
                      name: "Close",
                      iconMeaning: "close",
                      controlShape: "icon_only",
                      zone: "overlay"
                    },
                    ["click"]
                  )
                ]
              ),
              node("mui-dialog-body", { kind: "text", text: "Update display settings." })
            ]
          ),
          node("mui-bg-list", { kind: "list", listRole: "dominant", covered: true }, ["read_list"])
        ],
        { url: "https://catalog.example.test/items", title: "Catalog Listing" }
      )
    },
    {
      id: "mui.autocomplete-popper",
      kit: "mui",
      kitLabel: "Material UI",
      categories: ["predictive_search", "portal_listbox"],
      componentHints: ["MuiAutocomplete combobox input with overlay popper listbox"],
      view: view(
        [
          node(
            "mui-ac-input",
            {
              kind: "combobox",
              name: "Search catalog",
              placeholder: "Search...",
              value: "lamp",
              open: true,
              zone: "header"
            },
            ["click", "type", "clear"]
          ),
          node(
            "mui-ac-popper",
            { kind: "listbox", name: "Suggestions", zone: "overlay", origin: "agent_opened" },
            [],
            [
              node("mui-ac-opt-1", { kind: "option", text: "Desk Lamp" }, ["click"]),
              node("mui-ac-opt-2", { kind: "option", text: "Floor Lamp" }, ["click"])
            ]
          )
        ],
        { url: "https://catalog.example.test/items", title: "Catalog Listing" }
      )
    },
    {
      id: "mui.pagination-nav",
      kit: "mui",
      kitLabel: "Material UI",
      categories: ["pagination_next"],
      componentHints: ["MuiPagination nav with numeric page buttons and chevron_next button"],
      view: view(
        [
          node("mui-list-paged", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"]),
          node(
            "mui-carousel-ctrl",
            { kind: "list", listRole: "carousel", zone: "main" },
            [],
            [
              node(
                "mui-carousel-next",
                { kind: "button", name: "Next slide", iconMeaning: "chevron_next", controlShape: "icon_only" },
                ["click"]
              )
            ]
          ),
          node(
            "mui-pager",
            { kind: "navigation", regionRole: "pager", name: "Pagination", zone: "main" },
            [],
            [
              node("mui-page-1", { kind: "button", text: "1", current: true }, ["click"]),
              node("mui-page-2", { kind: "button", text: "2" }, ["click"]),
              node(
                "mui-page-next",
                {
                  kind: "button",
                  name: "Go to next page",
                  iconMeaning: "chevron_next",
                  controlShape: "icon_only"
                },
                ["click"]
              )
            ]
          )
        ],
        { url: "https://catalog.example.test/items?page=1", title: "Catalog Listing" }
      )
    }
  ];
}

function buildRadixFixtures() {
  return [
    {
      id: "radix.combobox-sort-closed",
      kit: "radix",
      kitLabel: "Radix UI",
      categories: ["sort_trigger"],
      componentHints: ["[role=combobox][data-state=closed] trigger above dominant list"],
      view: view(
        [
          node(
            "radix-sort-trigger",
            {
              kind: "combobox",
              name: "Sort by",
              text: "Featured",
              value: "Featured",
              closed: true,
              aboveList: "radix-grid",
              zone: "main"
            },
            ["click"]
          ),
          node("radix-grid", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/items", title: "Filterable Catalog" }
      )
    },
    {
      id: "radix.combobox-sort-portal",
      kit: "radix",
      kitLabel: "Radix UI",
      categories: ["sort_trigger", "portal_listbox"],
      componentHints: ["[role=combobox][data-state=open] trigger paired with [role=listbox] portal"],
      view: view(
        [
          node(
            "radix-sort-open",
            {
              kind: "combobox",
              name: "Sort by",
              value: "Featured",
              open: true,
              aboveList: "radix-grid-open",
              zone: "main"
            },
            ["click"]
          ),
          node("radix-grid-open", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"]),
          node(
            "radix-listbox-portal",
            { kind: "listbox", name: "Sort by", zone: "overlay", origin: "agent_opened" },
            [],
            [
              node("radix-opt-feat", { kind: "option", text: "Featured", selected: true }, ["click"]),
              node("radix-opt-low", { kind: "option", text: "Price: Low to High" }, ["click"]),
              node("radix-opt-high", { kind: "option", text: "Price: High to Low" }, ["click"])
            ]
          )
        ],
        { url: "https://catalog.example.test/items", title: "Filterable Catalog" }
      )
    },
    {
      id: "radix.dialog-overlay",
      kit: "radix",
      kitLabel: "Radix UI",
      categories: ["modal_close"],
      componentHints: ["[role=dialog] overlay with modal flag and close button"],
      view: view(
        [
          node(
            "radix-dialog",
            { kind: "dialog", modal: true, layer: "dialog", name: "Filter details", zone: "overlay" },
            [],
            [
              node("radix-dlg-title", { kind: "h2", text: "Filter details" }),
              node(
                "radix-dlg-close",
                {
                  kind: "button",
                  name: "Close",
                  text: "Close",
                  iconMeaning: "close",
                  zone: "overlay"
                },
                ["click"]
              )
            ]
          ),
          node("radix-bg", { kind: "list", listRole: "dominant", covered: true }, ["read_list"])
        ],
        { url: "https://catalog.example.test/items", title: "Filterable Catalog" }
      )
    },
    {
      id: "radix.disclosure-filter",
      kit: "radix",
      kitLabel: "Radix UI",
      categories: ["filter_disclosure", "facet_panel"],
      componentHints: ["Accordion/collapsible disclosure [data-state=closed] and expanded facet region"],
      view: view(
        [
          node(
            "radix-filter-trigger",
            {
              kind: "button",
              text: "Filter",
              name: "Availability",
              closed: true,
              zone: "left_rail"
            },
            ["click"]
          ),
          node(
            "radix-facet-panel",
            { kind: "region", name: "Filters", zone: "left_rail", open: true },
            [],
            [
              node("radix-cb-instock", { kind: "checkbox", text: "In stock", unchecked: true, zone: "left_rail" }, ["check"]),
              node("radix-cb-sale", { kind: "checkbox", text: "On sale", unchecked: true, zone: "left_rail" }, ["check"])
            ]
          ),
          node("radix-grid-f", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/items", title: "Filterable Catalog" }
      )
    }
  ];
}

function buildHeadlessUiFixtures() {
  return [
    {
      id: "headlessui.listbox-sort",
      kit: "headlessui",
      kitLabel: "Headless UI",
      categories: ["sort_trigger", "portal_listbox"],
      componentHints: ["Listbox button trigger paired with [role=listbox] options"],
      view: view(
        [
          node(
            "hui-listbox-btn",
            {
              kind: "button",
              name: "Sort by",
              text: "Most popular",
              closed: true,
              aboveList: "hui-grid",
              zone: "main"
            },
            ["click"]
          ),
          node(
            "hui-listbox",
            { kind: "listbox", name: "Sort by", zone: "overlay", origin: "agent_opened" },
            [],
            [
              node("hui-opt-pop", { kind: "option", text: "Most popular", selected: true }, ["click"]),
              node("hui-opt-new", { kind: "option", text: "Newest" }, ["click"]),
              node("hui-opt-low", { kind: "option", text: "Price: Low to High" }, ["click"])
            ]
          ),
          node("hui-grid", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/items", title: "Product Catalog" }
      )
    },
    {
      id: "headlessui.disclosure-panel",
      kit: "headlessui",
      kitLabel: "Headless UI",
      categories: ["filter_disclosure", "facet_panel"],
      componentHints: ["Disclosure panel trigger button paired with filter checkbox region"],
      view: view(
        [
          node(
            "hui-disc-btn",
            {
              kind: "button",
              text: "Filters",
              name: "Filter options",
              closed: true,
              zone: "left_rail"
            },
            ["click"]
          ),
          node(
            "hui-disc-panel",
            { kind: "region", name: "Filters", zone: "left_rail", open: true },
            [],
            [
              node("hui-cb-1", { kind: "checkbox", text: "In stock", unchecked: true, zone: "left_rail" }, ["check"]),
              node("hui-cb-2", { kind: "checkbox", text: "Free shipping", unchecked: true, zone: "left_rail" }, ["check"])
            ]
          ),
          node("hui-grid-d", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/items", title: "Product Catalog" }
      )
    },
    {
      id: "headlessui.popover-filter",
      kit: "headlessui",
      kitLabel: "Headless UI",
      categories: ["filter_disclosure", "facet_panel"],
      componentHints: ["Popover filter menu trigger with checkbox facets and apply action"],
      view: view(
        [
          node(
            "hui-popover-btn",
            { kind: "button", text: "Filter", name: "Filter results", closed: true, zone: "main" },
            ["click"]
          ),
          node(
            "hui-popover-panel",
            { kind: "region", name: "Filter menu", zone: "overlay", open: true, origin: "agent_opened" },
            [],
            [
              node("hui-pop-cb", { kind: "checkbox", text: "Compact", unchecked: true, zone: "overlay" }, ["check"]),
              node("hui-pop-apply", { kind: "button", text: "Apply filters", zone: "overlay" }, ["click"])
            ]
          )
        ],
        { url: "https://catalog.example.test/items", title: "Product Catalog" }
      )
    }
  ];
}

function buildShopifyDawnFixtures() {
  return [
    {
      id: "shopify-dawn.facet-drawer-filter",
      kit: "shopify-dawn",
      kitLabel: "Shopify Dawn",
      categories: ["filter_disclosure", "facet_panel"],
      componentHints: ["Facet filter drawer trigger (Filter and sort) with checkbox facet region"],
      view: view(
        [
          node(
            "dawn-drawer-trigger",
            {
              kind: "button",
              text: "Filter and sort",
              name: "Filter and sort",
              closed: true,
              zone: "main"
            },
            ["click"]
          ),
          node(
            "dawn-facet-region",
            { kind: "region", name: "Filters", zone: "left_rail", open: true },
            [],
            [
              node("dawn-cb-stock", { kind: "checkbox", text: "In stock", unchecked: true, zone: "left_rail" }, ["check"]),
              node("dawn-cb-sale", { kind: "checkbox", text: "On sale", unchecked: true, zone: "left_rail" }, ["check"]),
              node("dawn-apply", { kind: "button", text: "Apply", zone: "left_rail" }, ["click"])
            ]
          ),
          node("dawn-grid-f", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/collections/all", title: "Product Catalog" }
      )
    },
    {
      id: "shopify-dawn.sort-dropdown",
      kit: "shopify-dawn",
      kitLabel: "Shopify Dawn",
      categories: ["sort_trigger"],
      componentHints: ["Native select sort dropdown above dominant product grid"],
      view: view(
        [
          node(
            "dawn-sort-select",
            {
              kind: "select",
              name: "Sort by",
              text: "Sort by",
              value: "Featured",
              options: ["Featured", "Best selling", "Price, low to high", "Price, high to low"],
              aboveList: "dawn-grid-s",
              zone: "main"
            },
            ["select"]
          ),
          node("dawn-grid-s", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/collections/all", title: "Product Catalog" }
      )
    },
    {
      id: "shopify-dawn.predictive-search",
      kit: "shopify-dawn",
      kitLabel: "Shopify Dawn",
      categories: ["predictive_search", "portal_listbox"],
      componentHints: ["Predictive search input with overlay listbox results"],
      view: view(
        [
          node(
            "dawn-search-input",
            {
              kind: "field[search]",
              name: "Search",
              placeholder: "Search",
              value: "lamp",
              open: true,
              zone: "header"
            },
            ["click", "type", "clear"]
          ),
          node(
            "dawn-predictive-list",
            { kind: "listbox", name: "Search results", zone: "overlay", origin: "agent_opened" },
            [],
            [
              node("dawn-pred-opt-1", { kind: "option", text: "Utility Lamp" }, ["click"]),
              node("dawn-pred-opt-2", { kind: "option", text: "Table Lamp" }, ["click"])
            ]
          )
        ],
        { url: "https://catalog.example.test/search?q=lamp", title: "Search Catalog" }
      )
    },
    {
      id: "shopify-dawn.product-grid-sale",
      kit: "shopify-dawn",
      kitLabel: "Shopify Dawn",
      categories: ["sale_price_pair"],
      componentHints: ["Product grid cards with active sale price and struck compare-at price"],
      view: view(
        [
          node(
            "dawn-product-grid",
            { kind: "list", listRole: "dominant", zone: "main" },
            ["read_list"],
            [
              node("dawn-card-sale", { kind: "article", text: "Utility Lamp" }, [], [
                node("dawn-card-sale-h", { kind: "h3", text: "Utility Lamp" }),
                node("dawn-card-sale-old", { kind: "text", visualRole: "price", struck: true, text: "$45.00" }),
                node("dawn-card-sale-now", { kind: "text", visualRole: "price", prominence: "high", text: "$29.00" }),
                node("dawn-card-sale-atc", { kind: "button", text: "Add to cart" }, ["click"])
              ]),
              node("dawn-card-regular", { kind: "article", text: "Field Pack" }, [], [
                node("dawn-card-reg-h", { kind: "h3", text: "Field Pack" }),
                node("dawn-card-reg-now", { kind: "text", visualRole: "price", prominence: "high", text: "$64.00" }),
                node("dawn-card-reg-atc", { kind: "button", text: "Add to cart" }, ["click"])
              ])
            ]
          )
        ],
        { url: "https://catalog.example.test/collections/all", title: "Product Catalog" }
      )
    }
  ];
}

function buildWooCommerceFixtures() {
  return [
    {
      id: "woocommerce.ordering-select",
      kit: "woocommerce",
      kitLabel: "WooCommerce",
      categories: ["sort_trigger"],
      componentHints: ["Ordering native select dropdown above dominant product grid"],
      view: view(
        [
          node(
            "woo-orderby",
            {
              kind: "select",
              name: "Sort by",
              text: "Sort by price: low to high",
              value: "Sort by popularity",
              options: [
                "Default sorting",
                "Sort by popularity",
                "Sort by price: low to high",
                "Sort by price: high to low"
              ],
              aboveList: "woo-grid-s",
              zone: "main"
            },
            ["select"]
          ),
          node("woo-grid-s", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"])
        ],
        { url: "https://catalog.example.test/shop", title: "Product Catalog" }
      )
    },
    {
      id: "woocommerce.product-grid-sale",
      kit: "woocommerce",
      kitLabel: "WooCommerce",
      categories: ["sale_price_pair"],
      componentHints: ["Product grid cards with Add to cart, active sale price, and struck regular price"],
      view: view(
        [
          node(
            "woo-product-grid",
            { kind: "list", listRole: "dominant", zone: "main" },
            ["read_list"],
            [
              node("woo-card-sale", { kind: "article", text: "Canvas Satchel" }, [], [
                node("woo-card-sale-h", { kind: "h2", text: "Canvas Satchel" }),
                node("woo-card-sale-old", { kind: "text", visualRole: "price", struck: true, text: "$49.00" }),
                node("woo-card-sale-now", { kind: "text", visualRole: "price", prominence: "high", text: "$34.00" }),
                node("woo-card-sale-atc", { kind: "button", text: "Add to cart" }, ["click"])
              ]),
              node("woo-card-regular", { kind: "article", text: "Ceramic Mug" }, [], [
                node("woo-card-reg-h", { kind: "h2", text: "Ceramic Mug" }),
                node("woo-card-reg-now", { kind: "text", visualRole: "price", prominence: "high", text: "$18.00" }),
                node("woo-card-reg-atc", { kind: "button", text: "Add to cart" }, ["click"])
              ])
            ]
          )
        ],
        { url: "https://catalog.example.test/shop", title: "Product Catalog" }
      )
    },
    {
      id: "woocommerce.numeric-pagination",
      kit: "woocommerce",
      kitLabel: "WooCommerce",
      categories: ["pagination_next"],
      componentHints: ["Numeric pagination nav with Next arrow link"],
      view: view(
        [
          node("woo-list-paged", { kind: "list", listRole: "dominant", zone: "main" }, ["read_list"]),
          node(
            "woo-pager",
            { kind: "navigation", regionRole: "pager", name: "Pagination", zone: "main" },
            [],
            [
              node("woo-page-1", { kind: "link", text: "1", current: true, link: "/shop/page/1" }, ["click"]),
              node("woo-page-2", { kind: "link", text: "2", link: "/shop/page/2" }, ["click"]),
              node(
                "woo-page-next",
                {
                  kind: "link",
                  text: "Next ->",
                  name: "Next page",
                  iconMeaning: "chevron_next",
                  link: "/shop/page/2"
                },
                ["click"]
              )
            ]
          )
        ],
        { url: "https://catalog.example.test/shop", title: "Product Catalog" }
      )
    }
  ];
}

export function buildUiKitArchetypeFixtures() {
  return [
    ...buildMuiFixtures(),
    ...buildRadixFixtures(),
    ...buildHeadlessUiFixtures(),
    ...buildShopifyDawnFixtures(),
    ...buildWooCommerceFixtures()
  ];
}

export const UI_KIT_ARCHETYPE_FIXTURES = Object.freeze(buildUiKitArchetypeFixtures());
