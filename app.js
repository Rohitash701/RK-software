let currency = "INR";
let currentUser = null;
let customerProfile = null;
let customerWallet = null;
let customerTools = [];
let websiteSettings = {};

const $ = id => document.getElementById(id);
const symbol = () => currency === "INR" ? "₹" : "$";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

function money(amount, cur = currency) {
  return (cur === "INR" ? "₹" : "$") +
    Number(amount || 0).toFixed(2);
}

function toolPrice(tool) {
  const reseller = String(customerProfile?.account_type || "customer").toLowerCase() === "reseller";
  if (currency === "INR") {
    return Number((reseller ? tool.reseller_price_inr : null) ?? tool.price_inr ?? tool.price ?? 0);
  }
  return Number((reseller ? tool.reseller_price_usd : null) ?? tool.price_usd ?? 0);
}

function injectStyles() {
  if ($("rkDynamicStyles")) return;

  const style = document.createElement("style");
  style.id = "rkDynamicStyles";
  style.textContent = `
    .rk-account-area{padding:24px;background:#171717;color:white;border-radius:14px;margin:0}
    #rkDashboardNav{cursor:pointer}
    #rkModal .rk-modal-box{max-width:760px}
    #rkModal .rk-catalog-modal{width:min(1100px,100%);max-width:1100px}
    .rk-catalog-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-top:16px}
    .rk-catalog-grid .product{min-width:0}
    .rk-catalog-search{display:flex;gap:8px;margin:14px 0;flex-wrap:wrap}
    .rk-catalog-search input{flex:1;min-width:180px;padding:12px;border-radius:7px;border:1px solid #64748b}
    #rkModal .rk-account-area{display:block}
    .rk-account-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}
    .rk-info-card{background:#242424;border:1px solid #444;padding:16px;border-radius:10px}
    .rk-info-card h3{margin:0 0 10px;color:#f59e0b}
    .rk-action{background:#f59e0b;color:#111;border:0;border-radius:7px;padding:11px 16px;font-weight:bold;cursor:pointer;margin:5px 4px 5px 0}
    .rk-secondary{background:#444;color:white}
    .rk-order{background:#222;border:1px solid #444;padding:14px;border-radius:10px;margin:10px 0;color:white}
    .rk-order small{color:#bbb}
    .rk-modal{position:fixed;inset:0;background:#000c;z-index:99999;display:flex;align-items:center;justify-content:center;padding:15px}
    .rk-modal-box{background:#1e293b;color:white;width:100%;max-width:480px;max-height:90vh;overflow:auto;padding:22px;border-radius:14px}
    .rk-modal-box input,.rk-modal-box textarea,.rk-modal-box select{width:100%;padding:12px;margin:7px 0 13px;border-radius:7px;border:1px solid #64748b;background:#fff;color:#111}
    .rk-modal-box label{display:block;margin-top:8px}
    .rk-modal-close{float:right;background:#475569;color:white;border:0;padding:7px 12px;border-radius:6px}
    .rk-status{display:inline-block;padding:5px 9px;border-radius:5px;background:#444;color:#fff;font-size:12px}
    .rk-product-photo{width:100%;height:160px;object-fit:contain;background:#222;border-radius:8px;margin-bottom:10px}
    .rk-contact{background:#202020;color:white;padding:20px;border-radius:12px;margin:20px 0}
    .rk-contact img{max-width:210px;display:block;margin:12px 0;border-radius:8px;background:white;padding:5px}
    .rk-muted{color:#bbb;font-size:13px}
    .rk-empty{padding:16px;background:#222;color:#ccc;border-radius:8px}
  `;
  document.head.appendChild(style);
}

function ensureAccountArea() {
  if ($("rkCustomerArea")) return;

  const area = document.createElement("section");
  area.id = "rkCustomerArea";
  area.className = "rk-account-area";
  area.innerHTML = `
    <h2>MY <span style="color:#f59e0b">ACCOUNT</span></h2>
    <div id="rkAccountContent">Checking account...</div>
  `;

  let holder = $("rkAccountHolder");
  if (!holder) {
    holder = document.createElement("div");
    holder.id = "rkAccountHolder";
    holder.style.display = "none";
    document.body.appendChild(holder);
  }
  holder.appendChild(area);
  ensureDashboardButton();
}

