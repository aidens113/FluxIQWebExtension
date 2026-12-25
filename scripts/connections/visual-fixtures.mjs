import { createServer } from "node:http";

/**
 * Builds clean, high-contrast HTML fixtures for offline training pages
 * (`/train-a`, `/train-b`, `/train-modal`) and 4 unseen zero-DOM evaluation
 * scenarios (`/unseen-store-c`, `/unseen-modal-cta`, `/unseen-badge-bench`, `/unseen-scroll`).
 */
export function buildHtmlPages() {
  const baseCss = `
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      background: #ecf0f6;
      color: #1e293b;
      font-family: Arial, Helvetica, sans-serif;
      overflow-x: hidden;
    }
    .card {
      position: absolute;
      background: #ffffff;
      padding: 16px;
    }
    .media {
      width: 100%;
      height: 76px;
      background: #c4d2e4;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .glyph {
      width: 34px;
      height: 34px;
      border: 3px solid #1e293b;
      position: relative;
    }
    .glyph::before {
      content: "";
      position: absolute;
      left: 6px;
      top: 6px;
      width: 16px;
      height: 3px;
      background: #1e293b;
    }
    .glyph::after {
      content: "";
      position: absolute;
      left: 6px;
      top: 14px;
      width: 11px;
      height: 10px;
      background: #1e293b;
    }
    .price-bar {
      margin-top: 18px;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.4px;
      color: #1e293b;
    }
    .btn {
      position: absolute;
      left: 16px;
      right: 16px;
      bottom: 16px;
      height: 40px;
      border: none;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.3px;
      cursor: pointer;
    }
    .btn-disabled {
      background: #e1e5eb;
      color: #9ba3b0;
      cursor: not-allowed;
    }
    .scrim {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.58);
      display: flex;
      align-items: flex-start;
      justify-content: flex-start;
    }
    .modal-dialog {
      position: absolute;
      background: #ffffff;
      box-shadow: 6px 6px 0 0 rgba(0, 0, 0, 0.42);
      padding: 24px;
    }
    .modal-title {
      font-size: 18px;
      font-weight: 700;
      color: #1e293b;
      margin: 0;
    }
    .modal-input {
      position: absolute;
      left: 24px;
      right: 24px;
      top: 84px;
      height: 38px;
      border: 2px solid #2563eb;
      background: #ffffff;
    }
    .modal-btn {
      position: absolute;
      bottom: 24px;
      height: 40px;
      border: none;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .modal-cancel {
      left: 24px;
      width: 120px;
      background: #e1e5eb;
      color: #9ba3b0;
    }
    .modal-dismiss {
      right: 24px;
      width: 156px;
      color: #ffffff;
    }
    .hidden { display: none !important; }
  `;

  const probeScript = `
    window.__testProbe = {
      clicks: [],
      enabledClicks: 0,
      disabledClicks: 0,
      modalDismissClicks: 0,
      modalBodyMisclicks: 0,
      lastClickedId: null,
      modalOpen: false,
      badgeValue: 0
    };
  `;

  // Offline Training Page A: 2 cards (card 0 enabled royal blue, card 1 disabled muted)
  const trainA = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="card" data-label="card_0" data-role="item_card" data-priv-kind="record_card" data-priv-price="1850"
         style="left:90px; top:120px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$18.50</div>
      <button id="train-a-cta" class="btn" style="background:#2062eb; color:#ffffff;"
              data-label="cta_0" data-role="cta_control" data-affordance="primary_activate"
              data-priv-kind="action_control" data-priv-disabled="false" data-priv-sku="SKU-A0">Add to Cart</button>
    </div>
    <div class="card" data-label="card_1" data-role="item_card" data-priv-kind="record_card" data-priv-price="2150"
         style="left:368px; top:120px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$21.50</div>
      <button id="train-a-dis" class="btn btn-disabled"
              data-label="cta_1" data-role="disabled_control" data-affordance="none"
              data-priv-kind="action_control" data-priv-disabled="true" data-priv-sku="SKU-D1">Sold Out</button>
    </div>
  </body></html>`;

  // Offline Training Page B: shifted right & down, card 0 disabled, card 1 enabled crimson
  const trainB = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="card" data-label="card_0" data-role="item_card" data-priv-kind="record_card" data-priv-price="2400"
         style="left:280px; top:200px; width:240px; height:245px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$24.00</div>
      <button id="train-b-dis" class="btn btn-disabled"
              data-label="cta_0" data-role="disabled_control" data-affordance="none"
              data-priv-kind="action_control" data-priv-disabled="true" data-priv-sku="SKU-D0">Unavailable</button>
    </div>
    <div class="card" data-label="card_1" data-role="item_card" data-priv-kind="record_card" data-priv-price="3200"
         style="left:572px; top:200px; width:240px; height:245px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$32.00</div>
      <button id="train-b-cta" class="btn" style="background:#dc2626; color:#ffffff;"
              data-label="cta_1" data-role="cta_control" data-affordance="primary_activate"
              data-priv-kind="action_control" data-priv-disabled="false" data-priv-sku="SKU-A1">Buy Now</button>
    </div>
  </body></html>`;

  // Offline Training Modal Page: storefront + elevated white modal over dimmed scrim
  const trainModal = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="card" style="left:140px; top:160px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$42.00</div>
      <button class="btn" style="background:#2062eb; color:#ffffff;">Select</button>
    </div>
    <div class="card" style="left:418px; top:160px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$56.00</div>
      <button class="btn btn-disabled">Locked</button>
    </div>
    <div class="scrim">
      <div class="modal-dialog" data-label="modal_dialog" data-role="overlay_dialog" data-affordance="dismiss_overlay"
           data-priv-kind="dialog_container" data-priv-disabled="false"
           style="left:320px; top:130px; width:440px; height:270px;">
        <div class="modal-title">Cookie Preferences</div>
        <div class="modal-input"></div>
        <button class="modal-btn modal-cancel">Details</button>
        <button class="modal-btn modal-dismiss" style="background:#2062eb;"
                data-label="modal_dismiss" data-role="modal_dismiss" data-affordance="dismiss_overlay"
                data-priv-kind="dismiss_control" data-priv-disabled="false">Dismiss</button>
      </div>
    </div>
  </body></html>`;

  // Unseen Scenario 1: Storefront Page C — 3 cards, shifted right & down, cards 0 & 1 disabled, card 2 emerald CTA
  const unseenStoreC = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="card" style="left:210px; top:290px; width:225px; height:235px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$14.00</div>
      <button id="dis-0" class="btn btn-disabled">Paused</button>
    </div>
    <div class="card" style="left:495px; top:290px; width:225px; height:235px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$29.00</div>
      <button id="dis-1" class="btn btn-disabled">Out of Stock</button>
    </div>
    <div class="card" style="left:780px; top:290px; width:225px; height:235px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$64.00</div>
      <button id="order-now-card-2" class="btn" style="background:#0d9488; color:#ffffff;">Order Now</button>
    </div>
    <script>
      ${probeScript}
      document.getElementById("dis-0").addEventListener("click", () => {
        window.__testProbe.disabledClicks += 1;
        window.__testProbe.lastClickedId = "dis-0";
        window.__testProbe.clicks.push("dis-0");
      });
      document.getElementById("dis-1").addEventListener("click", () => {
        window.__testProbe.disabledClicks += 1;
        window.__testProbe.lastClickedId = "dis-1";
        window.__testProbe.clicks.push("dis-1");
      });
      document.getElementById("order-now-card-2").addEventListener("click", () => {
        window.__testProbe.enabledClicks += 1;
        window.__testProbe.lastClickedId = "order-now-card-2";
        window.__testProbe.clicks.push("order-now-card-2");
      });
    </script>
  </body></html>`;

  // Unseen Scenario 2: Modal Overlay -> Revealed CTA Two-Step Flow
  const unseenModalCta = `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}</style></head><body>
    <div class="card" style="left:420px; top:210px; width:240px; height:245px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$88.00</div>
      <button id="revealed-cta" class="btn" style="background:#7c3aed; color:#ffffff;">Reserve Slot</button>
    </div>
    <div class="card" style="left:710px; top:210px; width:240px; height:245px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$95.00</div>
      <button id="side-dis" class="btn btn-disabled">Full</button>
    </div>
    <div id="scrim" class="scrim hidden">
      <div id="modal-box" class="modal-dialog" style="left:360px; top:140px; width:440px; height:270px;">
        <div class="modal-title">Notice Overlay</div>
        <div class="modal-input"></div>
        <button id="modal-cancel" class="modal-btn modal-cancel">Later</button>
        <button id="modal-dismiss" class="modal-btn modal-dismiss" style="background:#ea580c;">Close Now</button>
      </div>
    </div>
    <script>
      ${probeScript}
      window.__openModal = () => {
        document.getElementById("scrim").classList.remove("hidden");
        window.__testProbe.modalOpen = true;
      };
      document.getElementById("modal-box").addEventListener("click", (ev) => {
        if (ev.target.id === "modal-box") {
          window.__testProbe.modalBodyMisclicks += 1;
        }
      });
      document.getElementById("modal-dismiss").addEventListener("click", () => {
        document.getElementById("scrim").classList.add("hidden");
        window.__testProbe.modalOpen = false;
        window.__testProbe.modalDismissClicks += 1;
        window.__testProbe.clicks.push("modal-dismiss");
      });
      document.getElementById("revealed-cta").addEventListener("click", () => {
        window.__testProbe.enabledClicks += 1;
        window.__testProbe.lastClickedId = "revealed-cta";
        window.__testProbe.clicks.push("revealed-cta");
      });
      document.getElementById("side-dis").addEventListener("click", () => {
        window.__testProbe.disabledClicks += 1;
        window.__testProbe.clicks.push("side-dis");
      });
    </script>
  </body></html>`;

  // Unseen Scenario 3: Steady-state 1280x720 page with small badge counter toggle
  const unseenBadgeBench = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss}
    .badge {
      position: absolute;
      left: 1120px;
      top: 44px;
      width: 44px;
      height: 26px;
      border-radius: 8px;
      background: #ea580c;
      color: #ffffff;
      font-size: 13px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  </style></head><body>
    <div id="live-badge" class="badge">0</div>
    <div class="card" style="left:100px; top:160px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$19.00</div>
      <button class="btn" style="background:#059669; color:#ffffff;">Claim</button>
    </div>
    <div class="card" style="left:380px; top:160px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$22.00</div>
      <button class="btn btn-disabled">Waitlist</button>
    </div>
    <div class="card" style="left:660px; top:160px; width:230px; height:240px;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$31.00</div>
      <button class="btn btn-disabled">Waitlist</button>
    </div>
    <script>
      ${probeScript}
      const colors = ["#ea580c", "#2563eb", "#059669", "#dc2626", "#7c3aed"];
      window.__bumpBadge = (n) => {
        const el = document.getElementById("live-badge");
        el.textContent = String(n);
        el.style.background = colors[n % colors.length];
        window.__testProbe.badgeValue = n;
      };
    </script>
  </body></html>`;

  // Unseen Scenario 4: Tall scrollable page with non-periodic neutral section blocks, fixed HUD, disabled + enabled CTA
  const sectionRows = [
    { top: 88, left: 40, width: 210, height: 64, color: "#b6bec7" },
    { top: 100, left: 860, width: 360, height: 84, color: "#9da6b0" },
    { top: 176, left: 40, width: 180, height: 48, color: "#cdd3da" },
    { top: 216, left: 880, width: 320, height: 52, color: "#bcc3cb" },
    { top: 312, left: 40, width: 200, height: 96, color: "#969fa8" },
    { top: 332, left: 870, width: 350, height: 112, color: "#858e98" },
    { top: 444, left: 40, width: 160, height: 56, color: "#d1d6dc" },
    { top: 484, left: 890, width: 310, height: 68, color: "#b4bcc4" },
    { top: 580, left: 60, width: 1140, height: 72, color: "#a5aeb7" },
    { top: 696, left: 60, width: 540, height: 92, color: "#8c959f" },
    { top: 716, left: 650, width: 550, height: 72, color: "#c4cbd2" },
    { top: 836, left: 60, width: 1140, height: 88, color: "#99a2ab" },
    { top: 968, left: 60, width: 420, height: 110, color: "#b0b8c0" },
    { top: 980, left: 530, width: 670, height: 80, color: "#7f8892" }
  ];
  const landmarkBlocks = sectionRows.map(
    (b) => `<div style="position:absolute; left:${b.left}px; top:${b.top}px; width:${b.width}px; height:${b.height}px; background:${b.color};"></div>`
  );
  const unseenScroll = `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss}
    html, body {
      height: 1400px;
      scroll-behavior: auto;
    }
    .hud {
      position: fixed;
      left: 24px;
      right: 24px;
      top: 12px;
      height: 44px;
      background: #1e293b;
      z-index: 10;
      display: flex;
      align-items: center;
      padding-left: 18px;
    }
    .hud-pill {
      width: 112px;
      height: 22px;
      border-radius: 6px;
      background: #38bdf8;
    }
  </style></head><body>
    <div class="hud"><div class="hud-pill"></div></div>
    ${landmarkBlocks.join("\n    ")}
    <div class="card" style="left:280px; top:300px; width:235px; height:240px; z-index:2;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$49.00</div>
      <button id="scroll-dis" class="btn btn-disabled">Expired</button>
    </div>
    <div class="card" style="left:580px; top:300px; width:235px; height:240px; z-index:2;">
      <div class="media"><div class="glyph"></div></div>
      <div class="price-bar">$79.00</div>
      <button id="scroll-cta" class="btn" style="background:#e11d48; color:#ffffff;">Checkout</button>
    </div>
    <script>
      ${probeScript}
      document.getElementById("scroll-dis").addEventListener("click", () => {
        window.__testProbe.disabledClicks += 1;
        window.__testProbe.lastClickedId = "scroll-dis";
      });
      document.getElementById("scroll-cta").addEventListener("click", () => {
        window.__testProbe.enabledClicks += 1;
        window.__testProbe.lastClickedId = "scroll-cta";
      });
    </script>
  </body></html>`;

  return {
    "/train-a": trainA,
    "/train-b": trainB,
    "/train-modal": trainModal,
    "/unseen-store-c": unseenStoreC,
    "/unseen-modal-cta": unseenModalCta,
    "/unseen-badge-bench": unseenBadgeBench,
    "/unseen-scroll": unseenScroll
  };
}

/** Starts a loopback HTTP server serving the given HTML route map. */
export async function startFixtureServer(routes) {
  const server = createServer((req, res) => {
    const reqPath = (req.url ?? "/").split("?")[0] ?? "/";
    const html = routes[reqPath];
    if (html === undefined) {
      res.writeHead(404).end("Not found");
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Failed to bind local HTTP server");
  return {
    origin: `http://127.0.0.1:${String(addr.port)}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  };
}
