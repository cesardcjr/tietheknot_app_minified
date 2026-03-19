const DB = (() => {
  const PREFIX = "everafter_";
  function key(user, scope) {
    return `${PREFIX}${user}_${scope}`;
  }
  function get(user, scope) {
    try {
      return JSON.parse(localStorage.getItem(key(user, scope)));
    } catch {
      return null;
    }
  }
  function set(user, scope, data) {
    localStorage.setItem(key(user, scope), JSON.stringify(data));
  }
  const USERS_KEY = `${PREFIX}users`;
  function getUsers() {
    const u = localStorage.getItem(USERS_KEY);
    if (u) return JSON.parse(u);
    const defaults = [
      { username: "admin", password: "admin123", displayName: "Admin User" },
      {
        username: "couple",
        password: "wedding2025",
        displayName: "The Happy Couple",
      },
    ];
    localStorage.setItem(USERS_KEY, JSON.stringify(defaults));
    return defaults;
  }
  function authenticate(username, password) {
    const users = getUsers();
    return (
      users.find((u) => u.username === username && u.password === password) ||
      null
    );
  }
  function getGuestSettings(user) {
    return (
      get(user, "guest_settings") || { expectedGuests: 0, initialized: false }
    );
  }
  function setGuestSettings(user, data) {
    set(user, "guest_settings", data);
  }
  function getGuests(user) {
    return get(user, "guests") || [];
  }
  function setGuests(user, data) {
    set(user, "guests", data);
  }
  function addGuest(user, guest) {
    const list = getGuests(user);
    guest.id = Date.now();
    list.push(guest);
    setGuests(user, list);
    return guest;
  }
  function updateGuest(user, id, updates) {
    const list = getGuests(user).map((g) =>
      g.id === id ? { ...g, ...updates } : g,
    );
    setGuests(user, list);
  }
  function deleteGuest(user, id) {
    setGuests(
      user,
      getGuests(user).filter((g) => g.id !== id),
    );
  }
  function getPrimarySponsors(user) {
    return get(user, "primary_sponsors") || [];
  }
  function setPrimarySponsors(user, data) {
    set(user, "primary_sponsors", data);
  }
  function getSecondarySponsors(user) {
    return get(user, "secondary_sponsors") || [];
  }
  function setSecondarySponsors(user, data) {
    set(user, "secondary_sponsors", data);
  }
  function getSeatingSettings(user) {
    return (
      get(user, "seating_settings") || {
        tableCount: 0,
        maxPerTable: 10,
        initialized: false,
      }
    );
  }
  function setSeatingSettings(user, data) {
    set(user, "seating_settings", data);
  }
  function getSeating(user) {
    return get(user, "seating") || {};
  }
  function setSeating(user, data) {
    set(user, "seating", data);
  }
  function getExpenseSettings(user) {
    return get(user, "expense_settings") || { budget: 0, initialized: false };
  }
  function setExpenseSettings(user, data) {
    set(user, "expense_settings", data);
  }
  function getExpenses(user) {
    return get(user, "expenses") || [];
  }
  function setExpenses(user, data) {
    set(user, "expenses", data);
  }
  function addExpense(user, expense) {
    const list = getExpenses(user);
    expense.id = Date.now();
    list.push(expense);
    setExpenses(user, list);
    return expense;
  }
  function updateExpense(user, id, updates) {
    setExpenses(
      user,
      getExpenses(user).map((e) => (e.id === id ? { ...e, ...updates } : e)),
    );
  }
  function deleteExpense(user, id) {
    setExpenses(
      user,
      getExpenses(user).filter((e) => e.id !== id),
    );
  }
  function getTasks(user) {
    return get(user, "tasks") || [];
  }
  function setTasks(user, data) {
    set(user, "tasks", data);
  }
  function addTask(user, task) {
    const list = getTasks(user);
    task.id = Date.now();
    list.push(task);
    setTasks(user, list);
    return task;
  }
  function updateTask(user, id, updates) {
    setTasks(
      user,
      getTasks(user).map((t) => (t.id === id ? { ...t, ...updates } : t)),
    );
  }
  function deleteTask(user, id) {
    setTasks(
      user,
      getTasks(user).filter((t) => t.id !== id),
    );
  }
  function getChecklist(user) {
    return get(user, "checklist") || [];
  }
  function setChecklist(user, data) {
    set(user, "checklist", data);
  }
  function addChecklistItem(user, item) {
    const list = getChecklist(user);
    item.id = Date.now();
    item.checked = false;
    list.push(item);
    setChecklist(user, list);
    return item;
  }
  function updateChecklistItem(user, id, updates) {
    setChecklist(
      user,
      getChecklist(user).map((c) => (c.id === id ? { ...c, ...updates } : c)),
    );
  }
  function deleteChecklistItem(user, id) {
    setChecklist(
      user,
      getChecklist(user).filter((c) => c.id !== id),
    );
  }
  function getProgram(user) {
    return get(user, "program") || [];
  }
  function setProgram(user, data) {
    set(user, "program", data);
  }
  function addProgramItem(user, item) {
    const list = getProgram(user);
    item.id = Date.now();
    list.push(item);
    setProgram(user, list);
    return item;
  }
  function updateProgramItem(user, id, updates) {
    setProgram(
      user,
      getProgram(user).map((p) => (p.id === id ? { ...p, ...updates } : p)),
    );
  }
  function deleteProgramItem(user, id) {
    setProgram(
      user,
      getProgram(user).filter((p) => p.id !== id),
    );
  }
  function getPresidentialSettings(user) {
    return get(user, "pres_settings") || { tableCount: 0, maxPerTable: 10 };
  }
  function setPresidentialSettings(user, data) {
    set(user, "pres_settings", data);
  }
  function getPresidentialSeating(user) {
    return get(user, "pres_seating") || {};
  }
  function setPresidentialSeating(user, data) {
    set(user, "pres_seating", data);
  }
  function getSuppliers(user) {
    return get(user, "suppliers") || [];
  }
  function setSuppliers(user, data) {
    set(user, "suppliers", data);
  }
  function addSupplier(user, supplier) {
    const list = getSuppliers(user);
    supplier.id = Date.now();
    list.push(supplier);
    setSuppliers(user, list);
    return supplier;
  }
  function updateSupplier(user, id, updates) {
    setSuppliers(
      user,
      getSuppliers(user).map((s) => (s.id === id ? { ...s, ...updates } : s)),
    );
  }
  function deleteSupplier(user, id) {
    setSuppliers(
      user,
      getSuppliers(user).filter((s) => s.id !== id),
    );
  }
  function setExpenses(user, data) {
    set(user, "expenses", data);
  }
  return {
    authenticate,
    getGuestSettings,
    setGuestSettings,
    getGuests,
    setGuests,
    addGuest,
    updateGuest,
    deleteGuest,
    getPrimarySponsors,
    setPrimarySponsors,
    getSecondarySponsors,
    setSecondarySponsors,
    getSeatingSettings,
    setSeatingSettings,
    getSeating,
    setSeating,
    getPresidentialSettings,
    setPresidentialSettings,
    getPresidentialSeating,
    setPresidentialSeating,
    getExpenseSettings,
    setExpenseSettings,
    getExpenses,
    setExpenses,
    addExpense,
    updateExpense,
    deleteExpense,
    getTasks,
    addTask,
    updateTask,
    deleteTask,
    getChecklist,
    addChecklistItem,
    updateChecklistItem,
    deleteChecklistItem,
    getProgram,
    addProgramItem,
    updateProgramItem,
    deleteProgramItem,
    getSuppliers,
    addSupplier,
    updateSupplier,
    deleteSupplier,
  };
})();
