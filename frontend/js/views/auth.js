// Экран входа и регистрации.

import { api } from "../api.js";
import { icon } from "../icons.js";
import {
  setButtonLoading,
  toast,
} from "../ui.js";
import { avatar } from "../ui.js";

const DEMO_ACCOUNTS = [
  {
    name: "Дмитрий Волков",
    role: "Администратор",
    email: "admin@taskflow.ru",
    password: "admin123",
  },
  {
    name: "Максим Орлов",
    role: "Менеджер",
    email: "manager@taskflow.ru",
    password: "manager123",
  },
  {
    name: "Екатерина Смирнова",
    role: "Сотрудник",
    email: "employee@taskflow.ru",
    password: "employee123",
  },
];

const FEATURES = [
  { icon: "users", text: "Клиенты и контакты в единой базе" },
  { icon: "folder", text: "Проекты, бюджеты и сроки" },
  { icon: "check-square", text: "Задачи с исполнителями и дедлайнами" },
  { icon: "shield", text: "Роли и разграничение прав доступа" },
];

export function renderAuth({ onSuccess }) {
  const root = document.getElementById("root");
  let mode = "login";

  root.innerHTML = `
    <div class="auth-screen">
      <section class="auth-hero">
        <a class="auth-brand" href="#/">
          <span class="brand-logo">${icon("check-square", 22)}</span>
          <span class="brand-text"><b>TaskFlow</b><small>CRM компании</small></span>
        </a>

        <div class="auth-hero-content">
          <span class="auth-eyebrow">${icon("sparkle", 15)} Внутренняя система</span>
          <h1>Порядок в клиентах,<br>проектах и задачах</h1>
          <p>
            TaskFlow помогает команде вести клиентскую базу, контролировать
            сроки и видеть реальную загрузку сотрудников — без таблиц и
            потерянных писем.
          </p>
          <ul class="auth-features">
            ${FEATURES.map(
              (feature) => `
                <li>
                  <span class="auth-feature-icon">${icon(feature.icon, 17)}</span>
                  <span>${feature.text}</span>
                </li>`,
            ).join("")}
          </ul>
        </div>

        <div class="auth-hero-foot">
          <span>Учебный проект · 2026</span>
          <span class="auth-hero-dot"></span>
          <span>FastAPI + SQLite + SPA</span>
        </div>
      </section>

      <section class="auth-panel">
        <div class="auth-panel-brand">
          <span class="brand-logo">${icon("check-square", 20)}</span>
          <b>TaskFlow</b>
        </div>

        <div class="auth-card">
          <div class="auth-tabs" role="tablist">
            <button type="button" class="auth-tab is-active" data-mode="login" role="tab">
              Вход
            </button>
            <button type="button" class="auth-tab" data-mode="register" role="tab">
              Регистрация
            </button>
          </div>
          <div id="auth-form-root"></div>
        </div>

        <p class="auth-legal">
          Входя в систему, вы соглашаетесь с правилами внутреннего доступа компании.
        </p>
      </section>
    </div>
  `;

  const formRoot = document.getElementById("auth-form-root");

  function switchMode(nextMode) {
    mode = nextMode;
    root.querySelectorAll(".auth-tab").forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    renderForm();
  }

  function renderForm() {
    if (mode === "login") {
      formRoot.innerHTML = `
        <div class="auth-form-head">
          <h2>С возвращением</h2>
          <p>Войдите в аккаунт, чтобы продолжить работу.</p>
        </div>
        <form class="auth-form" id="login-form">
          <label class="field">
            <span>Email</span>
            <span class="input-wrap">
              ${icon("mail", 17)}
              <input name="email" type="email" required autocomplete="username"
                placeholder="you@company.ru">
            </span>
          </label>
          <label class="field">
            <span>Пароль</span>
            <span class="input-wrap">
              ${icon("lock", 17)}
              <input name="password" type="password" required minlength="1"
                autocomplete="current-password" placeholder="Введите пароль">
            </span>
          </label>
          <button type="submit" class="btn btn-primary btn-block btn-lg">
            ${icon("log-in", 18)}<span>Войти</span>
          </button>
        </form>

        <div class="demo-box">
          <div class="demo-box-head">
            <span>Демо-доступ</span>
            <small>нажмите, чтобы заполнить</small>
          </div>
          <div class="demo-list" id="demo-list">
            ${DEMO_ACCOUNTS.map(
              (account) => `
                <button type="button" class="demo-account"
                  data-email="${account.email}" data-password="${account.password}">
                  ${avatar(account.name, "sm")}
                  <span class="demo-account-text">
                    <b>${account.role}</b>
                    <small>${account.email}</small>
                  </span>
                  <span class="demo-account-arrow">${icon("chevron-right", 16)}</span>
                </button>`,
            ).join("")}
          </div>
        </div>
      `;

      const form = document.getElementById("login-form");
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        await submitForm(form, "/auth/login", {
          email: form.elements.email.value.trim(),
          password: form.elements.password.value,
        });
      });

      document.getElementById("demo-list")?.addEventListener("click", (event) => {
        const account = event.target.closest(".demo-account");
        if (!account) return;
        form.elements.email.value = account.dataset.email;
        form.elements.password.value = account.dataset.password;
        toast("Демо-данные подставлены в форму", "info");
        form.elements.password.focus();
      });
    } else {
      formRoot.innerHTML = `
        <div class="auth-form-head">
          <h2>Создать аккаунт</h2>
          <p>Новые сотрудники получают роль «Сотрудник».</p>
        </div>
        <form class="auth-form" id="register-form">
          <label class="field">
            <span>Имя и фамилия</span>
            <span class="input-wrap">
              ${icon("user", 17)}
              <input name="full_name" type="text" required minlength="2" maxlength="80"
                autocomplete="name" placeholder="Иван Петров">
            </span>
          </label>
          <label class="field">
            <span>Email</span>
            <span class="input-wrap">
              ${icon("mail", 17)}
              <input name="email" type="email" required autocomplete="username"
                placeholder="you@company.ru">
            </span>
          </label>
          <label class="field">
            <span>Должность</span>
            <span class="input-wrap">
              ${icon("briefcase", 17)}
              <input name="position" type="text" maxlength="80"
                placeholder="Например, разработчик">
            </span>
          </label>
          <div class="form-grid form-grid--2">
            <label class="field">
              <span>Пароль</span>
              <input name="password" type="password" required minlength="6"
                autocomplete="new-password" placeholder="Минимум 6 символов">
            </label>
            <label class="field">
              <span>Повторите пароль</span>
              <input name="password_confirm" type="password" required minlength="6"
                autocomplete="new-password" placeholder="Ещё раз">
            </label>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">
            ${icon("sparkle", 18)}<span>Зарегистрироваться</span>
          </button>
        </form>
      `;

      const form = document.getElementById("register-form");
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const password = form.elements.password.value;
        if (password !== form.elements.password_confirm.value) {
          toast("Пароли не совпадают", "error");
          form.elements.password_confirm.focus();
          return;
        }
        await submitForm(form, "/auth/register", {
          full_name: form.elements.full_name.value.trim(),
          email: form.elements.email.value.trim(),
          position: form.elements.position.value.trim(),
          password,
        });
      });
    }
  }

  async function submitForm(form, endpoint, payload) {
    const button = form.querySelector('button[type="submit"]');
    setButtonLoading(button, true, "Подождите…");
    try {
      const data = await api(endpoint, { method: "POST", body: payload });
      const firstName = data.user.full_name.split(" ")[0];
      toast(
        `${mode === "login" ? "Добро пожаловать" : "Аккаунт создан"}, ${firstName}!`,
        "success",
      );
      onSuccess(data.user);
    } catch (error) {
      toast(error.message, "error");
    } finally {
      if (button?.isConnected) setButtonLoading(button, false);
    }
  }

  root.querySelectorAll(".auth-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchMode(tab.dataset.mode));
  });

  switchMode("login");
}