function ensureDashboardButton() {
  const nav = $("mainNav");
  if (!nav || $("rkDashboardNav")) return;

  const link = document.createElement("a");
  link.id = "rkDashboardNav";
  link.href = "#dashboard";
  link.textContent = "Dashboard";
  link.style.display = "none";
  link.addEventListener("click", event => {
    event.preventDefault();
    nav.classList.remove("open");
    window.rkOpenDashboard();
  });
  nav.appendChild(link);
}

window.rkOpenServerCatalog = function() {
  showModal("Server Services", `
    <p class="rk-muted">Choose a server tool to view its details and place an order.</p>
    <div class="rk-catalog-search">
      <input id="rkServerSearchInput" type="search" placeholder="Search tools by name, category or details...">
      <button type="button" class="rk-action" id="rkServerSearchButton">Search</button>
    </div>
    <div id="rkServerCatalog" class="rk-catalog-grid"></div>
  `);
  const modalBox = Array.from(document.querySelectorAll(".rk-modal .rk-modal-box")).at(-1);
  modalBox?.classList.add("rk-catalog-modal");
  const catalog = $("rkServerCatalog");
  const searchInput = $("rkServerSearchInput");
  const renderCatalog = () => {
    if (!catalog) return;
    const query = (searchInput?.value || "").trim().toLowerCase();
    const filtered = customerTools.filter(tool =>
      [tool.name, tool.category, tool.description]
        .some(value => String(value || "").toLowerCase().includes(query))
    );
    catalog.innerHTML = filtered.length
      ? filtered.map(renderToolCard).join("")
      : "<div class='rk-empty'>No matching tools found.</div>";
  };
  $("rkServerSearchButton")?.addEventListener("click", renderCatalog);
  searchInput?.addEventListener("keydown", event => {
    if (event.key === "Enter") renderCatalog();
  });
  searchInput?.addEventListener("input", renderCatalog);
  renderCatalog();
};

window.rkOpenDashboard = function() {
  if (!currentUser) {
    window.location.href = "server.html#login";
    return;
  }

  ensureAccountArea();
  showModal("Customer Dashboard", "<div id='rkDashboardMount'></div>");
  const area = $("rkCustomerArea");
  const mount = $("rkDashboardMount");
  if (area && mount) mount.appendChild(area);
};

function ensureContactArea() {
  let contact = $("rkContactDetails");
  if (!contact) {
    contact = document.createElement("div");
    contact.id = "rkContactDetails";
    contact.className = "rk-contact";

    const support = $("support");
    if (support) {
      support.appendChild(contact);
    } else {
      document.querySelector("main")?.appendChild(contact);
    }
  }
  return contact;
}

function showMessage(messageText, isError = false) {
  let box = $("rkGlobalMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "rkGlobalMessage";
    box.style.cssText =
      "position:fixed;bottom:15px;left:15px;right:15px;z-index:100000;padding:13px;border-radius:8px;text-align:center;background:#222;color:white;box-shadow:0 3px 15px #0008";
    document.body.appendChild(box);
  }

  box.style.border = isError
    ? "1px solid #ef4444"
    : "1px solid #22c55e";

  box.textContent = messageText;

  setTimeout(() => box.remove(), 4500);
}

async function loadWebsiteSettings() {
  const { data, error } = await supabaseClient
    .from("rk_website_settings")
    .select("setting_key, setting_value");

  if (error) {
    console.warn("Website settings:", error.message);
    return;
  }

  websiteSettings = {};

  (data || []).forEach(row => {
    websiteSettings[row.setting_key] = row.setting_value;
  });

  const heroBannerUrl = settingValue("hero_banner_url");
  const heroBanner = $("rkMainHeroBanner");
  if (heroBanner && heroBannerUrl) {
    heroBanner.src = heroBannerUrl;
  }

  renderContactDetails();
}

