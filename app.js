const App = (() => {
  let currentUser = null;
  let currentPage = "dashboard";
  let editingId = null;
  let isMobile = () => window.innerWidth <= 900;
  function $(id) {
    return document.getElementById(id);
  }
  function html(el, content) {
    el.innerHTML = content;
  }
  function fmt(n) {
    return Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2 });
  }
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function parseTime(t) {
    if (!t) return 0;
    const [time, mer] = t.split(" ");
    let [h, m] = time.split(":").map(Number);
    if (mer === "PM" && h !== 12) h += 12;
    if (mer === "AM" && h === 12) h = 0;
    return h * 60 + m;
  }

  function isOverdue(dueDate, status) {
    if (!dueDate || status === "Completed" || status === "Cancelled")
      return false;
    return dueDate < today();
  }

  // ── AUTH ───────────────────────────────────────────────
  function login() {
    const username = $("loginUsername").value.trim();
    const password = $("loginPassword").value;
    if (!username || !password) {
      Swal.fire({
        icon: "warning",
        title: "Missing Fields",
        text: "Please enter both username and password.",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const user = DB.authenticate(username, password);
    if (!user) {
      Swal.fire({
        icon: "error",
        title: "Login Failed",
        text: "Invalid username or password.",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    currentUser = user.username;
    Swal.fire({
      icon: "success",
      title: `Welcome, ${user.displayName}!`,
      timer: 1400,
      showConfirmButton: false,
    });
    setTimeout(() => {
      $("loginPage").classList.add("hidden");
      $("appShell").classList.remove("hidden");
      $("sidebarUserName").textContent = user.displayName;
      navigate("dashboard");
    }, 1500);
  }

  function logout() {
    Swal.fire({
      icon: "question",
      title: "Sign Out?",
      showCancelButton: true,
      confirmButtonText: "Yes, logout",
      confirmButtonColor: "#226b45",
    }).then((r) => {
      if (r.isConfirmed) {
        currentUser = null;
        $("appShell").classList.add("hidden");
        $("loginPage").classList.remove("hidden");
        $("loginUsername").value = "";
        $("loginPassword").value = "";
      }
    });
  }

  function toggleTheme() {
    const root = document.documentElement;
    const isDark = root.getAttribute("data-theme") === "dark";
    root.setAttribute("data-theme", isDark ? "light" : "dark");
    $("themeIcon").className = isDark ? "fa fa-moon" : "fa fa-sun";
    $("themeLabel").textContent = isDark ? "Dark Mode" : "Light Mode";
  }

  function toggleSidebar() {
    const sb = $("sidebar");
    if (isMobile()) {
      sb.classList.toggle("open");
      $("sidebarOverlay").classList.toggle(
        "active",
        sb.classList.contains("open"),
      );
    } else {
      sb.classList.toggle("collapsed");
    }
  }

  function closeSidebarMobile() {
    $("sidebar").classList.remove("open");
    $("sidebarOverlay").classList.remove("active");
  }

  // ── NAVIGATION ─────────────────────────────────────────
  function navigate(page) {
    currentPage = page;
    document
      .querySelectorAll(".page")
      .forEach((p) => p.classList.remove("active"));
    document
      .querySelectorAll(".nav-item")
      .forEach((n) => n.classList.remove("active"));
    $(`page-${page}`).classList.add("active");
    document.querySelector(`[data-page="${page}"]`)?.classList.add("active");
    const titles = {
      dashboard: "Dashboard",
      guests: "Guest List",
      seating: "Seating Plan",
      expenses: "Expense Tracker",
      tasks: "To-Do Tasks",
      checklist: "Wedding Checklist",
      program: "Program Flow",
      suppliers: "Supplier Details",
    };
    $("topbarTitle").textContent = titles[page] || page;
    if (isMobile()) closeSidebarMobile();
    renderPage(page);
  }

  function renderPage(page) {
    const fns = {
      dashboard: renderDashboard,
      guests: renderGuests,
      seating: renderSeating,
      expenses: renderExpenses,
      tasks: renderTasks,
      checklist: renderChecklist,
      program: renderProgram,
      suppliers: renderSuppliers,
    };
    if (fns[page]) fns[page]();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".nav-item").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(el.dataset.page);
      });
    });
    $("loginPassword")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") login();
    });
    $("globalModal")?.addEventListener("click", (e) => {
      if (e.target.id === "globalModal") closeModal();
    });
    $("importFileInput")?.addEventListener("change", handleImportFile);
    window.addEventListener("resize", () => {
      if (!isMobile()) {
        $("sidebarOverlay")?.classList.remove("active");
      }
    });
  });

  // ── MODAL ──────────────────────────────────────────────
  function openModal(title, bodyHtml, wide = false) {
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = bodyHtml;
    $("globalModal").classList.remove("hidden");
    $("modalBox").classList.toggle("modal-wide", wide);
  }
  function closeModal() {
    $("globalModal").classList.add("hidden");
    editingId = null;
  }

  // ── CIRCULAR PROGRESS ─────────────────────────────────
  function circleProgress(pct, size = 120, stroke = 10, color = "#226b45") {
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
        stroke-dasharray="${circ}" stroke-dashoffset="${offset}" stroke-linecap="round"
        transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dashoffset.6s ease"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="var(--text)" font-size="${size * 0.19}px" font-family="DM Sans" font-weight="600">${Math.round(pct)}%</text>
    </svg>`;
  }

  // ── DASHBOARD ──────────────────────────────────────────
  function renderDashboard() {
    const u = currentUser;
    const gs = DB.getGuestSettings(u);
    const guests = DB.getGuests(u);
    const primSponsors = DB.getPrimarySponsors(u);
    const secSponsors = DB.getSecondarySponsors(u);
    const totalGuestCount = guests.length; // Sponsors (Principal/Secondary) now stored as guests
    const seatingS = DB.getSeatingSettings(u);
    const seating = DB.getSeating(u);
    const presSeating = DB.getPresidentialSeating(u);
    const expS = DB.getExpenseSettings(u);
    const expenses = DB.getExpenses(u);
    const tasks = DB.getTasks(u);
    const checklist = DB.getChecklist(u);
    const program = DB.getProgram(u);
    const suppliers = DB.getSuppliers(u);

    const expectedGuests = gs.expectedGuests || 0;
    const guestPct =
      expectedGuests > 0
        ? Math.min(100, (totalGuestCount / expectedGuests) * 100)
        : 0;
    const totalTables = seatingS.tableCount || 0;
    const presTableCount = DB.getPresidentialSettings(u).tableCount || 0;
    const tablesUsed = Object.keys(seating).filter(
      (t) => seating[t] && seating[t].length > 0,
    ).length;
    const presUsed = Object.keys(presSeating).filter(
      (t) => presSeating[t] && presSeating[t].length > 0,
    ).length;
    const allTables = totalTables + presTableCount;
    const allUsed = tablesUsed + presUsed;
    const seatingPct =
      allTables > 0 ? Math.min(100, (allUsed / allTables) * 100) : 0;
    const totalExp = expenses.reduce((a, e) => a + Number(e.cost || 0), 0);
    const budget = expS.budget || 0;
    const expPct = budget > 0 ? Math.min(100, (totalExp / budget) * 100) : 0;
    const activeTasks = tasks.filter((t) => t.status !== "Cancelled");
    const completedTasks = tasks.filter((t) => t.status === "Completed").length;
    const taskPct =
      activeTasks.length > 0 ? (completedTasks / activeTasks.length) * 100 : 0;
    const checkedItems = checklist.filter((c) => c.checked).length;
    const checklistPct =
      checklist.length > 0 ? (checkedItems / checklist.length) * 100 : 0;

    const cards = [
      {
        page: "guests",
        icon: "fa-users",
        label: "Guests",
        value: `${totalGuestCount} / ${expectedGuests}`,
        pct: guestPct,
        color: "#226b45",
        ring: true,
      },
      {
        page: "seating",
        icon: "fa-chair",
        label: "Seating",
        value: `${allUsed} / ${allTables} tables`,
        pct: seatingPct,
        color: "#2d8c5a",
        ring: true,
      },
      {
        page: "expenses",
        icon: "fa-peso-sign",
        label: "Budget",
        value: `₱${fmt(totalExp)} / ₱${fmt(budget)}`,
        pct: expPct,
        color: "#c47d0a",
        ring: true,
      },
      {
        page: "tasks",
        icon: "fa-list-check",
        label: "Tasks",
        value: `${completedTasks} / ${activeTasks.length} active`,
        pct: taskPct,
        color: "#2b6cb0",
        ring: true,
      },
      {
        page: "checklist",
        icon: "fa-clipboard-check",
        label: "Checklist",
        value: `${checkedItems} / ${checklist.length} items`,
        pct: checklistPct,
        color: "#6b46c1",
        ring: true,
      },
      {
        page: "program",
        icon: "fa-calendar-days",
        label: "Program",
        value: `${program.length} activities`,
        pct: 0,
        color: "#226b45",
        ring: false,
      },
      {
        page: "suppliers",
        icon: "fa-handshake",
        label: "Suppliers",
        value: `${suppliers.length} listed`,
        pct: 0,
        color: "#226b45",
        ring: false,
      },
    ];

    html(
      $("page-dashboard"),
      `
      <div class="dashboard-header">
        <h2 class="page-title">Wedding Overview</h2>
        <p class="page-subtitle">Track every detail of your perfect day</p>
      </div>
      <div class="dashboard-grid">
        ${cards
          .map(
            (c) => `
          <div class="dash-card" onclick="App.navigate('${c.page}')" style="color:${c.color}">
            <div class="dash-card-icon" style="color:${c.color}"><i class="fa ${c.icon}"></i></div>
            <div class="dash-card-info">
              <div class="dash-card-label">${c.label}</div>
              <div class="dash-card-value">${c.value}</div>
            </div>
            ${
              c.ring
                ? `<div class="dash-card-ring">${circleProgress(c.pct, 72, 7, c.color)}</div>`
                : `<div class="dash-card-logo"><i class="fa ${c.icon}" style="font-size:2rem;opacity:0.18;color:${c.color}"></i></div>`
            }
            <div class="dash-card-arrow"><i class="fa fa-arrow-right"></i></div>
          </div>`,
          )
          .join("")}
      </div>
    `,
    );
  }

  // ════════════════════════════════════════════
  // GUESTS
  // ════════════════════════════════════════════
  let guestPage = 1;
  let guestFilter = {
    search: "",
    category: "",
    confirmed: "",
    status: "",
    tableNum: "",
  };
  let _searchDebounce = null;

  function renderGuests() {
    const u = currentUser;
    const gs = DB.getGuestSettings(u);
    if (!gs.initialized) {
      html(
        $("page-guests"),
        `
        <div class="setup-card">
          <i class="fa fa-users setup-icon"></i>
          <h3>Set Expected Guest Count</h3>
          <p>How many guests are you expecting for your wedding?</p>
          <div class="setup-input-row">
            <input type="number" id="expectedGuestInput" min="1" placeholder="e.g.150" class="setup-input" />
            <button class="btn-primary" onclick="App.saveGuestSettings()">Confirm</button>
          </div>
        </div>`,
      );
      return;
    }

    const guests = DB.getGuests(u);
    const primSponsors = DB.getPrimarySponsors(u);
    const secSponsors = DB.getSecondarySponsors(u);
    const totalGuestCount = guests.length;
    const expected = gs.expectedGuests;
    const pct =
      expected > 0 ? Math.min(100, (totalGuestCount / expected) * 100) : 0;

    // Collect all unique table numbers from guest records
    const tableNums = [
      ...new Set(guests.map((g) => g.tableNumber).filter(Boolean)),
    ].sort((a, b) => {
      const an = isNaN(a) ? a : Number(a);
      const bn = isNaN(b) ? b : Number(b);
      return String(an).localeCompare(String(bn), undefined, { numeric: true });
    });

    const confirmedCount = guests.filter((g) => g.confirmed).length;
    const seatedCount = guests.filter((g) => g.status === "Seated").length;
    const unseatedCount = guests.filter(
      (g) => g.status === "Not Seated",
    ).length;
    const unconfirmedCount = guests.filter((g) => !g.confirmed).length;

    // ── UNIFIED FILTER (all guests including Principal/Secondary) ──
    let filtered = [...guests];
    if (guestFilter.search)
      filtered = filtered.filter((g) =>
        g.name.toLowerCase().includes(guestFilter.search.toLowerCase()),
      );
    if (guestFilter.category)
      filtered = filtered.filter((g) => g.category === guestFilter.category);
    if (guestFilter.confirmed !== "")
      filtered = filtered.filter(
        (g) => String(g.confirmed) === guestFilter.confirmed,
      );
    if (guestFilter.status)
      filtered = filtered.filter((g) => g.status === guestFilter.status);
    if (guestFilter.tableNum)
      filtered = filtered.filter(
        (g) => String(g.tableNumber) === guestFilter.tableNum,
      );

    // Newest first
    filtered = filtered.slice().reverse();
    const totalPages = Math.ceil(filtered.length / 10) || 1;
    if (guestPage > totalPages) guestPage = totalPages;
    const paged = filtered.slice((guestPage - 1) * 10, guestPage * 10);

    // ── SPONSOR BLOCKS (read-only, filtered from guest records) ──
    const principalGuests = guests.filter((g) => g.category === "Principal");
    const secondaryGuests = guests.filter((g) => g.category === "Secondary");

    html(
      $("page-guests"),
      `
      <div class="page-header-row">
        <h2 class="page-title">Guest List</h2>
      </div>

      <div class="stats-panel">
        <div class="stats-panel-inner">
          <div class="stats-ring-col">
            ${circleProgress(pct, 110, 10, "#226b45")}
            <div class="ring-label">Guests Entered</div>
          </div>
          <div class="stats-numbers-col">
            <div class="stat-box"><div class="stat-num">${totalGuestCount}</div><div class="stat-label">Total Guests</div></div>
            <div class="stat-box" style="position:relative">
              <div class="stat-num">${expected}</div>
              <div class="stat-label">Expected
                <button onclick="App.editExpectedCount()" title="Adjust" style="background:none;border:none;cursor:pointer;color:var(--accent);font-size:0.75rem;padding:0 0 0 4px"><i class="fa fa-pencil"></i></button>
              </div>
            </div>
            <div class="stat-box"><div class="stat-num">${confirmedCount}</div><div class="stat-label">Confirmed</div></div>
            <div class="stat-box"><div class="stat-num">${seatedCount}</div><div class="stat-label">Seated</div></div>
            <div class="stat-box" style="background:var(--red-soft)"><div class="stat-num" style="color:var(--red)">${unseatedCount}</div><div class="stat-label">Not Seated</div></div>
            <div class="stat-box" style="background:var(--yellow-soft)"><div class="stat-num" style="color:var(--yellow)">${unconfirmedCount}</div><div class="stat-label">Unconfirmed</div></div>
          </div>
        </div>
      </div>

      <div class="guest-actions-bar">
        <button class="btn-outline" onclick="App.sortGuestsAlpha()"><i class="fa fa-arrow-down-a-z"></i> Sort A–Z</button>
        <button class="btn-primary" onclick="App.openGuestModal()"><i class="fa fa-plus"></i> Add Guest</button>
      </div>

      <div class="filter-bar">
        <input type="text" placeholder="Search guest name..." class="search-input" value="${esc(guestFilter.search)}" oninput="App.setGuestFilter('search',this.value)" />
        <select onchange="App.setGuestFilter('category',this.value)">
          <option value="">All Categories</option>
          <option value="Principal"  ${guestFilter.category === "Principal" ? "selected" : ""}>Principal Sponsors</option>
          <option value="Secondary"  ${guestFilter.category === "Secondary" ? "selected" : ""}>Secondary Sponsors</option>
          ${["Family", "Friends", "Sponsor +1", "VIP", "Others"].map((c) => `<option value="${c}" ${guestFilter.category === c ? "selected" : ""}>${c}</option>`).join("")}
        </select>
        <select onchange="App.setGuestFilter('status',this.value)">
          <option value="">All Status</option>
          <option value="Not Seated" ${guestFilter.status === "Not Seated" ? "selected" : ""}>Not Seated</option>
          <option value="Seated"     ${guestFilter.status === "Seated" ? "selected" : ""}>Seated</option>
        </select>
        <select onchange="App.setGuestFilter('tableNum',this.value)">
          <option value="">All Tables</option>
          ${tableNums.map((t) => `<option value="${t}" ${guestFilter.tableNum === String(t) ? "selected" : ""}>Table ${t}</option>`).join("")}
        </select>
        <select onchange="App.setGuestFilter('confirmed',this.value)">
          <option value="">All Confirmations</option>
          <option value="true"  ${guestFilter.confirmed === "true" ? "selected" : ""}>Confirmed</option>
          <option value="false" ${guestFilter.confirmed === "false" ? "selected" : ""}>Not Confirmed</option>
        </select>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Name</th><th>Pax</th><th>Category</th><th>Status</th><th>Table</th><th>Confirmed</th><th>Remarks</th><th>Actions</th></tr></thead>
          <tbody>
            ${
              paged.length
                ? paged
                    .map(
                      (g) => `
              <tr>
                <td><strong>${g.name}</strong></td>
                <td>${g.pax}</td>
                <td><span class="badge ${g.category === "Principal" ? "badge-principal" : g.category === "Secondary" ? "badge-secondary" : "badge-cat"}">${g.category}</span></td>
                <td><span class="badge ${g.status === "Seated" ? "badge-green" : "badge-gray"}">${g.status}</span></td>
                <td>${g.tableNumber || "—"}</td>
                <td>${g.confirmed ? '<i class="fa fa-check-circle text-green"></i>' : '<i class="fa fa-circle text-muted"></i>'}</td>
                <td class="td-clamp">${g.remarks || "—"}</td>
                <td>
                  <button class="btn-icon-sm" onclick="App.editGuest(${g.id})"><i class="fa fa-edit"></i></button>
                  <button class="btn-icon-sm danger" onclick="App.deleteGuest(${g.id})"><i class="fa fa-trash"></i></button>
                </td>
              </tr>`,
                    )
                    .join("")
                : '<tr><td colspan="8" class="empty-row">No guests found.</td></tr>'
            }
          </tbody>
        </table>
      </div>
      <div class="pagination">
        <button ${guestPage <= 1 ? "disabled" : ""} onclick="App.setGuestPage(${guestPage - 1})"><i class="fa fa-chevron-left"></i></button>
        <span>Page ${guestPage} of ${totalPages} (${filtered.length} total)</span>
        <button ${guestPage >= totalPages ? "disabled" : ""} onclick="App.setGuestPage(${guestPage + 1})"><i class="fa fa-chevron-right"></i></button>
      </div>

      <div class="sponsor-section">
        <div class="sponsor-block">
          <div class="sponsor-header">
            <h4>Principal Sponsors <span class="sponsor-count">${principalGuests.length}</span></h4>
          </div>
          <ul class="sponsor-list">
            ${
              principalGuests.length
                ? principalGuests
                    .map(
                      (g) => `
              <li>
                <span class="sponsor-list-name">${g.name}</span>
                <span class="sponsor-list-actions">
                  <button class="btn-icon-sm" onclick="App.editGuest(${g.id})" title="Edit"><i class="fa fa-edit"></i></button>
                  <button class="btn-icon-sm danger" onclick="App.deleteGuest(${g.id})" title="Remove"><i class="fa fa-trash"></i></button>
                </span>
              </li>`,
                    )
                    .join("")
                : '<li class="empty-row">No principal sponsors yet.</li>'
            }
          </ul>
        </div>
        <div class="sponsor-block">
          <div class="sponsor-header">
            <h4>Secondary Sponsors <span class="sponsor-count">${secondaryGuests.length}</span></h4>
          </div>
          <ul class="sponsor-list">
            ${
              secondaryGuests.length
                ? secondaryGuests
                    .map(
                      (g) => `
              <li>
                <span class="sponsor-list-name">${g.name}</span>
                <span class="sponsor-list-actions">
                  <button class="btn-icon-sm" onclick="App.editGuest(${g.id})" title="Edit"><i class="fa fa-edit"></i></button>
                  <button class="btn-icon-sm danger" onclick="App.deleteGuest(${g.id})" title="Remove"><i class="fa fa-trash"></i></button>
                </span>
              </li>`,
                    )
                    .join("")
                : '<li class="empty-row">No secondary sponsors yet.</li>'
            }
          </ul>
        </div>
      </div>
    `,
    );
  }

  function saveGuestSettings() {
    const val = parseInt($("expectedGuestInput").value);
    if (!val || val < 1) {
      Swal.fire({
        icon: "warning",
        title: "Invalid",
        text: "Enter a valid number.",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    DB.setGuestSettings(currentUser, {
      expectedGuests: val,
      initialized: true,
    });
    renderGuests();
  }

  function editExpectedCount() {
    const gs = DB.getGuestSettings(currentUser);
    Swal.fire({
      title: "Adjust Expected Guest Count",
      input: "number",
      inputValue: gs.expectedGuests,
      inputAttributes: { min: 1 },
      showCancelButton: true,
      confirmButtonColor: "#226b45",
      confirmButtonText: "Update",
      preConfirm: (v) => {
        if (!v || v < 1) {
          Swal.showValidationMessage("Enter a valid number");
          return false;
        }
        return parseInt(v);
      },
    }).then((r) => {
      if (r.isConfirmed) {
        DB.setGuestSettings(currentUser, {
          expectedGuests: r.value,
          initialized: true,
        });
        renderGuests();
      }
    });
  }

  function sortGuestsAlpha() {
    const sorted = DB.getGuests(currentUser)
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name));
    DB.setGuests(currentUser, sorted);
    Swal.fire({
      icon: "success",
      title: "Sorted A–Z",
      timer: 1100,
      showConfirmButton: false,
    });
    renderGuests();
  }

  function setGuestFilter(key, val) {
    guestFilter[key] = val;
    guestPage = 1;
    if (key === "search") {
      // Debounce: wait 300ms after user stops typing before re-rendering
      clearTimeout(_searchDebounce);
      _searchDebounce = setTimeout(() => renderGuests(), 300);
    } else {
      renderGuests();
    }
  }
  function setGuestPage(p) {
    guestPage = p;
    renderGuests();
  }

  function openGuestModal(id = null) {
    editingId = id;
    const g = id ? DB.getGuests(currentUser).find((x) => x.id === id) : {};
    openModal(
      id ? "Edit Guest" : "Add Guest",
      `
      <div class="form-grid">
        <div class="form-group full"><label>Guest Name *</label><input id="gName" value="${esc(g.name || "")}" placeholder="Full name" /></div>
        <div class="form-group"><label>No. of Pax</label><input id="gPax" type="number" min="1" value="${g.pax || 1}" /></div>
        <div class="form-group"><label>Category</label>
          <select id="gCategory">${["Principal", "Secondary", "Family", "Friends", "Sponsor +1", "VIP", "Others"].map((c) => `<option ${(g.category || "Family") === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>Seating Status</label>
          <select id="gStatus">
            <option ${(g.status || "Not Seated") === "Not Seated" ? "selected" : ""}>Not Seated</option>
            <option ${g.status === "Seated" ? "selected" : ""}>Seated</option>
          </select>
        </div>
        <div class="form-group"><label>Table Number</label><input id="gTable" type="number" min="0" value="${g.tableNumber || ""}" placeholder="—" /></div>
        <div class="form-group" style="align-items:flex-start;padding-top:0.6rem">
          <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer">
            <input type="checkbox" id="gConfirmed" ${g.confirmed ? "checked" : ""} style="width:auto;margin:0;accent-color:var(--accent)" /> Confirmed
          </label>
        </div>
        <div class="form-group full"><label>Remarks</label><textarea id="gRemarks" rows="2">${esc(g.remarks || "")}</textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn-outline" onclick="App.closeModal()">Cancel</button>
        <button class="btn-primary" onclick="App.saveGuest()">Save Guest</button>
      </div>
    `,
    );
  }

  function saveGuest() {
    const name = $("gName").value.trim();
    if (!name) {
      Swal.fire({
        icon: "warning",
        title: "Name required",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const allGuests = DB.getGuests(currentUser);
    if (
      allGuests.find(
        (g) =>
          g.name.toLowerCase() === name.toLowerCase() && g.id !== editingId,
      )
    ) {
      Swal.fire({
        icon: "error",
        title: "Duplicate Entry",
        text: `"${name}" is already in the guest list.`,
        confirmButtonColor: "#226b45",
      });
      return;
    }
    // No separate sponsor list check needed — Principal/Secondary stored as guests
    const data = {
      name,
      pax: parseInt($("gPax").value) || 1,
      category: $("gCategory").value,
      status: $("gStatus").value,
      tableNumber: parseInt($("gTable").value) || null,
      confirmed: $("gConfirmed").checked,
      remarks: $("gRemarks").value.trim(),
    };
    if (editingId) DB.updateGuest(currentUser, editingId, data);
    else DB.addGuest(currentUser, data);
    closeModal();
    renderGuests();
  }

  function editGuest(id) {
    openGuestModal(id);
  }

  function deleteGuest(id) {
    const u = currentUser;
    const guest = DB.getGuests(u).find((g) => g.id === id);
    if (!guest) return;
    Swal.fire({
      icon: "warning",
      title: "Delete Guest?",
      text: `"${guest.name}" will be permanently removed.`,
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (!r.isConfirmed) return;
      // Remove from regular seating tables
      const seating = DB.getSeating(u);
      Object.keys(seating).forEach((t) => {
        seating[t] = (seating[t] || []).filter((n) => n !== guest.name);
      });
      DB.setSeating(u, seating);
      // Remove from presidential seating tables
      const presSeating = DB.getPresidentialSeating(u);
      Object.keys(presSeating).forEach((t) => {
        presSeating[t] = (presSeating[t] || []).filter((n) => n !== guest.name);
      });
      DB.setPresidentialSeating(u, presSeating);
      DB.deleteGuest(u, id);
      renderGuests();
    });
  }

  function addSponsor(type) {
    Swal.fire({
      title: `Add ${type === "primary" ? "Primary" : "Secondary"} Sponsor`,
      input: "text",
      inputPlaceholder: "Sponsor name",
      showCancelButton: true,
      confirmButtonColor: "#226b45",
      preConfirm: (val) => {
        if (!val || !val.trim()) {
          Swal.showValidationMessage("Name required");
          return false;
        }
        const n = val.trim();
        const all = [
          ...DB.getGuests(currentUser).map((g) => g.name),
          ...DB.getPrimarySponsors(currentUser),
          ...DB.getSecondarySponsors(currentUser),
        ];
        if (all.some((x) => x.toLowerCase() === n.toLowerCase())) {
          Swal.showValidationMessage(`"${n}" already exists`);
          return false;
        }
        return n;
      },
    }).then((r) => {
      if (r.isConfirmed && r.value) {
        if (type === "primary") {
          const l = DB.getPrimarySponsors(currentUser);
          l.push(r.value);
          DB.setPrimarySponsors(currentUser, l);
        } else {
          const l = DB.getSecondarySponsors(currentUser);
          l.push(r.value);
          DB.setSecondarySponsors(currentUser, l);
        }
        renderGuests();
      }
    });
  }

  function deleteSponsor(type, idx) {
    if (type === "primary") {
      const l = DB.getPrimarySponsors(currentUser);
      l.splice(idx, 1);
      DB.setPrimarySponsors(currentUser, l);
    } else {
      const l = DB.getSecondarySponsors(currentUser);
      l.splice(idx, 1);
      DB.setSecondarySponsors(currentUser, l);
    }
    renderGuests();
  }

  function editSponsor(type, idx) {
    const u = currentUser;
    const list =
      type === "primary"
        ? DB.getPrimarySponsors(u)
        : DB.getSecondarySponsors(u);
    const currentName = list[idx];
    const label = type === "primary" ? "Primary" : "Secondary";
    Swal.fire({
      title: `Edit ${label} Sponsor`,
      input: "text",
      inputValue: currentName,
      inputPlaceholder: "Sponsor name",
      showCancelButton: true,
      confirmButtonColor: "#226b45",
      confirmButtonText: "Save",
      preConfirm: (val) => {
        if (!val || !val.trim()) {
          Swal.showValidationMessage("Name is required");
          return false;
        }
        const n = val.trim();
        if (n.toLowerCase() === currentName.toLowerCase()) return n; // same name, no conflict
        const all = [
          ...DB.getGuests(u).map((g) => g.name),
          ...DB.getPrimarySponsors(u),
          ...DB.getSecondarySponsors(u),
        ];
        if (all.some((x) => x.toLowerCase() === n.toLowerCase())) {
          Swal.showValidationMessage(`"${n}" already exists`);
          return false;
        }
        return n;
      },
    }).then((r) => {
      if (r.isConfirmed && r.value) {
        const oldName = list[idx];
        list[idx] = r.value;
        if (type === "primary") DB.setPrimarySponsors(u, list);
        else DB.setSecondarySponsors(u, list);
        // Update name in seating tables if they were seated
        const seating = DB.getSeating(u);
        Object.keys(seating).forEach((t) => {
          seating[t] = (seating[t] || []).map((n) =>
            n === oldName ? r.value : n,
          );
        });
        DB.setSeating(u, seating);
        const presSeating = DB.getPresidentialSeating(u);
        Object.keys(presSeating).forEach((t) => {
          presSeating[t] = (presSeating[t] || []).map((n) =>
            n === oldName ? r.value : n,
          );
        });
        DB.setPresidentialSeating(u, presSeating);
        // Update guest record if one was auto-created
        const g = DB.getGuests(u).find((x) => x.name === oldName);
        if (g) DB.updateGuest(u, g.id, { name: r.value });
        renderGuests();
      }
    });
  }

  // ════════════════════════════════════════════
  // SEATING
  // ════════════════════════════════════════════
  function renderSeating() {
    const u = currentUser;
    const ss = DB.getSeatingSettings(u);
    if (!ss.initialized) {
      html(
        $("page-seating"),
        `
        <div class="setup-card">
          <i class="fa fa-chair setup-icon"></i>
          <h3>Configure Tables</h3>
          <p>Set the number of regular tables and maximum guests per table.</p>
          <div class="form-grid" style="max-width:400px;margin:1.5rem auto 0">
            <div class="form-group"><label>Number of Tables</label><input id="tableCount" type="number" min="1" placeholder="e.g.20" /></div>
            <div class="form-group"><label>Max Guests Per Table</label><input id="maxPerTable" type="number" min="1" value="10" /></div>
          </div>
          <button class="btn-primary" style="margin-top:1rem" onclick="App.saveSeatingSettings()">Confirm Setup</button>
        </div>`,
      );
      return;
    }

    const seating = DB.getSeating(u);
    const presSettings = DB.getPresidentialSettings(u);
    const presSeating = DB.getPresidentialSeating(u);
    const guests = DB.getGuests(u);
    const totalTables = ss.tableCount;
    const maxPer = ss.maxPerTable;
    const presTableCount = presSettings.tableCount || 0;
    const maxPres = presSettings.maxPerTable || 10;

    const seatedCount = guests.filter((g) => g.status === "Seated").length;
    const notSeatedCount = guests.filter(
      (g) => g.status === "Not Seated",
    ).length;
    const tablesUsed = Object.keys(seating).filter(
      (k) => seating[k] && seating[k].length > 0,
    ).length;
    const presUsed = Object.keys(presSeating).filter(
      (k) => presSeating[k] && presSeating[k].length > 0,
    ).length;
    const allTables = totalTables + presTableCount;
    const allUsed = tablesUsed + presUsed;
    const seatingPct =
      allTables > 0 ? Math.round((allUsed / allTables) * 100) : 0;

    const regularCards = Array.from({ length: totalTables }, (_, i) => {
      const tNum = i + 1;
      const tGuests = seating[tNum] || [];
      const full = tGuests.length >= maxPer;
      return `<div class="table-card ${full ? "table-full" : ""}">
        <div class="table-card-header">
          <span class="table-num" onclick="App.openSeatingModal('regular',${tNum})" style="cursor:pointer;flex:1">Table ${tNum}</span>
          <span class="table-count ${full ? "full" : ""}">${tGuests.length}/${maxPer}</span>
          <button class="btn-icon-sm danger table-del-btn" onclick="App.deleteTable('regular',${tNum})" title="Delete"><i class="fa fa-trash"></i></button>
        </div>
        <ul class="table-guest-list" onclick="App.openSeatingModal('regular',${tNum})" style="cursor:pointer;min-height:28px">
          ${tGuests.length ? tGuests.map((g) => `<li><i class="fa fa-circle-dot"></i> ${g}</li>`).join("") : '<li class="empty-small">Click to add guests</li>'}
        </ul>
      </div>`;
    }).join("");

    const presCards = Array.from({ length: presTableCount }, (_, i) => {
      const tNum = i + 1;
      const tGuests = presSeating[tNum] || [];
      const full = tGuests.length >= maxPres;
      return `<div class="table-card table-presidential ${full ? "table-full" : ""}">
        <div class="table-card-header">
          <span class="table-num" onclick="App.openSeatingModal('presidential',${tNum})" style="cursor:pointer;flex:1">Pres. ${tNum}</span>
          <span class="table-count ${full ? "full" : ""}">${tGuests.length}/${maxPres}</span>
          <button class="btn-icon-sm danger table-del-btn" onclick="App.deleteTable('presidential',${tNum})" title="Delete"><i class="fa fa-trash"></i></button>
        </div>
        <ul class="table-guest-list" onclick="App.openSeatingModal('presidential',${tNum})" style="cursor:pointer;min-height:28px">
          ${tGuests.length ? tGuests.map((g) => `<li><i class="fa fa-circle-dot"></i> ${g}</li>`).join("") : '<li class="empty-small">Click to add guests</li>'}
        </ul>
      </div>`;
    }).join("");

    html(
      $("page-seating"),
      `
      <div class="page-header-row">
        <h2 class="page-title">Seating Plan</h2>
        <button class="btn-outline btn-danger-outline" onclick="App.resetSeatingSettings()"><i class="fa fa-rotate-left"></i> Reset Tables</button>
      </div>
      <div class="stats-panel">
        <div class="stats-panel-inner">
          <div class="stats-ring-col">
            ${circleProgress(seatingPct, 110, 10, "#2d8c5a")}
            <div class="ring-label">Tables Filled</div>
          </div>
          <div class="stats-numbers-col">
            <div class="stat-box"><div class="stat-num">${allUsed}/${allTables}</div><div class="stat-label">Tables Used</div></div>
            <div class="stat-box"><div class="stat-num">${seatedCount}</div><div class="stat-label">Seated</div></div>
            <div class="stat-box" style="background:var(--red-soft)"><div class="stat-num" style="color:var(--red)">${notSeatedCount}</div><div class="stat-label">Not Seated</div></div>
            <div class="stat-box"><div class="stat-num">${presTableCount}</div><div class="stat-label">Presidential Tables</div></div>
          </div>
        </div>
      </div>

      <div class="seating-section-title" style="margin-top:0.5rem">
        <i class="fa fa-crown"></i> Presidential Tables
        <span class="section-badge badge badge-pres">${presTableCount}</span>
      </div>
      <div class="table-cards-grid">
        ${presCards}
        <div class="table-add-card" onclick="App.addPresidentialTable()" style="border-color:rgba(139,92,246,0.4)">
          <div class="table-add-inner" style="color:#8b5cf6"><i class="fa fa-plus-circle"></i><span>Add Presidential</span></div>
        </div>
      </div>

      <div class="seating-section-title" style="margin-top:1.8rem">
        <i class="fa fa-chair"></i> Regular Tables
        <span class="section-badge badge badge-cat">${totalTables}</span>
      </div>
      <div class="table-cards-grid">
        ${regularCards}
        <div class="table-add-card" onclick="App.addNewTable('regular')">
          <div class="table-add-inner"><i class="fa fa-plus-circle"></i><span>Add Table</span></div>
        </div>
      </div>
    `,
    );
  }

  function saveSeatingSettings() {
    const tc = parseInt($("tableCount").value);
    const mp = parseInt($("maxPerTable").value);
    if (!tc || tc < 1 || !mp || mp < 1) {
      Swal.fire({
        icon: "warning",
        title: "Invalid",
        text: "Enter valid numbers.",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    DB.setSeatingSettings(currentUser, {
      tableCount: tc,
      maxPerTable: mp,
      initialized: true,
    });
    renderSeating();
  }

  function resetSeatingSettings() {
    Swal.fire({
      icon: "warning",
      title: "Reset Seating Config?",
      text: "This will also clear all seating assignments.",
      showCancelButton: true,
      confirmButtonColor: "#226b45",
    }).then((r) => {
      if (r.isConfirmed) {
        DB.setSeatingSettings(currentUser, {
          tableCount: 0,
          maxPerTable: 10,
          initialized: false,
        });
        DB.setSeating(currentUser, {});
        DB.setPresidentialSettings(currentUser, {
          tableCount: 0,
          maxPerTable: 10,
        });
        DB.setPresidentialSeating(currentUser, {});
        renderSeating();
      }
    });
  }

  function addNewTable(type) {
    if (type === "regular") {
      const ss = DB.getSeatingSettings(currentUser);
      ss.tableCount = (ss.tableCount || 0) + 1;
      DB.setSeatingSettings(currentUser, ss);
    }
    renderSeating();
  }

  function addPresidentialTable() {
    const ps = DB.getPresidentialSettings(currentUser);
    if (!ps.tableCount) {
      // First time — ask max per table
      Swal.fire({
        title: "Add Presidential Table",
        html: `<div class="form-group"><label style="font-size:.85rem;color:var(--text2)">Max Guests per Presidential Table</label><input id="presMax" type="number" min="1" value="10" class="swal2-input" style="margin:.5rem 0" /></div>`,
        showCancelButton: true,
        confirmButtonColor: "#8b5cf6",
        confirmButtonText: "Add Table",
        preConfirm: () => {
          const v = parseInt($("presMax").value);
          if (!v || v < 1) {
            Swal.showValidationMessage("Enter valid number");
            return false;
          }
          return v;
        },
      }).then((r) => {
        if (r.isConfirmed) {
          DB.setPresidentialSettings(currentUser, {
            tableCount: 1,
            maxPerTable: r.value,
          });
          renderSeating();
        }
      });
    } else {
      ps.tableCount = (ps.tableCount || 0) + 1;
      DB.setPresidentialSettings(currentUser, ps);
      renderSeating();
    }
  }

  function deleteTable(type, tableNum) {
    Swal.fire({
      icon: "warning",
      title: `Delete Table?`,
      text: "Guests will be returned to Not Seated.",
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (!r.isConfirmed) return;
      const u = currentUser;
      const isReg = type === "regular";
      const seating = isReg ? DB.getSeating(u) : DB.getPresidentialSeating(u);
      const ss = isReg
        ? DB.getSeatingSettings(u)
        : DB.getPresidentialSettings(u);
      // Unseat guests from deleted table
      (seating[tableNum] || []).forEach((gName) => {
        const g = DB.getGuests(u).find((x) => x.name === gName);
        if (g)
          DB.updateGuest(u, g.id, { status: "Not Seated", tableNumber: null });
      });
      // Re-index remaining tables
      const newSeating = {};
      let idx = 1;
      for (let i = 1; i <= ss.tableCount; i++) {
        if (i === tableNum) continue;
        const glist = seating[i] || [];
        newSeating[idx] = glist;
        glist.forEach((gName) => {
          const g = DB.getGuests(u).find((x) => x.name === gName);
          if (g)
            DB.updateGuest(u, g.id, { tableNumber: isReg ? idx : `P${idx}` });
        });
        idx++;
      }
      ss.tableCount = ss.tableCount - 1;
      if (isReg) {
        DB.setSeating(u, newSeating);
        DB.setSeatingSettings(u, ss);
      } else {
        DB.setPresidentialSeating(u, newSeating);
        DB.setPresidentialSettings(u, ss);
      }
      renderSeating();
    });
  }

  function openSeatingModal(type, tableNum) {
    const u = currentUser;
    const isReg = type === "regular";
    const seating = isReg ? DB.getSeating(u) : DB.getPresidentialSeating(u);
    const ss = isReg ? DB.getSeatingSettings(u) : DB.getPresidentialSettings(u);
    const tGuests = seating[tableNum] || [];
    const label = isReg
      ? `Table ${tableNum}`
      : `Presidential Table ${tableNum}`;
    openModal(
      `${label} — Guests`,
      `
      <p class="modal-meta">Max: <strong>${ss.maxPerTable}</strong> &nbsp;|&nbsp; Current: <strong>${tGuests.length}</strong></p>
      <div class="form-group" style="position:relative">
        <label>Add Guest from List</label>
        <input id="seatingSearch" placeholder="Type guest name..." oninput="App.seatingAutocomplete('${type}',${tableNum})" autocomplete="off" />
        <div id="seatingDropdown" class="autocomplete-dropdown hidden"></div>
      </div>
      <ul id="seatingGuestList" class="seating-guest-ul">
        ${tGuests.map((g) => `<li><span>${g}</span><button class="btn-del-inline" onclick="App.removeFromTable('${type}',${tableNum},'${g.replace(/'/g, "\\'")}')"><i class="fa fa-times"></i></button></li>`).join("")}
      </ul>
      <div class="modal-footer"><button class="btn-outline" onclick="App.closeModal()">Close</button></div>
    `,
    );
  }

  function seatingAutocomplete(type, tableNum) {
    const val = $("seatingSearch").value.toLowerCase();
    const dd = $("seatingDropdown");
    if (!val) {
      dd.classList.add("hidden");
      return;
    }
    const u = currentUser;
    // All guests (including Principal/Secondary sponsors) that are not yet seated
    const results = DB.getGuests(u)
      .filter(
        (g) => g.status !== "Seated" && g.name.toLowerCase().includes(val),
      )
      .slice(0, 10);
    if (!results.length) {
      dd.classList.add("hidden");
      return;
    }
    dd.classList.remove("hidden");
    dd.innerHTML = results
      .map((g) => {
        const safeName = g.name.replace(/'/g, "\\'");
        return `<div class="ac-item" onclick="App.addToTable('${type}',${tableNum},'${safeName}',${g.id},'guest')">${g.name} <span class="ac-meta">${g.category}</span></div>`;
      })
      .join("");
  }
  function addToTable(type, tableNum, guestName, guestId, entryType = "guest") {
    const u = currentUser;
    const isReg = type === "regular";
    const ss = isReg ? DB.getSeatingSettings(u) : DB.getPresidentialSettings(u);
    const seating = isReg ? DB.getSeating(u) : DB.getPresidentialSeating(u);
    const tGuests = seating[tableNum] || [];
    if (tGuests.length >= ss.maxPerTable) {
      Swal.fire({
        icon: "warning",
        title: "Table Full",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    if (!tGuests.includes(guestName)) {
      tGuests.push(guestName);
      seating[tableNum] = tGuests;
      if (isReg) DB.setSeating(u, seating);
      else DB.setPresidentialSeating(u, seating);
      const tableLabel = isReg ? tableNum : `P${tableNum}`;
      if (entryType === "sponsor") {
        const existing = DB.getGuests(u).find((g) => g.name === guestName);
        if (existing) {
          DB.updateGuest(u, existing.id, {
            status: "Seated",
            tableNumber: tableLabel,
          });
        } else {
          DB.addGuest(u, {
            name: guestName,
            pax: 1,
            category: "Sponsor",
            status: "Seated",
            tableNumber: tableLabel,
            confirmed: true,
            remarks: "Added from Sponsors list",
          });
        }
      } else {
        DB.updateGuest(u, guestId, {
          status: "Seated",
          tableNumber: tableLabel,
        });
      }
    }
    const label = isReg
      ? `Table ${tableNum}`
      : `Presidential Table ${tableNum}`;
    Swal.fire({
      icon: "success",
      title: `Added to ${label}`,
      text: `${guestName} has been seated.`,
      timer: 1400,
      showConfirmButton: false,
    }).then(() => openSeatingModal(type, tableNum));
  }
  function removeFromTable(type, tableNum, guestName) {
    const u = currentUser;
    const isReg = type === "regular";
    const seating = isReg ? DB.getSeating(u) : DB.getPresidentialSeating(u);
    seating[tableNum] = (seating[tableNum] || []).filter(
      (g) => g !== guestName,
    );
    if (isReg) DB.setSeating(u, seating);
    else DB.setPresidentialSeating(u, seating);
    const g = DB.getGuests(u).find((x) => x.name === guestName);
    if (g) DB.updateGuest(u, g.id, { status: "Not Seated", tableNumber: null });
    openSeatingModal(type, tableNum);
  }

  let expFilter = { search: "", type: "" };
  function renderExpenses() {
    const u = currentUser;
    const es = DB.getExpenseSettings(u);
    if (!es.initialized) {
      html(
        $("page-expenses"),
        `
        <div class="setup-card">
          <i class="fa fa-peso-sign setup-icon"></i>
          <h3>Set Wedding Budget</h3>
          <p>Enter your estimated total budget for the wedding.</p>
          <div class="setup-input-row">
            <input type="number" id="budgetInput" min="1" placeholder="e.g. 500000" class="setup-input" />
            <button class="btn-primary" onclick="App.saveBudgetSettings()">Set Budget</button>
          </div>
        </div>`,
      );
      return;
    }
    const expenses = DB.getExpenses(u);
    const budget = es.budget;
    const totalExp = expenses.reduce((a, e) => a + Number(e.cost || 0), 0);
    const remaining = budget - totalExp;
    const expPct = budget > 0 ? Math.min(100, (totalExp / budget) * 100) : 0;
    let filtered = [...expenses];
    if (expFilter.search)
      filtered = filtered.filter((e) =>
        e.supplierName.toLowerCase().includes(expFilter.search.toLowerCase()),
      );
    if (expFilter.type)
      filtered = filtered.filter((e) => e.expenseType === expFilter.type);
    const TYPES = [
      "Catering",
      "Styling",
      "Photo-Video",
      "HMUA",
      "Host & Coordinators",
      "Logistics",
      "Souvenirs",
      "Lights & Sounds",
      "Rentals",
      "Clothing",
      "Others",
    ];
    html(
      $("page-expenses"),
      `
      <div class="page-header-row">
        <h2 class="page-title">Expense Tracker</h2>
        <div class="page-header-actions"><button class="btn-primary" onclick="App.openExpenseModal()"><i class="fa fa-plus"></i> Add Expense</button><button class="btn-outline btn-danger-outline" onclick="App.resetExpenses()"><i class="fa fa-rotate-left"></i> Reset</button></div>
      </div>
      <div class="budget-dashboard">
        <div class="budget-summary">
          <div class="budget-item">
            <span class="budget-label">Total Budget</span>
            <div class="budget-edit-row">
              <span class="budget-val">₱${fmt(budget)}</span>
              <button class="btn-edit-budget" onclick="App.editBudget()" title="Edit Budget"><i class="fa fa-pencil"></i></button>
            </div>
          </div>
          <div class="budget-item"><span class="budget-label">Total Spent</span><span class="budget-val spent">₱${fmt(totalExp)}</span></div>
          <div class="budget-item"><span class="budget-label">Remaining</span><span class="budget-val ${remaining < 0 ? "over" : "remain"}">₱${fmt(remaining)}${remaining < 0 ? ' <i class="fa fa-triangle-exclamation" style="font-size:0.8em"></i>' : ""}</span></div>
        </div>
        <div class="budget-bar-wrap">
          <div class="budget-bar-track"><div class="budget-bar-fill" style="width:${Math.min(100, expPct)}%;background:${expPct > 90 ? "#e74c3c" : "#226b45"}"></div></div>
          <div class="budget-bar-labels"><span>0%</span><span>${Math.round(expPct)}% used</span><span>100%</span></div>
        </div>
        <div class="expense-type-breakdown">
          ${TYPES.map((t) => {
            const tT = expenses
              .filter((e) => e.expenseType === t)
              .reduce((a, e) => a + Number(e.cost || 0), 0);
            if (!tT) return "";
            const p = budget > 0 ? Math.min(100, (tT / budget) * 100) : 0;
            return `<div class="type-bar-row"><span class="type-bar-label">${t}</span><div class="type-bar-track"><div class="type-bar-fill"style="width:${p}%"></div></div><span class="type-bar-val">₱${fmt(tT)}</span></div>`;
          }).join("")}
        </div>
      </div>
      <div class="filter-bar">
        <input type="text" placeholder="Search supplier..." class="search-input" value="${esc(expFilter.search)}" oninput="App.setExpFilter('search',this.value)" />
        <select onchange="App.setExpFilter('type',this.value)">
          <option value="">All Types</option>
          ${TYPES.map((t) => `<option value="${t}"${expFilter.type === t ? "selected" : ""}>${t}</option>`).join("")}
        </select>
      </div>
      <div class="table-wrap">
        <table class="data-table expense-table">
          <thead><tr><th>Supplier</th><th>Type</th><th>Total Cost</th><th>Downpayment</th><th>Balance</th><th>Contact</th><th>Actions</th></tr></thead>
          <tbody>
            ${
              filtered.length
                ? filtered
                    .map((e) => {
                      const balance =
                        Number(e.cost || 0) - Number(e.downpayment || 0);
                      const rowClass =
                        e.paymentStatus === "Paid"
                          ? "row-paid"
                          : e.paymentStatus === "Incomplete"
                            ? "row-incomplete"
                            : "row-notpaid";
                      return `<tr class="${rowClass}">
<td><strong>${e.supplierName}</strong></td>
<td><span class="badge badge-cat">${e.expenseType}</span></td>
<td>₱${fmt(e.cost)}</td>
<td>₱${fmt(e.downpayment)}</td>
<td><strong>₱${fmt(balance)}</strong></td>
<td>${e.contactPerson || "—"}<br><small class="text-muted">${e.contactNum || ""}</small></td>
<td>
<button class="btn-icon-sm"onclick="App.editExpense(${e.id})"><i class="fa fa-edit"></i></button>
<button class="btn-icon-sm danger"onclick="App.deleteExpense(${e.id})"><i class="fa fa-trash"></i></button>
</td>
</tr>`;
                    })
                    .join("")
                : '<tr><td colspan="7" class="empty-row">No expenses recorded.</td></tr>'
            }
          </tbody>
        </table>
      </div>
      <div class="expense-legend">
        <span class="legend-item"><span class="legend-dot" style="background:rgba(46,125,50,0.25);border:1.5px solid #2e7d32"></span>Paid</span>
        <span class="legend-item"><span class="legend-dot" style="background:rgba(245,124,0,0.2);border:1.5px solid #f57c00"></span>Incomplete</span>
        <span class="legend-item"><span class="legend-dot" style="background:rgba(198,40,40,0.18);border:1.5px solid #c62828"></span>Not Paid</span>
      </div>
    `,
    );
  }
  function saveBudgetSettings() {
    const val = parseFloat($("budgetInput").value);
    if (!val || val < 1) {
      Swal.fire({
        icon: "warning",
        title: "Invalid budget",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    DB.setExpenseSettings(currentUser, { budget: val, initialized: true });
    renderExpenses();
  }
  function editBudget() {
    const es = DB.getExpenseSettings(currentUser);
    Swal.fire({
      title: "Edit Total Budget",
      input: "number",
      inputValue: es.budget,
      inputAttributes: { min: 1, step: 1000 },
      inputLabel: "Total Budget (₱)",
      showCancelButton: true,
      confirmButtonColor: "#226b45",
      confirmButtonText: "Update",
      preConfirm: (v) => {
        if (!v || v < 1) {
          Swal.showValidationMessage("Enter a valid amount");
          return false;
        }
        return parseFloat(v);
      },
    }).then((r) => {
      if (r.isConfirmed) {
        DB.setExpenseSettings(currentUser, {
          budget: r.value,
          initialized: true,
        });
        renderExpenses();
      }
    });
  }
  function setExpFilter(key, val) {
    expFilter[key] = val;
    renderExpenses();
  }
  function openExpenseModal(id = null) {
    editingId = id;
    const e = id ? DB.getExpenses(currentUser).find((x) => x.id === id) : {};
    const TYPES = [
      "Catering",
      "Styling",
      "Photo-Video",
      "HMUA",
      "Host & Coordinators",
      "Logistics",
      "Souvenirs",
      "Lights & Sounds",
      "Rentals",
      "Clothing",
      "Others",
    ];
    const cost = e.cost !== undefined ? e.cost : "";
    const down = e.downpayment !== undefined ? e.downpayment : "";
    const balance =
      cost !== "" && down !== "" ? Number(cost) - Number(down) : "";
    openModal(
      id ? "Edit Expense" : "Add Expense",
      `
      <div class="form-grid">
        <div class="form-group full"><label>Supplier Name *</label><input id="eSupplier" value="${esc(e.supplierName || "")}" /></div>
        <div class="form-group"><label>Expense Type</label>
          <select id="eType">${TYPES.map((t) => `<option ${(e.expenseType || "Catering") === t ? "selected" : ""}>${t}</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>Total Cost (₱) *</label><input id="eCost" type="number" min="0" value="${cost}" oninput="App.calcBalance()" /></div>
        <div class="form-group"><label>Contact Person</label><input id="eContact" value="${esc(e.contactPerson || "")}" /></div>
        <div class="form-group"><label>Contact Number</label><input id="eContactNum" value="${esc(e.contactNum || "")}" /></div>
        <div class="form-group"><label>Payment Status</label>
          <select id="ePayStatus">${["Paid", "Incomplete", "Not Paid"].map((s) => `<option ${(e.paymentStatus || "Not Paid") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>Downpayment (₱)</label><input id="eDown" type="number" min="0" value="${down}" oninput="App.calcBalance()" /></div>
        <div class="form-group">
          <label>Balance (₱)</label>
          <input id="eBalance" type="text" value="${balance !== "" ? fmt(balance) : ""}" readonly class="input-readonly" placeholder="Auto-computed" />
        </div>
        <div id="balanceError" class="balance-error hidden" style="grid-column:1/-1"><i class="fa fa-triangle-exclamation"></i> Downpayment cannot exceed total cost.</div>
        <div class="form-group full">
          <label>Payment Tracker / Updates</label>
          <div class="payment-tracker-wrap">
            <textarea id="eTracker" rows="4" placeholder="• [Date] Downpayment sent via GCash\n• [Date] Confirmed receipt with contact">${esc(e.paymentTracker || "")}</textarea>
            <div class="payment-tracker-hint">Use bullet points (•) to log payment updates with dates.</div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-outline" onclick="App.closeModal()">Cancel</button>
        <button class="btn-primary" onclick="App.saveExpense()">Save Expense</button>
      </div>
    `,
      true,
    );
  }
  function calcBalance() {
    const cost = parseFloat($("eCost")?.value) || 0;
    const down = parseFloat($("eDown")?.value) || 0;
    const errEl = $("balanceError");
    const balEl = $("eBalance");
    if (!balEl) return;
    if (down > cost) {
      errEl?.classList.remove("hidden");
      balEl.value = "";
      balEl.classList.add("input-error");
    } else {
      errEl?.classList.add("hidden");
      balEl.classList.remove("input-error");
      balEl.value = cost > 0 ? fmt(cost - down) : "";
    }
  }
  function saveExpense() {
    const supplierName = $("eSupplier").value.trim();
    if (!supplierName) {
      Swal.fire({
        icon: "warning",
        title: "Supplier name required",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const cost = parseFloat($("eCost").value) || 0;
    const down = parseFloat($("eDown").value) || 0;
    if (down > cost) {
      Swal.fire({
        icon: "error",
        title: "Invalid Amount",
        text: "Downpayment cannot exceed total cost.",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const data = {
      supplierName,
      expenseType: $("eType").value,
      cost,
      contactPerson: $("eContact").value,
      contactNum: $("eContactNum").value,
      paymentStatus: $("ePayStatus").value,
      downpayment: down,
      paymentTracker: $("eTracker").value,
    };
    if (editingId) DB.updateExpense(currentUser, editingId, data);
    else DB.addExpense(currentUser, data);
    closeModal();
    renderExpenses();
  }
  function editExpense(id) {
    openExpenseModal(id);
  }
  function deleteExpense(id) {
    Swal.fire({
      icon: "warning",
      title: "Delete Expense?",
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (r.isConfirmed) {
        DB.deleteExpense(currentUser, id);
        renderExpenses();
      }
    });
  }

  function renderTasks() {
    const u = currentUser;
    const tasks = DB.getTasks(u);
    const activeTasks = tasks.filter((t) => t.status !== "Cancelled");
    const completedTasks = tasks.filter((t) => t.status === "Completed").length;
    const pct = activeTasks.length
      ? Math.round((completedTasks / activeTasks.length) * 100)
      : 0;
    const byStatus = (s) => tasks.filter((t) => t.status === s).length;
    html(
      $("page-tasks"),
      `
      <div class="page-header-row">
        <h2 class="page-title">To-Do Tasks</h2>
        <div class="page-header-actions"><button class="btn-primary" onclick="App.openTaskModal()"><i class="fa fa-plus"></i> Add Task</button><button class="btn-outline btn-danger-outline" onclick="App.resetTasks()"><i class="fa fa-rotate-left"></i> Reset</button></div>
      </div>
      <div class="stats-panel">
        <div class="stats-panel-inner">
          <div class="stats-ring-col">
            ${circleProgress(pct, 110, 10, "#2b6cb0")}
            <div class="ring-label">Completed<br><span style="font-size:0.7rem;color:var(--text3)">(excl. cancelled)</span></div>
          </div>
          <div class="stats-numbers-col">
            ${["Not Started", "In-Progress", "Completed", "Cancelled"]
              .map(
                (s) => `
<div class="stat-box"><div class="stat-num">${byStatus(s)}</div><div class="stat-label">${s}</div></div>`,
              )
              .join("")}
          </div>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Title</th><th>Due Date</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${
              tasks.length
                ? tasks
                    .map((t) => {
                      const od = isOverdue(t.dueDate, t.status);
                      return `<tr class="${od ? "row-overdue" : ""}">
<td><strong>${t.title}</strong></td>
<td>${
                        t.dueDate
                          ? `<span class="due-date-badge ${od ? "overdue" : ""}"><i class="fa fa-calendar-alt"></i> ${t.dueDate}${od ? ' <i class="fa fa-clock" title="Overdue"></i>' : ""}</span>`
                          : "—"
                      }</td>
<td>
<select class="status-select status-${t.status.replace(/[\s-]+/g, "-").toLowerCase()}"onchange="App.quickUpdateTaskStatus(${t.id},this.value)">
${["Not Started", "In-Progress", "Completed", "Cancelled"].map((s) => `<option ${t.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
</td>
<td>
<button class="btn-icon-sm"onclick="App.editTask(${t.id})"><i class="fa fa-edit"></i></button>
<button class="btn-icon-sm danger"onclick="App.deleteTask(${t.id})"><i class="fa fa-trash"></i></button>
</td>
</tr>`;
                    })
                    .join("")
                : '<tr><td colspan="4" class="empty-row">No tasks yet.</td></tr>'
            }
          </tbody>
        </table>
      </div>
    `,
    );
  }
  function quickUpdateTaskStatus(id, status) {
    DB.updateTask(currentUser, id, { status });
    renderTasks();
  }
  function openTaskModal(id = null) {
    editingId = id;
    const t = id ? DB.getTasks(currentUser).find((x) => x.id === id) : {};
    openModal(
      id ? "Edit Task" : "Add Task",
      `
      <div class="form-grid">
        <div class="form-group full"><label>Title *</label><input id="tTitle" value="${esc(t.title || "")}" /></div>
        <div class="form-group full"><label>Details</label><textarea id="tDetails" rows="3">${esc(t.details || "")}</textarea></div>
        <div class="form-group"><label>Due Date</label><input id="tDue" type="date" value="${t.dueDate || ""}" /></div>
        <div class="form-group"><label>Status</label>
          <select id="tStatus">${["Not Started", "In-Progress", "Completed", "Cancelled"].map((s) => `<option ${(t.status || "Not Started") === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-outline" onclick="App.closeModal()">Cancel</button>
        <button class="btn-primary" onclick="App.saveTask()">Save Task</button>
      </div>
    `,
    );
  }
  function saveTask() {
    const title = $("tTitle").value.trim();
    if (!title) {
      Swal.fire({
        icon: "warning",
        title: "Title required",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const data = {
      title,
      details: $("tDetails").value,
      dueDate: $("tDue").value,
      status: $("tStatus").value,
    };
    if (editingId) DB.updateTask(currentUser, editingId, data);
    else DB.addTask(currentUser, data);
    closeModal();
    renderTasks();
  }
  function editTask(id) {
    openTaskModal(id);
  }
  function deleteTask(id) {
    Swal.fire({
      icon: "warning",
      title: "Delete Task?",
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (r.isConfirmed) {
        DB.deleteTask(currentUser, id);
        renderTasks();
      }
    });
  }

  let checklistFilter = { search: "", done: "" };
  function renderChecklist() {
    const u = currentUser;
    const items = DB.getChecklist(u);
    const checked = items.filter((i) => i.checked).length;
    const pct = items.length ? Math.round((checked / items.length) * 100) : 0;
    let filtered = [...items];
    if (checklistFilter.search)
      filtered = filtered.filter((i) =>
        i.title.toLowerCase().includes(checklistFilter.search.toLowerCase()),
      );
    if (checklistFilter.done === "done")
      filtered = filtered.filter((i) => i.checked);
    else if (checklistFilter.done === "pending")
      filtered = filtered.filter((i) => !i.checked);
    html(
      $("page-checklist"),
      `
      <div class="page-header-row">
        <h2 class="page-title">Wedding Checklist</h2>
        <div class="page-header-actions"><button class="btn-primary" onclick="App.openChecklistModal()"><i class="fa fa-plus"></i> Add Item</button><button class="btn-outline btn-danger-outline" onclick="App.resetChecklist()"><i class="fa fa-rotate-left"></i> Reset</button></div>
      </div>
      <div class="stats-panel" style="margin-bottom:1.1rem">
        <div class="stats-panel-inner">
          <div class="stats-ring-col">
            ${circleProgress(pct, 110, 10, "#6b46c1")}
            <div class="ring-label">Completed</div>
          </div>
          <div class="stats-numbers-col">
            <div class="stat-box"><div class="stat-num">${checked}</div><div class="stat-label">Done</div></div>
            <div class="stat-box" style="background:var(--yellow-soft)"><div class="stat-num" style="color:var(--yellow)">${items.length - checked}</div><div class="stat-label">Remaining</div></div>
            <div class="stat-box"><div class="stat-num">${items.length}</div><div class="stat-label">Total</div></div>
          </div>
        </div>
      </div>
      <div class="filter-bar" style="margin-bottom:0.9rem">
        <input type="text" placeholder="Search checklist..." class="search-input" value="${esc(checklistFilter.search)}" oninput="App.setChecklistFilter('search',this.value)" />
        <select onchange="App.setChecklistFilter('done',this.value)">
          <option value="" ${checklistFilter.done === "" ? "selected" : ""}>All Items</option>
          <option value="done" ${checklistFilter.done === "done" ? "selected" : ""}>Completed</option>
          <option value="pending" ${checklistFilter.done === "pending" ? "selected" : ""}>Not Yet Done</option>
        </select>
      </div>
      <div class="checklist-list">
        ${
          filtered.length
            ? filtered
                .map(
                  (item) => `
<div class="checklist-item ${item.checked ? "checked" : ""}">
<input type="checkbox"${item.checked ? "checked" : ""} onchange="App.toggleChecklistItem(${item.id},this.checked)"/>
<div class="checklist-text">
<span class="checklist-title">${item.title}</span>
${item.details ? `<span class="checklist-details">${item.details}</span>` : ""}</div>
<div class="checklist-actions">
<button class="btn-icon-sm"onclick="App.editChecklistItem(${item.id})"><i class="fa fa-edit"></i></button>
<button class="btn-icon-sm danger"onclick="App.deleteChecklistItem(${item.id})"><i class="fa fa-trash"></i></button>
</div>
</div>`,
                )
                .join("")
            : `<div class="empty-row">${checklistFilter.search || checklistFilter.done ? "No items match your filter." : "No checklist items yet."}</div>`
        }
      </div>
    `,
    );
  }
  function setChecklistFilter(key, val) {
    checklistFilter[key] = val;
    renderChecklist();
  }
  function openChecklistModal(id = null) {
    editingId = id;
    const item = id
      ? DB.getChecklist(currentUser).find((x) => x.id === id)
      : {};
    openModal(
      id ? "Edit Item" : "Add Checklist Item",
      `
      <div class="form-grid">
        <div class="form-group full"><label>Title *</label><input id="clTitle" value="${esc(item.title || "")}" /></div>
        <div class="form-group full"><label>Details</label><textarea id="clDetails" rows="2">${esc(item.details || "")}</textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn-outline" onclick="App.closeModal()">Cancel</button>
        <button class="btn-primary" onclick="App.saveChecklistItem()">Save</button>
      </div>
    `,
    );
  }
  function saveChecklistItem() {
    const title = $("clTitle").value.trim();
    if (!title) {
      Swal.fire({
        icon: "warning",
        title: "Title required",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const dupe = DB.getChecklist(currentUser).find(
      (i) =>
        i.title.toLowerCase() === title.toLowerCase() && i.id !== editingId,
    );
    if (dupe) {
      Swal.fire({
        icon: "error",
        title: "Duplicate Item",
        text: `"${title}" already exists in the checklist.`,
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const data = { title, details: $("clDetails").value };
    if (editingId) DB.updateChecklistItem(currentUser, editingId, data);
    else DB.addChecklistItem(currentUser, data);
    closeModal();
    renderChecklist();
  }
  function toggleChecklistItem(id, checked) {
    DB.updateChecklistItem(currentUser, id, { checked });
    renderChecklist();
  }
  function editChecklistItem(id) {
    openChecklistModal(id);
  }
  function deleteChecklistItem(id) {
    Swal.fire({
      icon: "warning",
      title: "Delete item?",
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (r.isConfirmed) {
        DB.deleteChecklistItem(currentUser, id);
        renderChecklist();
      }
    });
  }

  function renderProgram() {
    const items = DB.getProgram(currentUser)
      .slice()
      .sort((a, b) => parseTime(a.startTime) - parseTime(b.startTime));
    html(
      $("page-program"),
      `
      <div class="page-header-row">
        <h2 class="page-title">Program Flow</h2>
        <div class="page-header-actions"><button class="btn-primary" onclick="App.openProgramModal()"><i class="fa fa-plus"></i> Add Activity</button><button class="btn-outline btn-danger-outline" onclick="App.resetProgram()"><i class="fa fa-rotate-left"></i> Reset</button></div>
      </div>
      <div class="program-timeline">
        ${
          items.length
            ? items
                .map(
                  (item) => `
<div class="timeline-item">
<div class="timeline-time"><span>${item.startTime}</span><span class="time-dash">—</span><span>${item.endTime}</span></div>
<div class="timeline-dot"></div>
<div class="timeline-content">
<div class="timeline-title">${item.title}</div>
${item.details ? `<div class="timeline-details">${item.details}</div>` : ""}</div>
<div class="timeline-actions">
<button class="btn-icon-sm"onclick="App.editProgramItem(${item.id})"><i class="fa fa-edit"></i></button>
<button class="btn-icon-sm danger"onclick="App.deleteProgramItem(${item.id})"><i class="fa fa-trash"></i></button>
</div>
</div>`,
                )
                .join("")
            : '<div class="empty-row">No activities yet.</div>'
        }
      </div>
    `,
    );
  }
  function openProgramModal(id = null) {
    editingId = id;
    const item = id ? DB.getProgram(currentUser).find((x) => x.id === id) : {};
    openModal(
      id ? "Edit Activity" : "Add Activity",
      `
      <div class="form-grid">
        <div class="form-group full"><label>Activity Title *</label><input id="pgTitle" value="${esc(item.title || "")}" /></div>
        <div class="form-group"><label>Start Time</label><input id="pgStart" type="time" value="${item._start || ""}" /></div>
        <div class="form-group"><label>End Time</label><input id="pgEnd" type="time" value="${item._end || ""}" /></div>
        <div class="form-group full"><label>Details</label><textarea id="pgDetails" rows="3">${esc(item.details || "")}</textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn-outline" onclick="App.closeModal()">Cancel</button>
        <button class="btn-primary" onclick="App.saveProgramItem()">Save Activity</button>
      </div>
    `,
    );
  }
  function to12h(t) {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    const mer = h >= 12 ? "PM" : "AM";
    const hr = h % 12 || 12;
    return `${hr}:${String(m).padStart(2, "0")} ${mer}`;
  }
  function saveProgramItem() {
    const title = $("pgTitle").value.trim();
    if (!title) {
      Swal.fire({
        icon: "warning",
        title: "Title required",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const data = {
      title,
      startTime: to12h($("pgStart").value),
      endTime: to12h($("pgEnd").value),
      details: $("pgDetails").value,
      _start: $("pgStart").value,
      _end: $("pgEnd").value,
    };
    if (editingId) DB.updateProgramItem(currentUser, editingId, data);
    else DB.addProgramItem(currentUser, data);
    closeModal();
    renderProgram();
  }
  function editProgramItem(id) {
    openProgramModal(id);
  }
  function deleteProgramItem(id) {
    Swal.fire({
      icon: "warning",
      title: "Delete activity?",
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (r.isConfirmed) {
        DB.deleteProgramItem(currentUser, id);
        renderProgram();
      }
    });
  }

  let supplierFilter = "";
  function renderSuppliers() {
    const u = currentUser;
    const suppliers = DB.getSuppliers(u);
    const CATS = [
      "Catering",
      "Styling",
      "Photo-Video",
      "HMUA",
      "Host & Coordinators",
      "Logistics",
      "Souvenirs",
      "Lights & Sounds",
      "Rentals",
      "Clothing",
      "Others",
    ];
    const filtered = supplierFilter
      ? suppliers.filter((s) => s.categoryType === supplierFilter)
      : suppliers;
    html(
      $("page-suppliers"),
      `
      <div class="page-header-row">
        <h2 class="page-title">Supplier Details</h2>
        <div class="page-header-actions"><button class="btn-primary" onclick="App.openSupplierModal()"><i class="fa fa-plus"></i> Add Supplier</button><button class="btn-outline btn-danger-outline" onclick="App.resetSuppliers()"><i class="fa fa-rotate-left"></i> Reset</button></div>
      </div>
      <div class="filter-bar">
        <select onchange="App.setSupplierFilter(this.value)">
          <option value="">All Categories</option>
          ${CATS.map((c) => `<option value="${c}"${supplierFilter === c ? "selected" : ""}>${c}</option>`).join("")}
        </select>
      </div>
      <div class="supplier-grid">
        ${
          filtered.length
            ? filtered
                .map(
                  (s) => `
<div class="supplier-card">
<div class="supplier-card-header">
<span class="badge badge-cat">${s.categoryType}</span>
<div class="supplier-card-actions">
<button class="btn-icon-sm"onclick="App.editSupplier(${s.id})"><i class="fa fa-edit"></i></button>
<button class="btn-icon-sm danger"onclick="App.deleteSupplier(${s.id})"><i class="fa fa-trash"></i></button>
</div>
</div>
<h4 class="supplier-name">${s.supplierName}</h4>
<div class="supplier-detail"><i class="fa fa-peso-sign"></i>₱${fmt(s.quotedPrice)}</div>
<div class="supplier-detail"><i class="fa fa-user"></i>${s.contactPerson || "—"}</div>
<div class="supplier-detail"><i class="fa fa-phone"></i>${s.contactNum || "—"}</div>
<div class="supplier-detail"><i class="fa fa-location-dot"></i>${s.location || "—"}</div>
${s.links ? `<div class="supplier-detail"><i class="fa fa-link"></i> <a href="${s.links}" target="_blank">View Link</a></div>` : ""} ${s.quoteDetails ? `<div class="supplier-quote">${s.quoteDetails}</div>` : ""}</div>`,
                )
                .join("")
            : '<div class="empty-row" style="padding:2rem">No suppliers listed.</div>'
        }
      </div>
    `,
    );
  }
  function setSupplierFilter(val) {
    supplierFilter = val;
    renderSuppliers();
  }
  function openSupplierModal(id = null) {
    editingId = id;
    const s = id ? DB.getSuppliers(currentUser).find((x) => x.id === id) : {};
    const CATS = [
      "Catering",
      "Styling",
      "Photo-Video",
      "HMUA",
      "Host & Coordinators",
      "Logistics",
      "Souvenirs",
      "Lights & Sounds",
      "Rentals",
      "Clothing",
      "Others",
    ];
    openModal(
      id ? "Edit Supplier" : "Add Supplier",
      `
      <div class="form-grid">
        <div class="form-group full"><label>Supplier Name *</label><input id="sName" value="${esc(s.supplierName || "")}" /></div>
        <div class="form-group"><label>Category Type</label>
          <select id="sCat">${CATS.map((c) => `<option ${(s.categoryType || "Catering") === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>Quoted Price (₱)</label><input id="sPrice" type="number" min="0" value="${s.quotedPrice || ""}" /></div>
        <div class="form-group"><label>Contact Person</label><input id="sCp" value="${esc(s.contactPerson || "")}" /></div>
        <div class="form-group"><label>Contact Number</label><input id="sCn" value="${esc(s.contactNum || "")}" /></div>
        <div class="form-group"><label>Location</label><input id="sLoc" value="${esc(s.location || "")}" /></div>
        <div class="form-group full"><label>Links</label><input id="sLink" value="${esc(s.links || "")}" placeholder="https://..." /></div>
        <div class="form-group full"><label>Quote Details</label><textarea id="sQuote" rows="3">${esc(s.quoteDetails || "")}</textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn-outline" onclick="App.closeModal()">Cancel</button>
        <button class="btn-primary" onclick="App.saveSupplier()">Save Supplier</button>
      </div>
    `,
      true,
    );
  }
  function saveSupplier() {
    const supplierName = $("sName").value.trim();
    if (!supplierName) {
      Swal.fire({
        icon: "warning",
        title: "Supplier name required",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    const data = {
      supplierName,
      categoryType: $("sCat").value,
      quotedPrice: parseFloat($("sPrice").value) || 0,
      contactPerson: $("sCp").value,
      contactNum: $("sCn").value,
      location: $("sLoc").value,
      links: $("sLink").value,
      quoteDetails: $("sQuote").value,
    };
    if (editingId) DB.updateSupplier(currentUser, editingId, data);
    else DB.addSupplier(currentUser, data);
    closeModal();
    renderSuppliers();
  }
  function editSupplier(id) {
    openSupplierModal(id);
  }
  function deleteSupplier(id) {
    Swal.fire({
      icon: "warning",
      title: "Delete Supplier?",
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
    }).then((r) => {
      if (r.isConfirmed) {
        DB.deleteSupplier(currentUser, id);
        renderSuppliers();
      }
    });
  }

  function exportCurrentPage() {
    const u = currentUser;
    const wb = XLSX.utils.book_new();
    const date = new Date().toISOString().slice(0, 10);
    const guests = DB.getGuests(u);
    const primS = DB.getPrimarySponsors(u).map((n) => ({
      Name: n,
      Type: "Primary Sponsor",
    }));
    const secS = DB.getSecondarySponsors(u).map((n) => ({
      Name: n,
      Type: "Secondary Sponsor",
    }));
    const guestRows = guests.map((g) => ({
      Name: g.name,
      Pax: g.pax,
      Category: g.category,
      Status: g.status,
      Table: g.tableNumber || "",
      Confirmed: g.confirmed ? "Yes" : "No",
      Remarks: g.remarks || "",
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(guestRows),
      "Guests",
    );
    if (primS.length || secS.length)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet([...primS, ...secS]),
        "Sponsors",
      );
    const expRows = DB.getExpenses(u).map((e) => ({
      Supplier: e.supplierName,
      Type: e.expenseType,
      Cost: e.cost,
      Downpayment: e.downpayment,
      Balance: Number(e.cost || 0) - Number(e.downpayment || 0),
      Contact: e.contactPerson || "",
      Number: e.contactNum || "",
      Payment: e.paymentStatus,
      Tracker: e.paymentTracker || "",
    }));
    if (expRows.length)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(expRows),
        "Expenses",
      );
    const taskRows = DB.getTasks(u).map((t) => ({
      Title: t.title,
      Details: t.details || "",
      DueDate: t.dueDate || "",
      Status: t.status,
    }));
    if (taskRows.length)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(taskRows),
        "Tasks",
      );
    const clRows = DB.getChecklist(u).map((c) => ({
      Item: c.title,
      Details: c.details || "",
      Done: c.checked ? "Yes" : "No",
    }));
    if (clRows.length)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(clRows),
        "Checklist",
      );
    const progRows = DB.getProgram(u)
      .slice()
      .sort((a, b) => parseTime(a.startTime) - parseTime(b.startTime))
      .map((p) => ({
        Activity: p.title,
        Start: p.startTime,
        End: p.endTime,
        Details: p.details || "",
      }));
    if (progRows.length)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(progRows),
        "Program",
      );
    const supRows = DB.getSuppliers(u).map((s) => ({
      Supplier: s.supplierName,
      Category: s.categoryType,
      QuotedPrice: s.quotedPrice,
      Contact: s.contactPerson || "",
      Number: s.contactNum || "",
      Location: s.location || "",
      Links: s.links || "",
      Details: s.quoteDetails || "",
    }));
    if (supRows.length)
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(supRows),
        "Suppliers",
      );
    if (wb.SheetNames.length === 0) {
      Swal.fire({
        icon: "info",
        title: "No data to export yet.",
        confirmButtonColor: "#226b45",
      });
      return;
    }
    XLSX.writeFile(wb, `EverAfter_${u}_${date}.xlsx`);
    Swal.fire({
      icon: "success",
      title: "Export Complete",
      text: `Exported ${wb.SheetNames.length} sheet(s) to Excel.`,
      timer: 1800,
      showConfirmButton: false,
    });
  }
  function openImportModal() {
    openModal(
      "Import / Export All Data",
      `
      <p style="color:var(--text2);font-size:0.87rem;margin-bottom:1.2rem">
        Export a full JSON backup of all your data, or import a backup to restore everything on any device.
      </p>
      <div style="display:flex;flex-direction:column;gap:0.75rem">
        <button class="btn-export" style="justify-content:center;padding:0.7rem" onclick="App.exportAllData()">
          <i class="fa fa-file-arrow-down"></i> Export All Data (JSON Backup)
        </button>
        <label class="btn-import" style="justify-content:center;padding:0.7rem;cursor:pointer">
          <i class="fa fa-file-arrow-up"></i> Import Data from JSON Backup
          <input type="file" accept=".json" onchange="App.handleImportFile(event)" style="display:none" />
        </label>
      </div>
      <div class="modal-footer"><button class="btn-outline" onclick="App.closeModal()">Close</button></div>
    `,
    );
  }
  function exportAllData() {
    const u = currentUser;
    const backup = {
      version: 4,
      exportDate: new Date().toISOString(),
      user: u,
      guestSettings: DB.getGuestSettings(u),
      guests: DB.getGuests(u),
      primarySponsors: DB.getPrimarySponsors(u),
      secondarySponsors: DB.getSecondarySponsors(u),
      seatingSettings: DB.getSeatingSettings(u),
      seating: DB.getSeating(u),
      presidentialSettings: DB.getPresidentialSettings(u),
      presidentialSeating: DB.getPresidentialSeating(u),
      expenseSettings: DB.getExpenseSettings(u),
      expenses: DB.getExpenses(u),
      tasks: DB.getTasks(u),
      checklist: DB.getChecklist(u),
      program: DB.getProgram(u),
      suppliers: DB.getSuppliers(u),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `EverAfter_Backup_${u}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    Swal.fire({
      icon: "success",
      title: "Backup Downloaded",
      timer: 1500,
      showConfirmButton: false,
    });
  }
  function handleImportFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const d = JSON.parse(evt.target.result);
        if (!d.guests && !d.expenses && !d.tasks)
          throw new Error("Invalid format");
        Swal.fire({
          icon: "warning",
          title: "Restore Backup?",
          text: "This will overwrite your current data. This cannot be undone.",
          showCancelButton: true,
          confirmButtonColor: "#226b45",
          confirmButtonText: "Yes, restore",
        }).then((r) => {
          if (!r.isConfirmed) return;
          const u = currentUser;
          const store = (key, val) =>
            localStorage.setItem(`everafter_${u}_${key}`, JSON.stringify(val));
          if (d.guestSettings) DB.setGuestSettings(u, d.guestSettings);
          if (d.guests) DB.setGuests(u, d.guests);
          if (d.primarySponsors) DB.setPrimarySponsors(u, d.primarySponsors);
          if (d.secondarySponsors)
            DB.setSecondarySponsors(u, d.secondarySponsors);
          if (d.seatingSettings) DB.setSeatingSettings(u, d.seatingSettings);
          if (d.seating) DB.setSeating(u, d.seating);
          if (d.presidentialSettings)
            DB.setPresidentialSettings(u, d.presidentialSettings);
          if (d.presidentialSeating)
            DB.setPresidentialSeating(u, d.presidentialSeating);
          if (d.expenseSettings) DB.setExpenseSettings(u, d.expenseSettings);
          if (d.expenses) DB.setExpenses(u, d.expenses);
          if (d.tasks) store("tasks", d.tasks);
          if (d.checklist) store("checklist", d.checklist);
          if (d.program) store("program", d.program);
          if (d.suppliers) store("suppliers", d.suppliers);
          closeModal();
          Swal.fire({
            icon: "success",
            title: "Data Restored!",
            timer: 1500,
            showConfirmButton: false,
          }).then(() => navigate(currentPage));
        });
      } catch {
        Swal.fire({
          icon: "error",
          title: "Import Failed",
          text: "Invalid or corrupted backup file.",
          confirmButtonColor: "#226b45",
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function confirmReset(label, fn) {
    Swal.fire({
      icon: "warning",
      title: `Reset ${label}?`,
      text: `This will permanently delete all ${label.toLowerCase()} entries on this page. This cannot be undone.`,
      showCancelButton: true,
      confirmButtonColor: "#e74c3c",
      confirmButtonText: "Yes, reset",
    }).then((r) => {
      if (r.isConfirmed) fn();
    });
  }
  function resetSeatingSettings() {
    confirmReset("Seating Plan", () => {
      DB.setSeatingSettings(currentUser, {
        tableCount: 0,
        maxPerTable: 10,
        initialized: false,
      });
      DB.setSeating(currentUser, {});
      DB.setPresidentialSettings(currentUser, {
        tableCount: 0,
        maxPerTable: 10,
      });
      DB.setPresidentialSeating(currentUser, {});
      const guests = DB.getGuests(currentUser);
      guests.forEach((g) => {
        if (g.status === "Seated")
          DB.updateGuest(currentUser, g.id, {
            status: "Not Seated",
            tableNumber: null,
          });
      });
      renderSeating();
    });
  }
  function resetExpenses() {
    confirmReset("Expenses", () => {
      DB.setExpenseSettings(currentUser, { budget: 0, initialized: false });
      DB.setExpenses(currentUser, []);
      renderExpenses();
    });
  }
  function resetTasks() {
    confirmReset("Tasks", () => {
      localStorage.setItem(
        `everafter_${currentUser}_tasks`,
        JSON.stringify([]),
      );
      renderTasks();
    });
  }
  function resetChecklist() {
    confirmReset("Checklist", () => {
      localStorage.setItem(
        `everafter_${currentUser}_checklist`,
        JSON.stringify([]),
      );
      renderChecklist();
    });
  }
  function resetProgram() {
    confirmReset("Program Flow", () => {
      localStorage.setItem(
        `everafter_${currentUser}_program`,
        JSON.stringify([]),
      );
      renderProgram();
    });
  }
  function resetSuppliers() {
    confirmReset("Suppliers", () => {
      localStorage.setItem(
        `everafter_${currentUser}_suppliers`,
        JSON.stringify([]),
      );
      renderSuppliers();
    });
  }

  const GUIDES = {
    dashboard: {
      title: "Dashboard",
      steps: [
        {
          bold: "Overview cards",
          detail:
            "Each card summarises a section — Guests, Seating, Budget, Tasks, Checklist, Program, and Suppliers. Click any card to go directly to that section.",
        },
        {
          bold: "Progress rings",
          detail:
            "Guests, Seating, Budget, Tasks, and Checklist show a circular progress indicator. Program and Suppliers show an icon instead since percentage completion is not applicable.",
        },
        {
          bold: "Export & Import buttons",
          detail:
            "Use the Export button in the topbar to download a full Excel file with all your data on separate sheets. Use Import to restore from a JSON backup.",
        },
      ],
    },
    guests: {
      title: "Guest List",
      steps: [
        {
          bold: "Set expected guest count",
          detail:
            "On first open, enter how many guests you expect. You can adjust this anytime using the pencil icon next to the Expected number on the dashboard.",
        },
        {
          bold: "Add Guest",
          detail:
            "Click + Add Guest to open the form. Fill in Name (required), Pax, Category, Seating Status, Table Number, Confirmation, and Remarks.",
        },
        {
          bold: "Duplicate protection",
          detail:
            "The app blocks adding a guest name that already exists in the guest list or sponsor lists.",
        },
        {
          bold: "Sort A–Z",
          detail:
            "Click Sort A–Z to permanently reorder the guest list alphabetically.",
        },
        {
          bold: "Filter & Search",
          detail:
            "Use the filter bar to narrow results by category, seating status, table number, or confirmation. Type in the search box to find a guest by name.",
        },
        {
          bold: "Delete guest",
          detail:
            "Deleting a guest also removes their name from any table in the Seating Plan automatically.",
        },
        {
          bold: "Principal Sponsors",
          detail:
            "Add Primary and Secondary Sponsors at the bottom. They count toward the total guest count but are tracked separately.",
        },
      ],
    },
    seating: {
      title: "Seating Plan",
      steps: [
        {
          bold: "Configure tables",
          detail:
            "On first open, set the number of regular tables and the maximum guests per table. You can add more tables later with the Add Table card.",
        },
        {
          bold: "Presidential Tables",
          detail:
            "Presidential tables appear at the top. Add the first one to set max guests per presidential table. Guests seated here get table numbers P1, P2, etc.",
        },
        {
          bold: "Assign a guest",
          detail:
            "Click any table card, then type a name in the search box. Matching unseated guests appear in a dropdown. Select a name to seat them.",
        },
        {
          bold: "Confirmation alert",
          detail:
            "After adding a guest to a table, a success notification confirms their seating and the modal refreshes.",
        },
        {
          bold: "Remove a guest",
          detail:
            "Click the ✕ next to a guest's name inside the table modal to unseat them.",
        },
        {
          bold: "Delete a table",
          detail:
            "Hover over any table card to reveal the trash icon. Deleting a table returns all its guests to Not Seated and re-numbers remaining tables.",
        },
        {
          bold: "Reset",
          detail:
            "The Reset button clears all tables and seating assignments, and resets all guests to Not Seated.",
        },
      ],
    },
    expenses: {
      title: "Expense Tracker",
      steps: [
        {
          bold: "Set budget",
          detail:
            "On first open, enter your total wedding budget. You can edit it anytime using the pencil icon next to the budget figure.",
        },
        {
          bold: "Add Expense",
          detail:
            "Click + Add Expense to open the form. Fill in Supplier Name, Type, Total Cost, Contact details, Payment Status, and Downpayment.",
        },
        {
          bold: "Balance auto-calculation",
          detail:
            "The Balance field is computed automatically as Total Cost minus Downpayment. An error shows if downpayment exceeds the cost.",
        },
        {
          bold: "Row color coding",
          detail:
            "Green rows = Paid, Orange = Incomplete, Red = Not Paid. A legend appears below the table.",
        },
        {
          bold: "Payment Tracker",
          detail:
            "Use the Payment Tracker text area in the form to log updates like dates, GCash references, or receipts. Use bullet points for clarity.",
        },
        {
          bold: "Filter",
          detail:
            "Filter the expense table by supplier name or expense type using the search and dropdown above the table.",
        },
      ],
    },
    tasks: {
      title: "To-Do Tasks",
      steps: [
        {
          bold: "Add a task",
          detail:
            "Click + Add Task. Enter a title, optional details, a due date, and an initial status.",
        },
        {
          bold: "Change status inline",
          detail:
            "Use the status dropdown directly in the task row to update status without opening the modal.",
        },
        {
          bold: "Overdue highlight",
          detail:
            "Tasks past their due date (that are not Completed or Cancelled) are highlighted red.",
        },
        {
          bold: "Progress ring",
          detail:
            "The progress ring reflects completed tasks out of active tasks only. Cancelled tasks are excluded from the total.",
        },
        {
          bold: "Reset",
          detail:
            "The Reset button permanently deletes all task entries on this page.",
        },
      ],
    },
    checklist: {
      title: "Wedding Checklist",
      steps: [
        {
          bold: "Add items",
          detail:
            "Click + Add Item to add a checklist entry. Duplicate item names are not allowed.",
        },
        {
          bold: "Check off items",
          detail:
            "Tick the checkbox on the left to mark an item as done. The row turns green when completed.",
        },
        {
          bold: "Filter",
          detail:
            "Use the search box to find items by name. Use the dropdown to filter by Completed or Not Yet Done.",
        },
        {
          bold: "Progress ring",
          detail:
            "Tracks how many items have been checked off out of the total.",
        },
        {
          bold: "Reset",
          detail: "The Reset button permanently deletes all checklist entries.",
        },
      ],
    },
    program: {
      title: "Program Flow",
      steps: [
        {
          bold: "Add activities",
          detail:
            "Click + Add Activity. Enter an activity title, start and end time, and optional details.",
        },
        {
          bold: "Auto-sorted by time",
          detail:
            "Activities are automatically sorted chronologically by start time, so you can add them in any order.",
        },
        {
          bold: "Time format",
          detail:
            "Times are displayed in 12-hour AM/PM format (e.g. 6:00 PM – 6:30 PM).",
        },
        {
          bold: "Reset",
          detail:
            "The Reset button permanently deletes all program activities on this page.",
        },
      ],
    },
    suppliers: {
      title: "Supplier Details",
      steps: [
        {
          bold: "Add a supplier",
          detail:
            "Click + Add Supplier. Enter the Supplier Name, Category, Quoted Price, Contact details, Location, Links, and Quote Details.",
        },
        {
          bold: "Filter by category",
          detail:
            "Use the category dropdown above the supplier grid to view only suppliers of a specific type.",
        },
        {
          bold: "Edit & Delete",
          detail:
            "Each supplier card has Edit and Delete buttons in the top-right corner.",
        },
        {
          bold: "Reset",
          detail:
            "The Reset button permanently deletes all supplier entries on this page.",
        },
      ],
    },
  };
  function openReadMe() {
    const guide = GUIDES[currentPage] || GUIDES["dashboard"];
    const stepsHtml = guide.steps
      .map(
        (s, i) => `
      <div class="readme-step">
        <div class="readme-step-num">${i + 1}</div>
        <div class="readme-step-body">
          <span class="readme-bold">${s.bold}</span> — ${s.detail}
        </div>
      </div>`,
      )
      .join("");
    openModal(
      `📖 ${guide.title} — How to Use`,
      `
      <p class="readme-intro">Quick guide for the <strong>${guide.title}</strong> section. Follow the steps below to get started.</p>
      <div class="readme-steps">${stepsHtml}</div>
      <div class="modal-footer"><button class="btn-primary" onclick="App.closeModal()">Got it</button></div>
    `,
      false,
    );
  }
  return {
    login,
    logout,
    toggleSidebar,
    closeSidebarMobile,
    navigate,
    openModal,
    closeModal,
    renderDashboard,
    saveGuestSettings,
    editExpectedCount,
    openGuestModal,
    saveGuest,
    sortGuestsAlpha,
    editGuest,
    deleteGuest,
    setGuestFilter,
    setGuestPage,
    addSponsor,
    deleteSponsor,
    editSponsor,
    saveSeatingSettings,
    resetSeatingSettings,
    openSeatingModal,
    addNewTable,
    addPresidentialTable,
    deleteTable,
    seatingAutocomplete,
    addToTable,
    removeFromTable,
    saveBudgetSettings,
    editBudget,
    openExpenseModal,
    saveExpense,
    calcBalance,
    editExpense,
    deleteExpense,
    setExpFilter,
    resetExpenses,
    openTaskModal,
    saveTask,
    editTask,
    deleteTask,
    quickUpdateTaskStatus,
    resetTasks,
    openChecklistModal,
    saveChecklistItem,
    toggleChecklistItem,
    editChecklistItem,
    deleteChecklistItem,
    setChecklistFilter,
    resetChecklist,
    openProgramModal,
    saveProgramItem,
    editProgramItem,
    deleteProgramItem,
    resetProgram,
    openSupplierModal,
    saveSupplier,
    editSupplier,
    deleteSupplier,
    setSupplierFilter,
    resetSuppliers,
    exportCurrentPage,
    openImportModal,
    exportAllData,
    handleImportFile,
    openReadMe,
  };
})();
