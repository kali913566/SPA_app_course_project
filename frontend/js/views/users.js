// Администрирование сотрудников: роли, доступы, создание и редактирование.

import { api } from "../api.js";
import { ROLES, ROLE_MAP } from "../constants.js";
import { icon } from "../icons.js";
import { state } from "../store.js";
import {
  avatar,
  badge,
  closeModal,
  confirmDialog,
  emptyState,
  openModal,
  options,
  renderPagination,
  statusBadge,
  tableSkeleton,
  toast,
} from "../ui.js";
import {
  debounce,
  esc,
  formValue,
  formatDate,
  plural,
} from "../utils.js";

export async function usersView(root) {
  let page = 1;
  let query = "";
  let role = "";
  let cache = [];

  root.innerHTML = `
    <div class="page-toolbar page-toolbar--wrap">
      <div class="toolbar-filters">
        <div class="search-box">
          ${icon("search", 18)}
          <input type="search" id="user-search" placeholder="Поиск по имени, email или должности"
            autocomplete="off" aria-label="Поиск сотрудников">
        </div>
        <select class="input input--select" id="user-role" aria-label="Роль">
          ${options(ROLES, "", "Все роли")}
        </select>
      </div>
      <button type="button" class="btn btn-primary" id="add-user">
        ${icon("plus", 18)}<span>Добавить сотрудника</span>
      </button>
    </div>

    <section class="card">
      <div class="card-head">
        <div>
          <h3>Сотрудники компании</h3>
          <p id="users-caption">Загрузка…</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Сотрудник</th>
              <th>Роль</th>
              <th>Должность</th>
              <th>Телефон</th>
              <th>Доступ</th>
              <th>В системе с</th>
              <th class="cell-actions">Действия</th>
            </tr>
          </thead>
          <tbody id="users-body">${tableSkeleton(5, 7)}</tbody>
        </table>
      </div>
      <div id="users-pagination"></div>
    </section>
  `;

  const tbody = document.getElementById("users-body");
  const pagination = document.getElementById("users-pagination");
  const caption = document.getElementById("users-caption");
  const searchInput = document.getElementById("user-search");
  const roleFilter = document.getElementById("user-role");

  async function load() {
    tbody.innerHTML = tableSkeleton(5, 7);
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
      include_inactive: "true",
    });
    if (query) params.set("q", query);
    if (role) params.set("role", role);

    try {
      const data = await api(`/users?${params.toString()}`);
      if (!root.isConnected) return;
      cache = data.items;

      if (!cache.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7">
              ${emptyState(
                "Сотрудники не найдены",
                "Измените поисковый запрос или добавьте нового сотрудника.",
                "shield",
              )}
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = cache
          .map((user) => {
            const isSelf = user.id === state.user.id;
            const toggleTitle = user.is_active
              ? "Отключить доступ"
              : "Включить доступ";
            const toggleIcon = user.is_active ? "lock" : "check-circle";
            return `
              <tr class="${user.is_active ? "" : "row--muted"}">
                <td>
                  <div class="cell-main">
                    ${avatar(user.full_name, "sm")}
                    <div>
                      <div class="cell-title">
                        ${esc(user.full_name)}
                        ${isSelf ? '<span class="self-mark">вы</span>' : ""}
                      </div>
                      <div class="cell-sub">${esc(user.email)}</div>
                    </div>
                  </div>
                </td>
                <td>${statusBadge(ROLE_MAP, user.role)}</td>
                <td>${esc(user.position || "—")}</td>
                <td class="cell-nowrap">${esc(user.phone || "—")}</td>
                <td>${badge(user.is_active ? "Активен" : "Отключён", user.is_active ? "green" : "gray")}</td>
                <td class="cell-muted cell-nowrap">${formatDate(user.created_at)}</td>
                <td class="cell-actions">
                  <button type="button" class="icon-btn" data-action="edit" data-id="${user.id}"
                    title="Редактировать">${icon("edit", 17)}</button>
                  <button type="button" class="icon-btn ${user.is_active ? "icon-btn--danger" : ""}"
                    data-action="toggle" data-id="${user.id}" title="${toggleTitle}"
                    ${isSelf ? "disabled" : ""}>${icon(toggleIcon, 17)}</button>
                </td>
              </tr>
            `;
          })
          .join("");
      }

      caption.textContent = `Всего ${data.total} ${plural(data.total, "сотрудник", "сотрудника", "сотрудников")}`;
      renderPagination(pagination, data, (nextPage) => {
        page = nextPage;
        load();
      });
    } catch (error) {
      if (!root.isConnected) return;
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="inline-error">${icon("alert", 18)} ${esc(error.message)}</div>
          </td>
        </tr>
      `;
      toast(error.message, "error");
    }
  }

  searchInput.addEventListener(
    "input",
    debounce(() => {
      query = searchInput.value.trim();
      page = 1;
      load();
    }),
  );

  roleFilter.addEventListener("change", () => {
    role = roleFilter.value;
    page = 1;
    load();
  });

  document.getElementById("add-user").addEventListener("click", () => {
    openUserModal(null, load);
  });

  tbody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || button.disabled) return;

    const user = cache.find((item) => item.id === Number(button.dataset.id));
    if (!user) return;

    if (button.dataset.action === "edit") {
      openUserModal(user, load);
      return;
    }

    if (button.dataset.action === "toggle") {
      if (user.is_active) {
        const confirmed = await confirmDialog({
          title: "Отключить доступ?",
          message: `Сотрудник «${user.full_name}» больше не сможет войти в систему. Все его активные сессии будут завершены.`,
          confirmText: "Отключить доступ",
        });
        if (!confirmed) return;
      }

      try {
        await api(`/users/${user.id}`, {
          method: "PUT",
          body: {
            full_name: user.full_name,
            email: user.email,
            role: user.role,
            position: user.position,
            phone: user.phone,
            is_active: !user.is_active,
            password: null,
          },
        });
        toast(user.is_active ? "Доступ отключён" : "Доступ включён");
        load();
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });

  await load();
}

function openUserModal(user, onSaved) {
  const editing = Boolean(user);
  const isSelf = editing && user.id === state.user.id;

  openModal({
    title: editing ? "Редактировать сотрудника" : "Новый сотрудник",
    subtitle: editing
      ? user.email
      : "Создайте учётную запись и выдайте права доступа",
    submitText: editing ? "Сохранить изменения" : "Создать сотрудника",
    body: `
      <div class="form-grid form-grid--2">
        <label class="field field--full">
          <span>Имя и фамилия *</span>
          <input name="full_name" type="text" required minlength="2" maxlength="80"
            value="${esc(user?.full_name || "")}" placeholder="Иван Петров">
        </label>
        <label class="field">
          <span>Email *</span>
          <input name="email" type="email" required maxlength="120"
            value="${esc(user?.email || "")}" placeholder="employee@company.ru">
        </label>
        <label class="field">
          <span>Роль *</span>
          <select name="role" ${isSelf ? "disabled" : ""}>
            ${options(ROLES, user?.role || "employee")}
          </select>
        </label>
        <label class="field">
          <span>Должность</span>
          <input name="position" type="text" maxlength="80"
            value="${esc(user?.position || "")}" placeholder="Например, разработчик">
        </label>
        <label class="field">
          <span>Телефон</span>
          <input name="phone" type="tel" maxlength="30"
            value="${esc(user?.phone || "")}" placeholder="+7 900 000-00-00">
        </label>
        <label class="field field--full">
          <span>${editing ? "Новый пароль (необязательно)" : "Пароль *"}</span>
          <input name="password" type="password" ${editing ? 'minlength="6"' : 'required minlength="6" maxlength="128"'}
            autocomplete="new-password"
            placeholder="${editing ? "Оставьте пустым, чтобы не менять" : "Минимум 6 символов"}">
        </label>
        ${
          editing
            ? `<label class="checkbox-field field--full">
                 <input type="checkbox" name="is_active" ${user.is_active ? "checked" : ""} ${isSelf ? "disabled" : ""}>
                 <span>Учётная запись активна${isSelf ? " (нельзя отключить себя)" : ""}</span>
               </label>`
            : ""
        }
        ${
          isSelf
            ? '<p class="form-hint field--full">Роль администратора нельзя снять с собственной учётной записи.</p>'
            : ""
        }
      </div>
    `,
    onSubmit: async (form) => {
      const common = {
        full_name: formValue(form, "full_name"),
        email: formValue(form, "email"),
        role: formValue(form, "role"),
        position: formValue(form, "position"),
        phone: formValue(form, "phone"),
      };

      let savedUser;
      if (editing) {
        savedUser = await api(`/users/${user.id}`, {
          method: "PUT",
          body: {
            ...common,
            is_active: form.elements.is_active.checked,
            password: formValue(form, "password") || null,
          },
        });
      } else {
        savedUser = await api("/users", {
          method: "POST",
          body: {
            ...common,
            password: formValue(form, "password"),
          },
        });
      }

      closeModal();
      toast(editing ? "Данные сотрудника обновлены" : "Сотрудник добавлен");

      if (editing && user.id === state.user.id) {
        window.dispatchEvent(
          new CustomEvent("app:user-updated", { detail: savedUser }),
        );
      } else {
        onSaved();
      }
    },
  });
}
