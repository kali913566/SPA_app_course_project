// Переиспользуемые элементы для задач (таблица и модальная форма).

import { api } from "./api.js";
import {
  PRIORITIES,
  ROLE_MAP,
  TASK_STATUSES,
  TASK_STATUS_MAP,
} from "./constants.js";
import { icon } from "./icons.js";
import { state } from "./store.js";
import {
  avatar,
  closeModal,
  openModal,
  options,
  statusBadge,
  toast,
} from "./ui.js";
import {
  deadlineInfo,
  esc,
  formValue,
  formatDate,
} from "./utils.js";

export const TASK_TABLE_HEAD = `
  <thead>
    <tr>
      <th>Задача</th>
      <th>Исполнитель</th>
      <th>Статус</th>
      <th>Приоритет</th>
      <th>Срок</th>
      <th class="cell-actions">Действия</th>
    </tr>
  </thead>
`;

export function canEditTask(task) {
  const user = state.user;
  if (!user) return false;
  if (["admin", "manager"].includes(user.role)) return true;
  return [task.assignee_id, task.created_by].includes(user.id);
}

export function renderTaskRow(task, { showProject = true } = {}) {
  const editable = canEditTask(task);
  const statusMeta = TASK_STATUS_MAP[task.status];
  const priorityMeta = PRIORITIES.find((item) => item.value === task.priority);
  const info = deadlineInfo(task.due_date);

  const projectLine = showProject
    ? `<div class="cell-sub">${esc(task.project_title)}${task.client_name ? ` · ${esc(task.client_name)}` : ""}</div>`
    : "";

  const statusCell = editable
    ? `<select class="status-select status-select--${statusMeta?.tone || "gray"}"
         data-task-status="${task.id}" aria-label="Статус задачи «${esc(task.title)}»">
         ${options(TASK_STATUSES, task.status)}
       </select>`
    : statusBadge(TASK_STATUS_MAP, task.status);

  const dueCell = task.due_date
    ? `<div class="cell-nowrap">${formatDate(task.due_date)}</div>
       <div class="cell-sub text-${task.status === "done" ? "muted" : info.tone}">
         ${esc(task.status === "done" ? "Задача завершена" : info.label)}
       </div>`
    : `<span class="cell-muted">Без срока</span>`;

  const actions = editable
    ? `<td class="cell-actions">
         <button type="button" class="icon-btn" data-task-action="edit" data-id="${task.id}"
           title="Редактировать задачу">${icon("edit", 17)}</button>
         <button type="button" class="icon-btn icon-btn--danger" data-task-action="delete" data-id="${task.id}"
           title="Удалить задачу">${icon("trash", 17)}</button>
       </td>`
    : `<td class="cell-actions"></td>`;

  return `
    <tr>
      <td>
        <div class="cell-title">${esc(task.title)}</div>
        ${projectLine}
      </td>
      <td>
        ${
          task.assignee_name
            ? `<div class="cell-main">${avatar(task.assignee_name, "sm")}
                 <div class="cell-title cell-title--small">${esc(task.assignee_name)}</div>
               </div>`
            : `<span class="cell-muted">Не назначен</span>`
        }
      </td>
      <td>${statusCell}</td>
      <td>${statusBadge(
        Object.fromEntries(PRIORITIES.map((item) => [item.value, item])),
        task.priority,
      )}</td>
      <td>${dueCell}</td>
      ${actions}
    </tr>
  `;
}

export async function openTaskModal({
  task = null,
  defaultProjectId = null,
  onSaved,
} = {}) {
  const editing = Boolean(task);

  let projects = [];
  let users = [];
  try {
    const [projectsData, usersData] = await Promise.all([
      api("/projects?limit=100"),
      api("/users?limit=100"),
    ]);
    projects = projectsData.items;
    users = usersData.items.filter((user) => user.is_active);
  } catch (error) {
    toast(error.message, "error");
    return;
  }

  if (!projects.length) {
    toast("Сначала создайте хотя бы один проект", "error");
    return;
  }

  const selectedProject =
    task?.project_id ?? defaultProjectId ?? projects[0].id;
  const defaultAssignee =
    task?.assignee_id ??
    (users.some((user) => user.id === state.user.id) ? state.user.id : "");

  openModal({
    title: editing ? "Редактировать задачу" : "Новая задача",
    subtitle: editing
      ? `${task.project_title} · ${task.client_name || ""}`
      : "Опишите задачу, назначьте исполнителя и срок",
    submitText: editing ? "Сохранить изменения" : "Создать задачу",
    size: "wide",
    body: `
      <div class="form-grid form-grid--2">
        <label class="field field--full">
          <span>Название задачи *</span>
          <input name="title" type="text" required minlength="2" maxlength="160"
            value="${esc(task?.title || "")}" placeholder="Например, подготовить прототип">
        </label>
        <label class="field">
          <span>Проект *</span>
          <select name="project_id" required>
            ${options(
              projects.map((project) => ({ value: project.id, label: project.title })),
              selectedProject,
            )}
          </select>
        </label>
        <label class="field">
          <span>Исполнитель</span>
          <select name="assignee_id">
            ${options(
              users.map((user) => ({
                value: user.id,
                label: `${user.full_name} — ${ROLE_MAP[user.role]?.label || user.role}`,
              })),
              defaultAssignee,
              "Не назначен",
            )}
          </select>
        </label>
        <label class="field">
          <span>Статус</span>
          <select name="status">
            ${options(TASK_STATUSES, task?.status || "todo")}
          </select>
        </label>
        <label class="field">
          <span>Приоритет</span>
          <select name="priority">
            ${options(PRIORITIES, task?.priority || "medium")}
          </select>
        </label>
        <label class="field">
          <span>Срок</span>
          <input name="due_date" type="date" value="${esc(task?.due_date || "")}">
        </label>
        <label class="field field--full">
          <span>Описание</span>
          <textarea name="description" rows="4" maxlength="4000"
            placeholder="Что нужно сделать, детали и критерии готовности…">${esc(task?.description || "")}</textarea>
        </label>
      </div>
    `,
    onSubmit: async (form) => {
      const payload = {
        title: formValue(form, "title"),
        description: formValue(form, "description"),
        project_id: Number(formValue(form, "project_id")),
        assignee_id: formValue(form, "assignee_id")
          ? Number(formValue(form, "assignee_id"))
          : null,
        status: formValue(form, "status") || "todo",
        priority: formValue(form, "priority") || "medium",
        due_date: formValue(form, "due_date") || null,
      };

      if (editing) {
        await api(`/tasks/${task.id}`, { method: "PUT", body: payload });
      } else {
        await api("/tasks", { method: "POST", body: payload });
      }

      closeModal();
      toast(editing ? "Задача обновлена" : "Задача создана");
      onSaved?.();
    },
  });
}
