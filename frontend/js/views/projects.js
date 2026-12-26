// Страница проектов: список, фильтры, CRUD и форма проекта.

import { api } from "../api.js";
import {
  PRIORITIES,
  PRIORITY_MAP,
  PROJECT_STATUSES,
  PROJECT_STATUS_MAP,
} from "../constants.js";
import { icon } from "../icons.js";
import { canManage, state } from "../store.js";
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
  deadlineInfo,
  debounce,
  esc,
  formValue,
  formatDate,
  formatMoney,
  plural,
  todayISO,
} from "../utils.js";

async function getLookups() {
  // Справочники запрашиваются перед каждым открытием формы,
  // чтобы в списке были актуальные клиенты и сотрудники.
  const [clientsData, usersData] = await Promise.all([
    api("/clients?limit=100"),
    api("/users?limit=100"),
  ]);
  return {
    clients: clientsData.items,
    users: usersData.items.filter((user) => user.is_active),
  };
}

function deadlineCell(project) {
  if (!project.deadline) return '<span class="cell-muted">Без срока</span>';
  const info = deadlineInfo(project.deadline);
  const finished = ["done", "cancelled"].includes(project.status);
  return `
    <div class="cell-nowrap">${formatDate(project.deadline)}</div>
    <div class="cell-sub text-${finished ? "muted" : info.tone}">
      ${esc(finished ? (project.status === "done" ? "Проект завершён" : "Проект отменён") : info.label)}
    </div>
  `;
}