async function enforceMaintenanceMode() {
  const enabledValue = settingValue("maintenance_mode");
  const enabled = enabledValue === true || String(enabledValue).toLowerCase() === "true";
  const existing = $("rkMaintenanceOverlay");

  if (!enabled) {
    existing?.remove();
    return false;
  }

  let isAdmin = false;
  if (currentUser) {
    try {
      const { data, error } = await supabaseClient.rpc("is_admin");
      if (!error) isAdmin = data === true;
    } catch (error) {
      console.warn("Admin maintenance bypass check:", error.message);
    }
  }

  if (isAdmin) {
    existing?.remove();
    return false;
  }

  if (!existing) {
    const overlay = document.createElement("div");
    overlay.id = "rkMaintenanceOverlay";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    const whatsapp = String(settingValue("whatsapp_number") || "").replace(/\D/g, "");
    const contact = whatsapp
      ? '<a href="https://wa.me/' + whatsapp + '" target="_blank" rel="noopener noreferrer">Contact RK SOFTWARE on WhatsApp</a>'
      : "";
    overlay.innerHTML =
      '<div class="rk-maintenance-card">' +
        '<div class="rk-maintenance-mark">RK</div>' +
        '<p class="rk-maintenance-kicker">RK SOFTWARE</p>' +
        '<h1>We’ll be back shortly</h1>' +
        '<p>Our website is temporarily under maintenance while we improve the service. Please check back soon.</p>' +
        contact +
      '</div>';
    document.body.appendChild(overlay);
  }

  return true;
}

function settingValue(key) {
  const value = websiteSettings[key];

  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value.value ?? value.url ?? "";
  }

  return value ?? "";
}

function renderContactDetails() {
  const contact = ensureContactArea();

  const email = settingValue("contact_email");
  const whatsapp = settingValue("whatsapp_number");

  const telegram = settingValue("telegram_link");
  const phone = String(whatsapp || "").replace(/\D/g, "");
  const whatsappLink = phone ? "https://wa.me/" + phone : "";
  const heroWhatsApp = $("rkHeroWhatsApp");
  if (heroWhatsApp) {
    if (whatsappLink) {
      heroWhatsApp.href = whatsappLink;
      heroWhatsApp.style.display = "inline-flex";
    } else {
      heroWhatsApp.style.display = "none";
    }
  }
  const gsmWhatsApp = document.querySelector(".rk-gsm-whatsapp");
  if (gsmWhatsApp && whatsappLink) gsmWhatsApp.href = whatsappLink;
  contact.innerHTML = `
    <h3>RK SOFTWARE SUPPORT</h3>
    ${email ? `<p>Contact Email: <a style="color:#ff9b45" href="mailto:${escapeHTML(email)}">${escapeHTML(email)}</a></p>` : ""}
    ${whatsapp ? `<p>WhatsApp: <a style="color:#25d366" href="${whatsappLink}" target="_blank" rel="noopener">${escapeHTML(whatsapp)}</a></p>` : ""}
    ${telegram ? `<p>Telegram: <a style="color:#38bdf8" href="${escapeHTML(telegram)}" target="_blank" rel="noopener">Open Telegram</a></p>` : ""}
    ${!email && !whatsapp && !telegram ? `<p class="rk-muted">Official contact details will appear here when configured by Admin.</p>` : ""}
  `;
  let floating = $("rkFloatingContact");
  if (!floating) {
    floating = document.createElement("div");
    floating.id = "rkFloatingContact";
    floating.className = "rk-floating-contact";
    document.body.appendChild(floating);
  }
  floating.innerHTML = `
    ${whatsappLink ? `<a class="rk-float-link rk-float-whatsapp" href="${whatsappLink}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp" title="WhatsApp">◉</a>` : ""}
    ${telegram ? `<a class="rk-float-link rk-float-telegram" href="${escapeHTML(telegram)}" target="_blank" rel="noopener" aria-label="Open Telegram" title="Telegram">➤</a>` : ""}
  `;
}

