// Детальная страница проекта с задачами.

import { api } from "../api.js";
import {
  PRIORITY_MAP,
  PROJECT_STATUS_MAP,
  TASK_STATUS_MAP,
} from "../constants.js";
import { icon } from "../icons.js";
import { setPageMeta } from "../layout.js";
import { canManage } from "../store.js";
import {
  openTaskModal,
  renderTaskRow,
  TASK_TABLE_HEAD,
} from "../task-ui.js";
import {
  badge,
  confirmDialog,
  emptyState,
  errorState,
  statusBadge,
  toast,
} from "../ui.js";
import {
  deadlineInfo,
  esc,
  formatDate,
  formatMoney,
  plural,
} from "../utils.js";
import { openProjectModal } from "./projects.js";

export async function projectDetailView(root, params) {
  const projectId = Number(params[0]);
  let project = null;
  let tasks = [];

  root.addEventListener("click", async (event) => {
    const addTaskButton = event.target.closest("[data-add-task]");
    if (addTaskButton && project) {
      openTaskModal({ defaultProjectId: project.id, onSaved: load });
      return;
    }

    const actionButton = event.target.closest("[data-project-action]");
    if (actionButton && project) {
      if (actionButton.dataset.projectAction === "edit") {
        openProjectModal(project, load);
        return;
      }

      if (actionButton.dataset.projectAction === "delete") {
        const confirmed = await confirmDialog({
          title: "Удалить проект?",
          message: `Проект «${project.title}» и все его задачи (${project.tasks_total}) будут удалены без возможности восстановления.`,
          confirmText: "Удалить проект",
        });
        if (!confirmed) return;

        try {
          await api(`/projects/${project.id}`, { method: "DELETE" });
          toast("Проект удалён");
          location.hash = "#/projects";
        } catch (error) {
          toast(error.message, "error");
        }
      }
      return;
    }

    const taskButton = event.target.closest("[data-task-action]");
    if (taskButton) {
      const task = tasks.find((item) => item.id === Number(taskButton.dataset.id));
      if (!task) return;

      if (taskButton.dataset.taskAction === "edit") {
        openTaskModal({ task, onSaved: load });
        return;
      }

      if (taskButton.dataset.taskAction === "delete") {
        const confirmed = await confirmDialog({
          title: "Удалить задачу?",
          message: `Задача «${task.title}» будет удалена без возможности восстановления.`,
          confirmText: "Удалить задачу",
        });
        if (!confirmed) return;

        try {
          await api(`/tasks/${task.id}`, { method: "DELETE" });
          toast("Задача удалена");
          load();
        } catch (error) {
          toast(error.message, "error");
        }
      }
    }
  });

  root.addEventListener("change", async (event) => {
    const select = event.target.closest("[data-task-status]");
    if (!select) return;

    const task = tasks.find((item) => item.id === Number(select.dataset.taskStatus));
    if (!task) return;

    const previous = task.status;
    select.disabled = true;
    try {
      await api(`/tasks/${task.id}/status`, {
        method: "PATCH",
        body: { status: select.value },
      });
      toast(`Статус задачи изменён на «${TASK_STATUS_MAP[select.value].label}»`);
      load();
    } catch (error) {
      toast(error.message, "error");
      select.value = previous;
      select.disabled = false;
    }
  });

  async function load() {
    try {
      const [projectData, tasksData] = await Promise.all([
        api(`/projects/${projectId}`),
        api(`/tasks?project_id=${projectId}&limit=100`),
      ]);
      if (!root.isConnected) return;

      project = projectData;
      tasks = tasksData.items;
      setPageMeta(project.title, project.client_name);
      render();
    } catch (error) {
      if (!root.isConnected) return;
      root.innerHTML = `
        <a class="back-link" href="#/projects">${icon("arrow-left", 17)} К списку проектов</a>
        ${errorState(error.message)}
      `;
    }
  }

  function render() {
    const manage = canManage();
    const statusMeta = PROJECT_STATUS_MAP[project.status];
    const progress = project.tasks_total
      ? Math.round((project.tasks_done / project.tasks_total) * 100)
      : 0;
    const deadline = deadlineInfo(project.deadline);

    const taskRows = tasks.length
      ? tasks.map((task) => renderTaskRow(task, { showProject: false })).join("")
      : `<tr><td colspan="6">${emptyState(
          "В проекте пока нет задач",
          "Добавьте первую задачу, чтобы команда приступила к работе.",
          "check-square",
        )}</td></tr>`;

    root.innerHTML = `
      <a class="back-link" href="#/projects">${icon("arrow-left", 17)} К списку проектов</a>

      <section class="detail-hero">
        <div class="detail-hero-main">
          <div class="detail-eyebrow">${icon("building", 15)} ${esc(project.client_name)}</div>
          <div class="detail-title-row">
            <h2>${esc(project.title)}</h2>
            ${badge(statusMeta?.label || project.status, statusMeta?.tone || "gray")}
          </div>
          <p class="detail-description">${esc(project.description || "Описание проекта пока не заполнено.")}</p>
          <div class="detail-badges">
            ${statusBadge(PRIORITY_MAP, project.priority)}
            <span class="detail-badge-note">Приоритет проекта</span>
          </div>
        </div>

        <div class="detail-hero-side">
          <div class="detail-progress-head">
            <span>Готовность</span>
            <b>${progress}%</b>
          </div>
          <div class="progress">
            <span style="width:${progress}%"></span>
          </div>
          <small class="detail-progress-note">
            ${project.tasks_done} из ${project.tasks_total}
            ${plural(project.tasks_total, "задачи", "задач", "задач")} выполнено
          </small>

          ${
            manage
              ? `<div class="detail-actions">
                   <button type="button" class="btn btn-primary" data-project-action="edit">
                     ${icon("edit", 17)}<span>Редактировать</span>
                   </button>
                   <button type="button" class="btn btn-danger-ghost" data-project-action="delete">
                     ${icon("trash", 17)}<span>Удалить</span>
                   </button>
                 </div>`
              : ""
          }
        </div>
      </section>

      <section class="card detail-meta-card">
        <div class="meta-grid">
          <div class="meta-item">
            <span class="meta-label">${icon("building", 15)} Клиент</span>
            <b>${esc(project.client_name)}</b>
            <small>${esc(project.client_company || "")}</small>
          </div>
          <div class="meta-item">
            <span class="meta-label">${icon("user", 15)} Менеджер</span>
            <b>${esc(project.manager_name || "Не назначен")}</b>
            <small>Ответственный за проект</small>
          </div>
          <div class="meta-item">
            <span class="meta-label">${icon("wallet", 15)} Бюджет</span>
            <b>${formatMoney(project.budget)}</b>
            <small>Стоимость работ</small>
          </div>
          <div class="meta-item">
            <span class="meta-label">${icon("calendar", 15)} Старт</span>
            <b>${formatDate(project.start_date)}</b>
            <small>Начало проекта</small>
          </div>
          <div class="meta-item">
            <span class="meta-label">${icon("clock", 15)} Дедлайн</span>
            <b>${formatDate(project.deadline)}</b>
            <small class="text-${deadline.tone}">${esc(deadline.label)}</small>
          </div>
          <div class="meta-item">
            <span class="meta-label">${icon("activity", 15)} Обновлён</span>
            <b>${formatDate(project.updated_at)}</b>
            <small>Последнее изменение</small>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <h3>Задачи проекта</h3>
            <p>${tasks.length} ${plural(tasks.length, "задача", "задачи", "задач")} в проекте</p>
          </div>
          <button type="button" class="btn btn-primary" data-add-task>
            ${icon("plus", 18)}<span>Новая задача</span>
          </button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            ${TASK_TABLE_HEAD}
            <tbody>${taskRows}</tbody>
          </table>
        </div>
      </section>
    `;
  }

  await load();
}