export async function projectsView(root) {
  let page = 1;
  let query = "";
  let status = "";
  let priority = "";
  let cache = [];
  const manage = canManage();
  const columns = manage ? 7 : 6;

  root.innerHTML = `
    <div class="page-toolbar page-toolbar--wrap">
      <div class="toolbar-filters">
        <div class="search-box">
          ${icon("search", 18)}
          <input type="search" id="project-search" placeholder="Поиск по названию, клиенту или описанию"
            autocomplete="off" aria-label="Поиск проектов">
        </div>
        <select class="input input--select" id="project-status" aria-label="Статус">
          ${options(PROJECT_STATUSES, "", "Все статусы")}
        </select>
        <select class="input input--select" id="project-priority" aria-label="Приоритет">
          ${options(PRIORITIES, "", "Все приоритеты")}
        </select>
      </div>
      ${
        manage
          ? `<button type="button" class="btn btn-primary" id="add-project">
               ${icon("plus", 18)}<span>Новый проект</span>
             </button>`
          : ""
      }
    </div>

    <section class="card">
      <div class="card-head">
        <div>
          <h3>Проекты компании</h3>
          <p id="projects-caption">Загрузка…</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Проект</th>
              <th>Менеджер</th>
              <th>Статус</th>
              <th>Приоритет</th>
              <th>Бюджет</th>
              <th>Срок</th>
              ${manage ? '<th class="cell-actions">Действия</th>' : ""}
            </tr>
          </thead>
          <tbody id="projects-body">${tableSkeleton(5, columns)}</tbody>
        </table>
      </div>
      <div id="projects-pagination"></div>
    </section>
  `;

  const tbody = document.getElementById("projects-body");
  const pagination = document.getElementById("projects-pagination");
  const caption = document.getElementById("projects-caption");
  const searchInput = document.getElementById("project-search");
  const statusFilter = document.getElementById("project-status");
  const priorityFilter = document.getElementById("project-priority");

  async function load() {
    tbody.innerHTML = tableSkeleton(5, columns);
    const params = new URLSearchParams({ page: String(page), limit: "10" });
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);

    try {
      const data = await api(`/projects?${params.toString()}`);
      if (!root.isConnected) return;
      cache = data.items;

      if (!cache.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="${columns}">
              ${emptyState(
                "Проекты не найдены",
                query || status || priority
                  ? "Попробуйте изменить условия поиска."
                  : "Создайте первый проект для одного из клиентов.",
                "folder",
              )}
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = cache
          .map((project) => {
            const statusMeta = PROJECT_STATUS_MAP[project.status];
            const progress = project.tasks_total
              ? Math.round((project.tasks_done / project.tasks_total) * 100)
              : 0;

            const actions = manage
              ? `<td class="cell-actions">
                   <button type="button" class="icon-btn" data-action="edit" data-id="${project.id}"
                     title="Редактировать">${icon("edit", 17)}</button>
                   <button type="button" class="icon-btn icon-btn--danger" data-action="delete" data-id="${project.id}"
                     title="Удалить">${icon("trash", 17)}</button>
                 </td>`
              : "";

            return `
              <tr>
                <td>
                  <a class="table-link" href="#/projects/${project.id}">${esc(project.title)}</a>
                  <div class="cell-sub">${esc(project.client_name)}</div>
                  <div class="progress progress--sm">
                    <span style="width:${progress}%"></span>
                  </div>
                  <div class="cell-sub">${project.tasks_done} из ${project.tasks_total} ${plural(project.tasks_total, "задачи", "задач", "задач")}</div>
                </td>
                <td>
                  ${
                    project.manager_name
                      ? `<div class="cell-main">${avatar(project.manager_name, "sm")}
                           <div class="cell-title cell-title--small">${esc(project.manager_name)}</div>
                         </div>`
                      : '<span class="cell-muted">Не назначен</span>'
                  }
                </td>
                <td>${badge(statusMeta?.label || project.status, statusMeta?.tone || "gray")}</td>
                <td>${statusBadge(PRIORITY_MAP, project.priority)}</td>
                <td class="cell-nowrap">${formatMoney(project.budget)}</td>
                <td>${deadlineCell(project)}</td>
                ${actions}
              </tr>
            `;
          })
          .join("");
      }

      caption.textContent = `Всего ${data.total} ${plural(data.total, "проект", "проекта", "проектов")}`;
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

  statusFilter.addEventListener("change", () => {
    status = statusFilter.value;
    page = 1;
    load();
  });

  priorityFilter.addEventListener("change", () => {
    priority = priorityFilter.value;
    page = 1;
    load();
  });

  document.getElementById("add-project")?.addEventListener("click", () => {
    openProjectModal(null, load);
  });

  tbody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const project = cache.find((item) => item.id === Number(button.dataset.id));
    if (!project) return;

    if (button.dataset.action === "edit") {
      openProjectModal(project, load);
      return;
    }

    if (button.dataset.action === "delete") {
      const confirmed = await confirmDialog({
        title: "Удалить проект?",
        message: `Проект «${project.title}» и все его задачи (${project.tasks_total}) будут удалены без возможности восстановления.`,
        confirmText: "Удалить проект",
      });
      if (!confirmed) return;

      try {
        await api(`/projects/${project.id}`, { method: "DELETE" });
        toast("Проект удалён");
        if (cache.length === 1 && page > 1) page -= 1;
        load();
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });

  await load();
}

export async function openProjectModal(project, onSaved) {
  const editing = Boolean(project);

  let lookups;
  try {
    lookups = await getLookups();
  } catch (error) {
    toast(error.message, "error");
    return;
  }

  if (!lookups.clients.length) {
    toast("Сначала добавьте хотя бы одного клиента", "error");
    return;
  }

  const selectedClient = project?.client_id ?? lookups.clients[0].id;
  const defaultManager = project?.manager_id ?? state.user.id;

  openModal({
    title: editing ? "Редактировать проект" : "Новый проект",
    subtitle: editing
      ? project.client_name
      : "Свяжите проект с клиентом и назначьте менеджера",
    submitText: editing ? "Сохранить изменения" : "Создать проект",
    size: "wide",
    body: `
      <div class="form-grid form-grid--2">
        <label class="field field--full">
          <span>Название проекта *</span>
          <input name="title" type="text" required minlength="2" maxlength="160"
            value="${esc(project?.title || "")}" placeholder="Например, корпоративный сайт">
        </label>
        <label class="field">
          <span>Клиент *</span>
          <select name="client_id" required>
            ${options(
              lookups.clients.map((client) => ({
                value: client.id,
                label: `${client.name}${client.company ? ` — ${client.company}` : ""}`,
              })),
              selectedClient,
            )}
          </select>
        </label>
        <label class="field">
          <span>Менеджер</span>
          <select name="manager_id">
            ${options(
              lookups.users.map((user) => ({
                value: user.id,
                label: `${user.full_name} — ${user.position || "сотрудник"}`,
              })),
              defaultManager,
              "Не назначен",
            )}
          </select>
        </label>
        <label class="field">
          <span>Статус</span>
          <select name="status">
            ${options(PROJECT_STATUSES, project?.status || "new")}
          </select>
        </label>
        <label class="field">
          <span>Приоритет</span>
          <select name="priority">
            ${options(PRIORITIES, project?.priority || "medium")}
          </select>
        </label>
        <label class="field">
          <span>Бюджет, ₽</span>
          <input name="budget" type="number" min="0" step="1000"
            value="${esc(project?.budget ?? 0)}" placeholder="0">
        </label>
        <label class="field">
          <span>Дата старта</span>
          <input name="start_date" type="date"
            value="${esc(project?.start_date || todayISO())}">
        </label>
        <label class="field">
          <span>Дедлайн</span>
          <input name="deadline" type="date" value="${esc(project?.deadline || "")}">
        </label>
        <label class="field field--full">
          <span>Описание</span>
          <textarea name="description" rows="4" maxlength="4000"
            placeholder="Цели проекта, объём работ и важные договорённости…">${esc(project?.description || "")}</textarea>
        </label>
      </div>
    `,
    onSubmit: async (form) => {
      const payload = {
        title: formValue(form, "title"),
        description: formValue(form, "description"),
        client_id: Number(formValue(form, "client_id")),
        manager_id: formValue(form, "manager_id")
          ? Number(formValue(form, "manager_id"))
          : null,
        status: formValue(form, "status") || "new",
        priority: formValue(form, "priority") || "medium",
        budget: Number(formValue(form, "budget") || 0),
        start_date: formValue(form, "start_date") || null,
        deadline: formValue(form, "deadline") || null,
      };

      if (editing) {
        await api(`/projects/${project.id}`, { method: "PUT", body: payload });
      } else {
        await api("/projects", { method: "POST", body: payload });
      }

      closeModal();
      toast(editing ? "Проект обновлён" : "Проект создан");
      onSaved?.();
    },
  });
}