async function loadTools() {
  const productGrid = $("productGrid");
  const recentGrid = $("recentGrid");

  if (productGrid) productGrid.textContent = "Loading tools...";
  if (recentGrid) recentGrid.textContent = "Loading tools...";

  const { data, error } = await supabaseClient
    .from("tools")
    .select("*")
    .eq("is_active", true)
    .order("id", { ascending: false });

  if (error) {
    if (productGrid) productGrid.textContent = "Error: " + error.message;
    if (recentGrid) recentGrid.textContent = "Error: " + error.message;
    return;
  }

  customerTools = data || [];

  if (!customerTools.length) {
    if (productGrid) productGrid.textContent = "No tools available yet.";
    if (recentGrid) recentGrid.textContent = "No tools available yet.";
    return;
  }

  renderTools();
}

function renderToolCard(tool) {
  const price = currentUser ? money(toolPrice(tool)) : "Login to view price";
  const photo = tool.image_url
    ? `<img class="rk-product-photo" src="${escapeHTML(tool.image_url)}" alt="${escapeHTML(tool.name)}">`
    : `<div class="product-image">${escapeHTML(tool.name)}</div>`;

  return `
    <article class="product">
      ${photo}
      <div class="product-body">
        <h3>${escapeHTML(tool.name)}</h3>
        <div class="product-meta">
          <span>${escapeHTML(tool.category || "Service")}</span>
          <b class="price">${price}</b>
        </div>
        <p>${escapeHTML(tool.description || "Details coming soon")}</p>
        <button type="button" class="rk-action" onclick="rkOpenOrder(${Number(tool.id)})">
          View Details / Order
        </button>
      </div>
    </article>
  `;
}

function ensureServerCatalogLinks() {
  document.querySelectorAll('a[href="#server"]').forEach(link => {
    if (link.dataset.rkCatalogBound === "1") return;
    link.dataset.rkCatalogBound = "1";
    link.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      $("mainNav")?.classList.remove("open");
      window.rkOpenServerCatalog();
    });
  });
}


function renderGsmShowcase() {
  const holder = $("rkGsmToolShowcase");
  if (!holder) return;
  const brands = [
    {label:"UNLOCK TOOL",key:"unlock",mark:"UNLOCK"},
    {label:"TFM DONGLE",key:"tfm",mark:"TFM"},
    {label:"TSM DONGLE",key:"tsm",mark:"TSM"},
    {label:"EFT PRO",key:"eft",mark:"EFT"},
    {label:"CHIMERA",key:"chimera",mark:"CHIMERA"}
  ];
  holder.innerHTML = brands.map(brand => {
    const tool = customerTools.find(item => String(item.name || "").toLowerCase().includes(brand.key));
    let visual = '<div class="rk-dongle-visual rk-dongle-' + brand.key + '"><span>' + brand.mark + '</span></div>';
    if (tool && tool.image_url) visual = '<img src="' + escapeHTML(tool.image_url) + '" alt="' + escapeHTML(brand.label) + '">';
    return '<div class="rk-gsm-tool">' + visual + '<b>' + brand.label + '</b></div>';
  }).join("");
}

function renderHomeDashboard() {
  const section = $("rkHomeDashboard");
  if (!section) return;
  const loggedIn = !!currentUser;
  document.body.classList.toggle("rk-logged-in", loggedIn);
  section.style.display = loggedIn ? "flex" : "none";
  if (!loggedIn) return;
  const name = customerProfile?.full_name || currentUser.user_metadata?.full_name || currentUser.email || "Customer";
  const cards = $("rkHomeDashboardCards");
  const welcome = $("rkHomeWelcomeText");
  if (welcome) welcome.textContent = "Hello " + name + " — manage your wallet, orders and account here.";
  if (cards) {
    cards.innerHTML =
      '<div class="rk-home-stat"><small>WALLET BALANCE</small><b>' + money(customerWallet?.balance ?? 0) + '</b><span>' + escapeHTML(currency) + '</span></div>' +
      '<div class="rk-home-stat"><small>CUSTOMER ID</small><b>' + escapeHTML(customerProfile?.customer_id || "Pending") + '</b><span>YOUR ACCOUNT</span></div>' +
      '<div class="rk-home-stat"><small>ACCOUNT STATUS</small><b>' + (customerProfile?.is_blocked ? "BLOCKED" : "ACTIVE") + '</b><span>RK SOFTWARE</span></div>' +
      '<button class="rk-home-open" type="button" onclick="rkOpenDashboard()">OPEN FULL DASHBOARD ↗</button>';
  }
}

