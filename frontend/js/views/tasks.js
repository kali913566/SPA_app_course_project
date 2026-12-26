// Страница задач: фильтры, быстрый статус, CRUD.

import { api } from "../api.js";
import {
  PRIORITIES,
  TASK_STATUSES,
  TASK_STATUS_MAP,
} from "../constants.js";
import { icon } from "../icons.js";
import {
  openTaskModal,
  renderTaskRow,
  TASK_TABLE_HEAD,
} from "../task-ui.js";
import {
  confirmDialog,
  emptyState,
  options,
  renderPagination,
  tableSkeleton,
  toast,
} from "../ui.js";
import { debounce, esc, plural } from "../utils.js";

export async function tasksView(root) {
  let page = 1;
  let query = "";
  let status = "";
  let priority = "";
  let projectId = "";
  let assigneeId = "";
  let mine = false;
  let cache = [];

  root.innerHTML = `
    <div class="page-toolbar page-toolbar--wrap">
      <div class="toolbar-filters">
        <div class="search-box">
          ${icon("search", 18)}
          <input type="search" id="task-search" placeholder="Поиск по названию, проекту или исполнителю"
            autocomplete="off" aria-label="Поиск задач">
        </div>
        <select class="input input--select" id="task-status" aria-label="Статус">
          ${options(TASK_STATUSES, "", "Все статусы")}
        </select>
        <select class="input input--select" id="task-priority" aria-label="Приоритет">
          ${options(PRIORITIES, "", "Все приоритеты")}
        </select>
        <select class="input input--select" id="task-project" aria-label="Проект">
          <option value="">Все проекты</option>
        </select>
        <select class="input input--select" id="task-assignee" aria-label="Исполнитель">
          <option value="">Все исполнители</option>
        </select>
      </div>
      <div class="toolbar-actions">
        <button type="button" class="btn btn-ghost" id="mine-toggle" aria-pressed="false">
          ${icon("user", 17)}<span>Мои задачи</span>
        </button>
        <button type="button" class="btn btn-primary" id="add-task">
          ${icon("plus", 18)}<span>Новая задача</span>
        </button>
      </div>
    </div>

    <section class="card">
      <div class="card-head">
        <div>
          <h3>Все задачи</h3>
          <p id="tasks-caption">Загрузка…</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          ${TASK_TABLE_HEAD}
          <tbody id="tasks-body">${tableSkeleton(6, 6)}</tbody>
        </table>
      </div>
      <div id="tasks-pagination"></div>
    </section>
  `;

  const tbody = document.getElementById("tasks-body");
  const pagination = document.getElementById("tasks-pagination");
  const caption = document.getElementById("tasks-caption");
  const searchInput = document.getElementById("task-search");
  const statusFilter = document.getElementById("task-status");
  const priorityFilter = document.getElementById("task-priority");
  const projectFilter = document.getElementById("task-project");
  const assigneeFilter = document.getElementById("task-assignee");
  const mineButton = document.getElementById("mine-toggle");

  async function load() {
    tbody.innerHTML = tableSkeleton(6, 6);
    const params = new URLSearchParams({ page: String(page), limit: "10" });
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);
    if (projectId) params.set("project_id", projectId);
    if (assigneeId) params.set("assignee_id", assigneeId);
    if (mine) params.set("mine", "true");

    try {
      const data = await api(`/tasks?${params.toString()}`);
      if (!root.isConnected) return;
      cache = data.items;

      if (!cache.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6">
              ${emptyState(
                "Задачи не найдены",
                query || status || priority || projectId || assigneeId || mine
                  ? "Попробуйте изменить фильтры или сбросить поиск."
                  : "Создайте первую задачу в одном из проектов.",
                "check-square",
              )}
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = cache
          .map((task) => renderTaskRow(task))
          .join("");
      }

      caption.textContent = `Всего ${data.total} ${plural(data.total, "задача", "задачи", "задач")}`;
      renderPagination(pagination, data, (nextPage) => {
        page = nextPage;
        load();
      });
    } catch (error) {
      if (!root.isConnected) return;
      tbody.innerHTML = `
        <tr>
          <td colspan="6">
            <div class="inline-error">${icon("alert", 18)} ${esc(error.message)}</div>
          </td>
        </tr>
      `;
      toast(error.message, "error");
    }
  }

  async function loadLookups() {
    try {
      const [projectsData, usersData] = await Promise.all([
        api("/projects?limit=100"),
        api("/users?limit=100"),
      ]);
      if (!root.isConnected) return;

      projectFilter.insertAdjacentHTML(
        "beforeend",
        projectsData.items
          .map(
            (project) =>
              `<option value="${project.id}">${esc(project.title)}</option>`,
          )
          .join(""),
      );
      assigneeFilter.insertAdjacentHTML(
        "beforeend",
        usersData.items
          .filter((user) => user.is_active)
          .map(
            (user) =>
              `<option value="${user.id}">${esc(user.full_name)}</option>`,
          )
          .join(""),
      );
    } catch {
      /* Фильтры останутся без дополнительных пунктов — это не блокирует работу. */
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

  projectFilter.addEventListener("change", () => {
    projectId = projectFilter.value;
    page = 1;
    load();
  });

  assigneeFilter.addEventListener("change", () => {
    assigneeId = assigneeFilter.value;
    page = 1;
    load();
  });

  mineButton.addEventListener("click", () => {
    mine = !mine;
    mineButton.classList.toggle("is-active", mine);
    mineButton.setAttribute("aria-pressed", String(mine));
    page = 1;
    load();
  });

  document.getElementById("add-task").addEventListener("click", () => {
    openTaskModal({
      defaultProjectId: projectFilter.value ? Number(projectFilter.value) : null,
      onSaved: load,
    });
  });

  tbody.addEventListener("change", async (event) => {
    const select = event.target.closest("[data-task-status]");
    if (!select) return;

    const task = cache.find((item) => item.id === Number(select.dataset.taskStatus));
    if (!task) return;

    const previous = task.status;
    select.disabled = true;
    try {
      await api(`/tasks/${task.id}/status`, {
        method: "PATCH",
        body: { status: select.value },
      });
      toast(
        `Статус задачи изменён на «${TASK_STATUS_MAP[select.value].label}»`,
      );
      load();
    } catch (error) {
      toast(error.message, "error");
      select.value = previous;
      select.disabled = false;
    }
  });

  tbody.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-task-action]");
    if (!button) return;

    const task = cache.find((item) => item.id === Number(button.dataset.id));
    if (!task) return;

    if (button.dataset.taskAction === "edit") {
      openTaskModal({ task, onSaved: load });
      return;
    }

    if (button.dataset.taskAction === "delete") {
      const confirmed = await confirmDialog({
        title: "Удалить задачу?",
        message: `Задача «${task.title}» будет удалена без возможности восстановления.`,
        confirmText: "Удалить задачу",
      });
      if (!confirmed) return;

      try {
        await api(`/tasks/${task.id}`, { method: "DELETE" });
        toast("Задача удалена");
        if (cache.length === 1 && page > 1) page -= 1;
        load();
      } catch (error) {
        toast(error.message, "error");
      }
    }
  });

  await Promise.all([load(), loadLookups()]);
}
