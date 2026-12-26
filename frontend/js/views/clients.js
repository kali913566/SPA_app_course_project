// Страница клиентов: список, поиск, фильтр, CRUD.

import { api } from "../api.js";
import { CLIENT_STATUSES, CLIENT_STATUS_MAP } from "../constants.js";
import { icon } from "../icons.js";
import { canManage } from "../store.js";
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

export async function clientsView(root) {
  let page = 1;
  let query = "";
  let status = "";
  let cache = [];
  const manage = canManage();
  const columns = manage ? 6 : 5;

  root.innerHTML = `
    <div class="page-toolbar">
      <div class="toolbar-filters">
        <div class="search-box">
          ${icon("search", 18)}
          <input type="search" id="client-search" placeholder="Поиск по названию, контакту или email"
            autocomplete="off" aria-label="Поиск клиентов">
        </div>
        <select class="input input--select" id="client-status" aria-label="Фильтр по статусу">
          ${options(CLIENT_STATUSES, "", "Все статусы")}
        </select>
      </div>
      ${
        manage
          ? `<button type="button" class="btn btn-primary" id="add-client">
               ${icon("plus", 18)}<span>Новый клиент</span>
             </button>`
          : ""
      }
    </div>

    <section class="card">
      <div class="card-head">
        <div>
          <h3>База клиентов</h3>
          <p id="clients-caption">Загрузка…</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Клиент</th>
              <th>Контакт</th>
              <th>Телефон</th>
              <th>Статус</th>
              <th>Добавлен</th>
              ${manage ? '<th class="cell-actions">Действия</th>' : ""}
            </tr>
          </thead>
          <tbody id="clients-body">${tableSkeleton(5, columns)}</tbody>
        </table>
      </div>
      <div id="clients-pagination"></div>
    </section>
  `;

  const tbody = document.getElementById("clients-body");
  const pagination = document.getElementById("clients-pagination");
  const caption = document.getElementById("clients-caption");
  const searchInput = document.getElementById("client-search");
  const statusSelect = document.getElementById("client-status");

  async function load() {
    tbody.innerHTML = tableSkeleton(5, columns);
    const params = new URLSearchParams({ page: String(page), limit: "10" });
    if (query) params.set("q", query);
    if (status) params.set("status", status);

    try {
      const data = await api(`/clients?${params.toString()}`);
      if (!root.isConnected) return;
      cache = data.items;

      if (!cache.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="${columns}">
              ${emptyState(
                "Клиенты не найдены",
                query || status
                  ? "Попробуйте изменить поисковый запрос или сбросить фильтр."
                  : "Добавьте первого клиента, чтобы начать работу.",
                "users",
              )}
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = cache
          .map((client) => {
            const clientStatus = CLIENT_STATUS_MAP[client.status];
            const actions = manage
              ? `<td class="cell-actions">
                   <button type="button" class="icon-btn" data-action="edit" data-id="${client.id}"
                     title="Редактировать">${icon("edit", 17)}</button>
                   <button type="button" class="icon-btn icon-btn--danger" data-action="delete" data-id="${client.id}"
                     title="Удалить">${icon("trash", 17)}</button>
                 </td>`
              : "";
            return `
              <tr>
                <td>
                  <div class="cell-main">
                    ${avatar(client.name, "sm")}
                    <div>
                      <div class="cell-title">${esc(client.name)}</div>
                      <div class="cell-sub">${esc(client.company || "Компания не указана")}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div class="cell-title">${esc(client.contact_person || "—")}</div>
                  <div class="cell-sub">${esc(client.email || "Email не указан")}</div>
                </td>
                <td class="cell-nowrap">${esc(client.phone || "—")}</td>
                <td>${badge(clientStatus?.label || client.status, clientStatus?.tone || "gray")}</td>
                <td class="cell-muted cell-nowrap">${formatDate(client.created_at)}</td>
                ${actions}
              </tr>
            `;
          })
          .join("");
      }

      caption.textContent = `Всего ${data.total} ${plural(data.total, "клиент", "клиента", "клиентов")}`;
      renderPagination(pagination, data, (nextPage) => {
        page = nextPage;
        load();
      });
    } catch (error) {
      if (!root.isConnected) return;
      tbody.innerHTML = `
        <tr>
          <td colspan="${columns}">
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

  statusSelect.addEventListener("change", () => {
    status = statusSelect.value;
    page = 1;
    load();
  });

  document.getElementById("add-client")?.addEventListener("click", () => {
    openClientModal(null, load);
  });

  tbody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const client = cache.find((item) => item.id === Number(button.dataset.id));
    if (!client) return;

    if (button.dataset.action === "edit") {
      openClientModal(client, load);
      return;
    }

    if (button.dataset.action === "delete") {
      const confirmed = await confirmDialog({
        title: "Удалить клиента?",
        message: `Клиент «${client.name}» будет удалён без возможности восстановления.`,
        confirmText: "Удалить клиента",
      });
      if (!confirmed) return;

      try {
        await api(`/clients/${client.id}`, { method: "DELETE" });
        toast("Клиент удалён");
        if (cache.length === 1 && page > 1) page -= 1;
        load();
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });

  await load();
}

function openClientModal(client, onSaved) {
  const editing = Boolean(client);

  openModal({
    title: editing ? "Редактировать клиента" : "Новый клиент",
    subtitle: editing ? client.name : "Заполните карточку клиента",
    submitText: editing ? "Сохранить изменения" : "Создать клиента",
    body: `
      <div class="form-grid form-grid--2">
        <label class="field field--full">
          <span>Название клиента / организации *</span>
          <input name="name" type="text" required minlength="2" maxlength="120"
            value="${esc(client?.name || "")}" placeholder="ООО «Ромашка»">
        </label>
        <label class="field">
          <span>Компания</span>
          <input name="company" type="text" maxlength="120"
            value="${esc(client?.company || "")}" placeholder="Краткое название">
        </label>
        <label class="field">
          <span>Контактное лицо</span>
          <input name="contact_person" type="text" maxlength="120"
            value="${esc(client?.contact_person || "")}" placeholder="Имя и фамилия">
        </label>
        <label class="field">
          <span>Email</span>
          <input name="email" type="email" maxlength="120"
            value="${esc(client?.email || "")}" placeholder="client@company.ru">
        </label>
        <label class="field">
          <span>Телефон</span>
          <input name="phone" type="tel" maxlength="40"
            value="${esc(client?.phone || "")}" placeholder="+7 900 000-00-00">
        </label>
        <label class="field">
          <span>Статус</span>
          <select name="status">
            ${options(CLIENT_STATUSES, client?.status || "active")}
          </select>
        </label>
        <label class="field field--full">
          <span>Заметки</span>
          <textarea name="notes" rows="3" maxlength="2000"
            placeholder="Особенности сотрудничества, договорённости…">${esc(client?.notes || "")}</textarea>
        </label>
      </div>
    `,
    onSubmit: async (form) => {
      const payload = {
        name: formValue(form, "name"),
        company: formValue(form, "company"),
        contact_person: formValue(form, "contact_person"),
        email: formValue(form, "email") || null,
        phone: formValue(form, "phone"),
        status: formValue(form, "status") || "active",
        notes: formValue(form, "notes"),
      };

      if (editing) {
        await api(`/clients/${client.id}`, { method: "PUT", body: payload });
      } else {
        await api("/clients", { method: "POST", body: payload });
      }

      closeModal();
      toast(editing ? "Данные клиента обновлены" : "Клиент добавлен в базу");
      onSaved();
    },
  });
}