function renderTools() {
  const productGrid = $("productGrid");
  const recentGrid = $("recentGrid");

  if (!productGrid || !recentGrid) return;

  if (!customerTools.length) {
    productGrid.textContent = "No tools available yet.";
    recentGrid.textContent = "No tools available yet.";
    renderGsmShowcase();
    return;
  }

  productGrid.innerHTML = customerTools.slice(0, 6)
    .map(renderToolCard).join("");

  recentGrid.innerHTML = customerTools.slice(6)
    .map(renderToolCard).join("");
  renderGsmShowcase();
}

async function loadCustomerData() {
  if (!currentUser) return;

  const [profileResult, walletResult] = await Promise.all([
    supabaseClient
      .from("rk_customer_profiles")
      .select("*")
      .eq("user_id", currentUser.id)
      .maybeSingle(),

    supabaseClient
      .from("rk_wallet_accounts")
      .select("*")
      .eq("user_id", currentUser.id)
      .eq("currency", currency)
      .maybeSingle()
  ]);

  if (profileResult.error) {
    console.error(profileResult.error.message);
  }

  if (walletResult.error) {
    console.error(walletResult.error.message);
  }

  customerProfile = profileResult.data;
  customerWallet = walletResult.data;

  renderTools();
  renderAccount();
}

function renderAccount() {
  ensureDashboardButton();
  renderHomeDashboard();
  const dashboardLink = $("rkDashboardNav");
  if (dashboardLink) dashboardLink.style.display = currentUser ? "inline-block" : "none";

  const content = $("rkAccountContent");
  if (!content) return;

  if (!currentUser) {
    content.innerHTML = `
      <p>Login to view your wallet, place orders and check order history.</p>
      <button class="rk-action" onclick="window.location.href='server.html#login'">
        Login / Register
      </button>
    `;
    return;
  }

  const name = customerProfile?.full_name ||
    currentUser.user_metadata?.full_name ||
    currentUser.email;

  const balance = customerWallet?.balance ?? 0;

  content.innerHTML = `
    <p>Welcome, <b>${escapeHTML(name)}</b></p>
    <div class="rk-account-grid">
      <div class="rk-info-card">
        <h3>Wallet Balance</h3>
        <h2>${money(balance)}</h2>
        <small>${escapeHTML(currency)}</small>
      </div>
      <div class="rk-info-card">
        <h3>Customer ID</h3>
        <b>${escapeHTML(customerProfile?.customer_id || "Pending")}</b>
      </div>
      <div class="rk-info-card">
        <h3>Account Type</h3>
        <b>${String(customerProfile?.account_type || "customer").toLowerCase() === "reseller" ? "RESELLER" : "RETAILER"}</b>
      </div>
      <div class="rk-info-card">
        <h3>Account Status</h3>
        <b>${customerProfile?.is_blocked ? "Blocked" : "Active"}</b>
      </div>
    </div>
    <div style="margin-top:15px">
      <button class="rk-action" onclick="rkShowAddMoney()">Add Money Details</button>
      <button class="rk-action" onclick="rkLoadOrders()">My Orders</button>
      <button class="rk-action rk-secondary" onclick="rkLoadTransactions()">Transactions</button>
      <button class="rk-action rk-secondary" onclick="rkLogout()">Logout</button>
    </div>
    <div id="rkAccountExtra" style="margin-top:18px"></div>
  `;

  if (customerProfile?.is_blocked) {
    content.insertAdjacentHTML("beforeend", `
      <p style="color:#f87171">Your account is blocked. Please contact support.</p>
    `);
  }
}

