import { getViewContainer, setActiveNav, setPageMeta } from "./layout.js";
import { state } from "./store.js";
import { errorState, toast } from "./ui.js";
import { clientsView } from "./views/clients.js";
import { dashboardView } from "./views/dashboard.js";
import { profileView } from "./views/profile.js";
import { projectDetailView } from "./views/projectDetail.js";
import { projectsView } from "./views/projects.js";
import { tasksView } from "./views/tasks.js";
import { usersView } from "./views/users.js";

const routes = [
  {
    pattern: /^\/dashboard$/,
    view: dashboardView,
    title: "Обзор",
    subtitle: "Ключевые показатели и события компании",
    nav: "dashboard",
  },
  {
    pattern: /^\/clients$/,
    view: clientsView,
    title: "Клиенты",
    subtitle: "Единая база клиентов и контактных лиц",
    nav: "clients",
  },
  {
    pattern: /^\/projects$/,
    view: projectsView,
    title: "Проекты",
    subtitle: "Сроки, бюджеты и готовность проектов",
    nav: "projects",
  },
  {
    pattern: /^\/projects\/(\d+)$/,
    view: projectDetailView,
    title: "Проект",
    subtitle: "Карточка проекта и список задач",
    nav: "projects",
  },
  {
    pattern: /^\/tasks$/,
    view: tasksView,
    title: "Задачи",
    subtitle: "Все задачи компании с фильтрами и сроками",
    nav: "tasks",
  },
  {
    pattern: /^\/users$/,
    view: usersView,
    title: "Сотрудники",
    subtitle: "Учётные записи, роли и права доступа",
    nav: "users",
    adminOnly: true,
  },
  {
    pattern: /^\/profile$/,
    view: profileView,
    title: "Профиль",
    subtitle: "Личные данные и безопасность аккаунта",
    nav: "profile",
  },
];

let initialized = false;

function currentPath() {
  const hash = location.hash || "";
  const path = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!path) return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

async function handleRoute() {
  if (!state.user) return;

  const path = currentPath();
  if (path === "/") {
    location.replace("#/dashboard");
    return;
  }

  let matched = null;
  let params = [];
  for (const route of routes) {
    const match = path.match(route.pattern);
    if (match) {
      matched = route;
      params = match.slice(1);
      break;
    }
  }

  if (!matched) {
    location.replace("#/dashboard");
    return;
  }

  if (matched.adminOnly && state.user.role !== "admin") {
    location.replace("#/dashboard");
    return;
  }

  setPageMeta(matched.title, matched.subtitle);
  setActiveNav(matched.nav || "");

  const view = getViewContainer();
  if (!view) return;

  const mount = document.createElement("div");
  mount.className = "view-content";
  mount.innerHTML = `
    <div class="page-loading">
      <span class="spinner"></span>
      <span>Загрузка данных…</span>
    </div>
  `;
  view.replaceChildren(mount);
  window.scrollTo(0, 0);

  try {
    await matched.view(mount, params);
  } catch (error) {
    console.error(error);
    if (!mount.isConnected) return;
    mount.innerHTML = errorState(error.message || "Неизвестная ошибка");
    toast(error.message || "Не удалось загрузить страницу", "error");
  }
}

export function startRouter() {
  if (!initialized) {
    window.addEventListener("hashchange", handleRoute);
    initialized = true;
  }

  if (!state.user) return;

  if (!location.hash || location.hash === "#") {
    location.replace("#/dashboard");
    return;
  }

  handleRoute();
}
