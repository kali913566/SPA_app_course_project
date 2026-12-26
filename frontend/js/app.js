import { api, setUnauthorizedHandler } from "./api.js";
import { renderShell } from "./layout.js";
import { startRouter } from "./router.js";
import { state } from "./store.js";
import { closeModal, toast } from "./ui.js";
import { renderAuth } from "./views/auth.js";

export async function boot() {
  setUnauthorizedHandler(handleUnauthorized);

  window.addEventListener("app:user-updated", (event) => {
    state.user = event.detail;
    renderShell({ onLogout: handleLogout });
    startRouter();
  });

  try {
    const data = await api("/auth/me");
    state.user = data.user;
    startApp();
  } catch {
    showAuth();
  }
}

function showAuth() {
  state.user = null;
  closeModal();
  if (location.hash) {
    history.replaceState(null, "", location.pathname + location.search);
  }
  document.getElementById("root").innerHTML = "";
  renderAuth({
    onSuccess: (user) => {
      state.user = user;
      startApp();
    },
  });
}

function startApp() {
  renderShell({ onLogout: handleLogout });
  startRouter();
}

async function handleLogout() {
  try {
    await api("/auth/logout", { method: "POST" });
  } catch {
    /* Выход из интерфейса выполняется в любом случае. */
  }
  state.user = null;
  if (location.hash) {
    history.replaceState(null, "", location.pathname + location.search);
  }
  showAuth();
  toast("Вы вышли из системы", "info");
}

function handleUnauthorized() {
  if (!state.user) return;
  state.user = null;
  showAuth();
  toast("Сессия истекла. Войдите в систему заново.", "error");
}