function showModal(title, body) {
  const modal = document.createElement("div");
  if (!document.querySelector(".rk-modal")) modal.id = "rkModal";
  modal.className = "rk-modal";

  modal.innerHTML = `
    <div class="rk-modal-box">
      <button class="rk-modal-close" onclick="rkCloseModal()">Close</button>
      <h2>${escapeHTML(title)}</h2>
      <div>${body}</div>
    </div>
  `;

  modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });

  document.body.appendChild(modal);
}

function closeModal() {
  const modals = Array.from(document.querySelectorAll(".rk-modal"));
  const topModal = modals[modals.length - 1];
  if (!topModal) return;

  if (modals.length > 1) {
    topModal.remove();
    return;
  }

  const area = $("rkCustomerArea");
  const holder = $("rkAccountHolder");
  if (area && holder) holder.appendChild(area);
  topModal.remove();
}

window.rkCloseModal = closeModal;

window.rkOpenOrder = function(toolId) {
  const tool = customerTools.find(item => Number(item.id) === Number(toolId));
  if (!tool) return;

  if (customerProfile?.is_blocked) {
    showMessage("Your account is blocked. Please contact support.", true);
    return;
  }

  const required = [];
  if (tool.username_required) required.push(["username", "Username"]);
  if (tool.gmail_required) required.push(["email", "Email Address"]);
  if (tool.otp_enabled) required.push(["otp", "OTP"]);
  if (tool.credit_enabled) required.push(["credits", "Credits"]);

  const quantityEnabled = !!tool.quantity_enabled;
  const quantityField = quantityEnabled
    ? `<label>Quantity</label><input id="rkOrderQuantity" type="number" min="${Number(tool.min_quantity || 1)}" max="${Number(tool.max_quantity || 999999)}" value="${Number(tool.min_quantity || 1)}">`
    : "";

  const fields = required.map(([key, label]) => `
    <label>${escapeHTML(label)}</label>
    <input id="rkField_${key}" ${key === "email" ? 'type="email"' : "type='text'"} placeholder="Enter ${escapeHTML(label)}">
  `).join("");

  showModal("Place Order", `
    <h3>${escapeHTML(tool.name)}</h3>
    <p>${escapeHTML(tool.description || "")}</p>
    <p>Price: <b>${currentUser ? money(toolPrice(tool)) : "Login to view price"}</b></p>
    <p>Wallet: <b>${money(customerWallet?.balance || 0)}</b></p>
    ${fields}
    ${quantityField}
    <p class="rk-muted">Your wallet will be charged when the order is placed.</p>
    <button class="rk-action" id="rkConfirmOrder">Confirm Place Order</button>
    <p id="rkOrderMessage"></p>
  `);

  $("rkConfirmOrder").addEventListener("click", () => {
    if (!currentUser) {
      showModal("Login Required", `
        <p>Please login or register to place this order.</p>
        <button class="rk-action" onclick="window.location.href='server.html#login'">Login / Register</button>
      `);
      return;
    }
    rkSubmitOrder(tool);
  });
};

