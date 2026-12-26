// Каркас приложения: боковое меню, шапка и контейнер для страниц.

import { ROLE_MAP } from "./constants.js";
import { icon } from "./icons.js";
import { state } from "./store.js";
import { avatar } from "./ui.js";
import { esc, formatDateLong } from "./utils.js";

const NAV_ITEMS = [
  { route: "dashboard", label: "Обзор", icon: "grid" },
  { route: "clients", label: "Клиенты", icon: "users" },
  { route: "projects", label: "Проекты", icon: "folder" },
  { route: "tasks", label: "Задачи", icon: "check-square" },
  { route: "users", label: "Сотрудники", icon: "shield", adminOnly: true },
  { route: "profile", label: "Профиль", icon: "user" },
];

let logoutHandler = null;

export function renderShell({ onLogout }) {
  logoutHandler = onLogout;
  const user = state.user;
  const role = ROLE_MAP[user.role];
  const root = document.getElementById("root");

  const mainNav = NAV_ITEMS.filter((item) => !item.adminOnly || user.role === "admin");
  const primary = mainNav.filter((item) => item.route !== "profile" && item.route !== "users");
  const secondary = mainNav.filter((item) => item.route === "users");
  const account = mainNav.filter((item) => item.route === "profile");

  const navLink = (item) => `
    <a class="nav-link" href="#/${item.route}" data-nav="${item.route}">
      ${icon(item.icon, 19)}
      <span>${item.label}</span>
    </a>
  `;

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <a href="#/dashboard" class="brand" aria-label="TaskFlow — на главную">
          <span class="brand-logo">${icon("check-square", 22)}</span>
          <span class="brand-text">
            <b>TaskFlow</b>
            <small>CRM компании</small>
          </span>
        </a>

        <nav class="sidebar-nav" aria-label="Основная навигация">
          <div class="nav-label">Рабочее пространство</div>
          ${primary.map(navLink).join("")}
          ${secondary.length ? `<div class="nav-label">Администрирование</div>${secondary.map(navLink).join("")}` : ""}
          <div class="nav-label">Аккаунт</div>
          ${account.map(navLink).join("")}
        </nav>

        <div class="sidebar-bottom">
          <a href="#/profile" class="sidebar-user">
            ${avatar(user.full_name, "sm")}
            <span class="sidebar-user-text">
              <b>${esc(user.full_name)}</b>
              <small>${role?.label || "Сотрудник"}</small>
            </span>
          </a>
          <button type="button" class="sidebar-logout" id="logout-btn">
            ${icon("logout", 17)}
            <span>Выйти из системы</span>
          </button>
        </div>
      </aside>

      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>

      <div class="app-main">
        <header class="topbar">
          <button type="button" class="icon-btn topbar-menu" id="menu-btn" aria-label="Открыть меню">
            ${icon("menu", 20)}
          </button>
          <div class="topbar-heading">
            <h1 id="page-title">Обзор</h1>
            <p id="page-subtitle"></p>
          </div>
          <div class="topbar-right">
            <span class="topbar-date" id="topbar-date">${formatDateLong()}</span>
            <a href="#/profile" class="topbar-user">
              ${avatar(user.full_name, "sm")}
              <span class="topbar-user-text">
                <b>${esc(user.full_name)}</b>
                <small>${role?.label || "Сотрудник"}</small>
              </span>
            </a>
          </div>
        </header>

        <main class="view" id="view"></main>
      </div>
    </div>
  `;

  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");

  document.getElementById("menu-btn")?.addEventListener("click", () => {
    sidebar.classList.toggle("is-open");
    backdrop.classList.toggle("is-open");
  });

  backdrop?.addEventListener("click", closeSidebar);

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", closeSidebar);
  });

  document.getElementById("logout-btn")?.addEventListener("click", () => {
    logoutHandler?.();
  });
}

export function setPageMeta(title, subtitle = "") {
  const titleEl = document.getElementById("page-title");
  const subtitleEl = document.getElementById("page-subtitle");
  if (titleEl) titleEl.textContent = title;
  if (subtitleEl) subtitleEl.textContent = subtitle;
  document.title = `${title} — TaskFlow CRM`;
}

export function setActiveNav(route) {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    const isActive = link.dataset.nav === route;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

export function closeSidebar() {
  document.getElementById("sidebar")?.classList.remove("is-open");
  document.getElementById("sidebar-backdrop")?.classList.remove("is-open");
}

export function getViewContainer() {
  return document.getElementById("view");
}