async function rkSubmitOrder(tool) {
  const button = $("rkConfirmOrder");
  const message = $("rkOrderMessage");

  const details = {};

  for (const [key, required, label] of [
    ["username", tool.username_required, "Username"],
    ["email", tool.gmail_required, "Email"],
    ["otp", tool.otp_enabled, "OTP"],
    ["credits", tool.credit_enabled, "Credits"]
  ]) {
    if (required) {
      const value = $("rkField_" + key)?.value.trim();
      if (!value) {
        message.textContent = label + " is required.";
        return;
      }
      details[key] = value;
    }
  }

  let quantity = 1;

  if (tool.quantity_enabled) {
    quantity = Number($("rkOrderQuantity")?.value || 0);
    if (!Number.isInteger(quantity) ||
        quantity < Number(tool.min_quantity || 1) ||
        (Number(tool.max_quantity || 0) > 0 &&
         quantity > Number(tool.max_quantity))) {
      message.textContent = "Please enter a valid quantity.";
      return;
    }
  }

  button.disabled = true;
  button.textContent = "Processing...";
  message.textContent = "Please wait...";

  try {
    const { data, error } = await supabaseClient.rpc("rk_place_order", {
      p_tool_id: tool.id,
      p_currency: currency,
      p_details: details,
      p_quantity: quantity
    });

    if (error) throw error;

    if (!data?.success) {
      throw new Error(data?.message || "Order could not be placed.");
    }

    closeModal();
    showMessage("Order placed successfully! Order ID: " + data.order_code);

    await loadCustomerData();
    await rkLoadOrders();
  } catch (error) {
    message.textContent = error.message;
    button.disabled = false;
    button.textContent = "Confirm Place Order";
  }
}

window.rkLoadOrders = async function() {
  if (!currentUser) return;

  const extra = $("rkAccountExtra");
  if (!extra) return;

  extra.innerHTML = "<p>Loading orders...</p>";

  const { data, error } = await supabaseClient
    .from("orders")
    .select("id,order_code,tool_name,amount,currency,status,payment_status,refund_status,result,created_at")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    extra.textContent = "Could not load orders: " + error.message;
    return;
  }

  if (!data?.length) {
    extra.innerHTML = "<div class='rk-empty'>No orders yet.</div>";
    return;
  }

  extra.innerHTML = `
    <h3>My Orders</h3>
    ${data.map(order => `
      <div class="rk-order">
        <b>${escapeHTML(order.tool_name)}</b>
        <p>Order: ${escapeHTML(order.order_code || order.id)}</p>
        <p>Amount: ${money(order.amount, order.currency)}</p>
        <p>Status: <span class="rk-status">${escapeHTML(order.status)}</span></p>
        <p>Payment: ${escapeHTML(order.payment_status || "Paid")}</p>
        <p>Refund: ${escapeHTML(order.refund_status || "Not Refunded")}</p>
        ${order.result ? `<p><b>Result / Delivery:</b><br>${escapeHTML(order.result)}</p><button class="rk-action" onclick="rkCopyResult(${JSON.stringify(order.result).replace(/"/g, "&quot;")})">Copy Result</button>` : ""}
        <small>${escapeHTML(new Date(order.created_at).toLocaleString())}</small>
      </div>
    `).join("")}
  `;
};

window.rkCopyResult = async function(value) {
  try {
    await navigator.clipboard.writeText(value);
    showMessage("Result copied.");
  } catch {
    showMessage("Could not copy result. Please select and copy manually.", true);
  }
};

window.rkLoadTransactions = async function() {
  if (!currentUser) return;

  const extra = $("rkAccountExtra");
  extra.innerHTML = "<p>Loading transactions...</p>";

  const { data, error } = await supabaseClient
    .from("rk_wallet_transactions")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    extra.textContent = "Could not load transactions: " + error.message;
    return;
  }

  if (!data?.length) {
    extra.innerHTML = "<div class='rk-empty'>No transactions yet.</div>";
    return;
  }

  extra.innerHTML = `
    <h3>Wallet Transactions</h3>
    ${data.map(tx => `
      <div class="rk-order">
        <b>${escapeHTML(tx.description || tx.transaction_type)}</b>
        <p>${escapeHTML(tx.transaction_type)}: ${money(tx.amount, tx.currency)}</p>
        <small>${escapeHTML(new Date(tx.created_at).toLocaleString())}</small>
      </div>
    `).join("")}
  `;
};

window.rkShowAddMoney = function() {
  const upi = settingValue("upi_id");
  const qr = settingValue("payment_qr_url");
  const email = settingValue("contact_email");
  const whatsapp = settingValue("whatsapp_number");

  showModal("Add Money Details", `
    <p>Pay using the details configured by RK SOFTWARE Admin.</p>
    ${upi ? `<p><b>UPI ID:</b> ${escapeHTML(upi)}</p><button class="rk-action" onclick="rkCopyResult(${JSON.stringify(String(upi)).replace(/"/g, "&quot;")})">Copy UPI ID</button>` : "<p>UPI ID has not been configured yet.</p>"}
    ${qr ? `<p><b>Payment QR:</b></p><img src="${escapeHTML(qr)}" alt="Payment QR" style="max-width:220px;width:100%;background:white;padding:8px;border-radius:8px">` : "<p>Payment QR has not been configured yet.</p>"}
    <p class="rk-muted">After payment, contact support with your payment reference. Wallet balance is not credited automatically by this display.</p>
    ${email ? `<p>Email: <a style="color:#f59e0b" href="mailto:${escapeHTML(email)}">${escapeHTML(email)}</a></p>` : ""}
    ${whatsapp ? `<p>WhatsApp: ${escapeHTML(whatsapp)}</p>` : ""}
  `);
};

window.rkLogout = async function() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage(error.message, true);
    return;
  }

  currentUser = null;
  customerProfile = null;
  customerWallet = null;

  await startApp();
  showMessage("Logged out successfully.");
};

function bindHomepagePopups() {
  if (document.body.dataset.rkPopupsBound === "1") return;
  document.body.dataset.rkPopupsBound = "1";
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href="#imei"],a[href="#rental"],a[href="#files"],a[href="#support"]');
    if (!link) return;
    event.preventDefault();
    $("mainNav")?.classList.remove("open");
    const key = link.getAttribute("href");
    const whatsapp = String(settingValue("whatsapp_number") || "").replace(/\D/g, "");
    const wa = whatsapp ? "https://wa.me/" + whatsapp : "";
    const content = {
      "#imei": ["IMEI Service", "Authorized device-related service options will be listed here. Select an available service from the catalogue or contact our support team for details."],
      "#rental": ["Tool Rental", "Tool rental plans, access duration and pricing will be published here when configured. Contact support to enquire about availability."],
      "#files": ["File Service", "File service requests and delivery information will be listed here. Contact support with your file requirement."],
      "#support": ["Help & Support", "Need help with an order, wallet or service? Contact RK SOFTWARE support directly."]
    }[key];
    const contactAction = wa
      ? '<p><a class="rk-action" href="' + wa + '" target="_blank" rel="noopener">Chat on WhatsApp</a></p>'
      : '<p class="rk-muted">WhatsApp contact will appear here when configured.</p>';
    showModal(content[0], '<p class="rk-popup-copy">' + content[1] + '</p>' + contactAction);
  });
}

async function startApp() {
  injectStyles();
  ensureAccountArea();
  ensureServerCatalogLinks();
  bindHomepagePopups();

  const sessionResult = await supabaseClient.auth.getSession();

  if (sessionResult.error) {
    showMessage(sessionResult.error.message, true);
    return;
  }

  currentUser = sessionResult.data.session?.user || null;

  if (currentUser) {
    const profileResult = await supabaseClient
      .from("rk_customer_profiles")
      .select("currency")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    currency = profileResult.data?.currency ||
      currentUser.user_metadata?.currency || "INR";
  } else {
    currency = $("currency")?.value || "INR";
  }

  if ($("currency")) $("currency").value = currency;

  await loadWebsiteSettings();

  const maintenanceBlocked = await enforceMaintenanceMode();
  if (maintenanceBlocked) return;

  if (currentUser) {
    await loadCustomerData();
  } else {
    renderAccount();
  }

  await loadTools();
}

if ($("currency")) {
  $("currency").addEventListener("change", async event => {
    currency = event.target.value;
    renderTools();

    if (currentUser) {
      await loadCustomerData();
    }
  });
}

if ($("menuToggle")) {
  $("menuToggle").addEventListener("click", () => {
    $("mainNav")?.classList.toggle("open");
  });
}

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
  currentUser = session?.user || null;
  setTimeout(() => startApp(), 0);
});

startApp();
