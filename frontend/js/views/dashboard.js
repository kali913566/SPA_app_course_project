// Главный экран: KPI, графики, задачи и лента активности.

import { api } from "../api.js";
import {
  TASK_STATUS_HEX,
  TASK_STATUS_MAP,
  PROJECT_STATUS_MAP,
} from "../constants.js";
import { icon } from "../icons.js";
import { canManage, state } from "../store.js";
import {
  badge,
  emptyState,
  errorState,
  statusBadge,
  toast,
} from "../ui.js";
import {
  deadlineInfo,
  esc,
  formatMoney,
  greeting,
  parseDate,
  relativeTime,
} from "../utils.js";

function kpiCard(label, value, hint, iconName, tone) {
  return `
    <article class="kpi-card">
      <div class="kpi-icon kpi-icon--${tone}">${icon(iconName, 22)}</div>
      <div class="kpi-body">
        <span class="kpi-label">${label}</span>
        <strong class="kpi-value">${value}</strong>
        <small class="kpi-hint">${hint}</small>
      </div>
    </article>
  `;
}

function dateChip(value) {
  const date = parseDate(value);
  if (!date) return "";
  const day = new Intl.DateTimeFormat("ru-RU", { day: "numeric" }).format(date);
  const month = new Intl.DateTimeFormat("ru-RU", { month: "short" })
    .format(date)
    .replace(".", "");
  return `<span class="date-chip"><b>${day}</b><small>${month}</small></span>`;
}

function deadlineBadge(info) {
  if (info.tone === "danger") return badge(info.label, "red");
  if (info.tone === "warning") return badge(info.label, "amber");
  return badge(info.label, "gray");
}

export async function dashboardView(root) {
  let loaded = false;

  root.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-complete-task]");
    if (!button) return;

    button.disabled = true;
    try {
      await api(`/tasks/${button.dataset.completeTask}/status`, {
        method: "PATCH",
        body: { status: "done" },
      });
      toast("Задача отмечена выполненной");
      await load();
    } catch (error) {
      toast(error.message, "error");
      button.disabled = false;
    }
  });

  async function load() {
    try {
      const data = await api("/dashboard/stats");
      if (!root.isConnected) return;
      loaded = true;
      render(data);
    } catch (error) {
      if (!root.isConnected) return;
      if (!loaded) root.innerHTML = errorState(error.message);
      else toast(error.message, "error");
    }
  }

  function render(data) {
    const { kpis } = data;
    const firstName = state.user.full_name.split(" ")[0];
    const projectTotal = data.projects_by_status.reduce(
      (sum, item) => sum + item.count,
      0,
    );
    const taskTotal = data.tasks_by_status.reduce(
      (sum, item) => sum + item.count,
      0,
    );

    const maxProjects = Math.max(
      ...data.projects_by_status.map((item) => item.count),
      1,
    );
    const projectBars = data.projects_by_status
      .map((item) => {
        const meta = PROJECT_STATUS_MAP[item.status];
        const width = Math.round((item.count / maxProjects) * 100);
        return `
          <div class="bar-row">
            <div class="bar-label">
              <span class="legend-dot legend-dot--${meta.tone}"></span>
              ${esc(meta.label)}
            </div>
            <div class="bar-track">
              <span class="bar-fill bar-fill--${meta.tone}" style="width:${width}%"></span>
            </div>
            <span class="bar-value">${item.count}</span>
          </div>
        `;
      })
      .join("");

    let accumulated = 0;
    const segments = [];
    for (const item of data.tasks_by_status) {
      if (!item.count) continue;
      const start = (accumulated / taskTotal) * 360;
      accumulated += item.count;
      const end = (accumulated / taskTotal) * 360;
      segments.push(`${TASK_STATUS_HEX[item.status]} ${start}deg ${end}deg`);
    }
    const donutBackground = taskTotal
      ? `conic-gradient(${segments.join(", ")})`
      : "#eef0f7";

    const taskLegend = data.tasks_by_status
      .map(
        (item) => `
          <div class="legend-row">
            <span class="legend-dot" style="background:${TASK_STATUS_HEX[item.status]}"></span>
            <span class="legend-label">${esc(TASK_STATUS_MAP[item.status].label)}</span>
            <b>${item.count}</b>
          </div>
        `,
      )
      .join("");

    const myTasks = data.my_tasks.length
      ? data.my_tasks
          .map((task) => {
            const info = deadlineInfo(task.due_date);
            return `
              <div class="mini-task">
                <button type="button" class="task-done-btn" data-complete-task="${task.id}"
                  title="Отметить выполненной" aria-label="Отметить задачу выполненной">
                  ${icon("check", 14)}
                </button>
                <div class="mini-task-main">
                  <div class="mini-task-title">${esc(task.title)}</div>
                  <div class="mini-task-sub">
                    ${esc(task.project_title)}
                    <span class="text-${info.tone}">· ${esc(info.label)}</span>
                  </div>
                </div>
                ${statusBadge(TASK_STATUS_MAP, task.status)}
              </div>
            `;
          })
          .join("")
      : emptyState(
          "Нет активных задач",
          "Задачи, назначенные на вас, появятся здесь.",
          "check-square",
        );

    const upcoming = data.upcoming.length
      ? data.upcoming
          .map((task) => {
            const info = deadlineInfo(task.due_date);
            return `
              <a class="deadline-item" href="#/projects/${task.project_id}">
                ${dateChip(task.due_date)}
                <div class="deadline-main">
                  <b>${esc(task.title)}</b>
                  <small>${esc(task.project_title)} · ${esc(task.assignee_name || "Не назначен")}</small>
                </div>
                ${deadlineBadge(info)}
              </a>
            `;
          })
          .join("")
      : emptyState(
          "Ближайших дедлайнов нет",
          "На следующие три недели просроченных и срочных задач нет.",
          "calendar",
        );

    const activity = data.activity.length
      ? data.activity
          .map((item) => {
            const iconName =
              item.action === "create"
                ? "plus"
                : item.action === "delete"
                  ? "trash"
                  : "edit";
            const tone =
              item.action === "create"
                ? "green"
                : item.action === "delete"
                  ? "red"
                  : "blue";
            return `
              <div class="activity-item">
                <span class="activity-icon activity-icon--${tone}">${icon(iconName, 17)}</span>
                <div class="activity-main">
                  <p>${esc(item.message)}</p>
                  <small>${esc(item.user_name || "Система")} · ${relativeTime(item.created_at)}</small>
                </div>
              </div>
            `;
          })
          .join("")
      : emptyState("Пока нет событий", "Действия сотрудников появятся здесь.", "activity");

    root.innerHTML = `
      <section class="welcome-card">
        <div class="welcome-content">
          <span class="welcome-date">${greeting()} · ${new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date())}</span>
          <h2>${greeting()}, ${esc(firstName)}!</h2>
          <p>Вот что происходит в компании сегодня.</p>
          <div class="welcome-actions">
            ${canManage() ? `<a class="btn btn-light" href="#/projects">${icon("folder", 17)} Проекты</a>` : ""}
            <a class="btn btn-light btn-light--ghost" href="#/tasks">${icon("check-square", 17)} Мои задачи</a>
          </div>
        </div>
        <div class="welcome-budget">
          <span>Бюджет активных проектов</span>
          <b>${formatMoney(kpis.active_budget)}</b>
          <small>${kpis.active_projects} ${kpis.active_projects === 1 ? "проект" : "проектов"} в работе</small>
        </div>
      </section>

      <div class="kpi-grid">
        ${kpiCard("Клиенты", kpis.clients, "активных в базе", "users", "teal")}
        ${kpiCard("Проекты", kpis.active_projects, "требуют внимания команды", "folder", "indigo")}
        ${kpiCard("Открытые задачи", kpis.open_tasks, "в работе и на проверке", "check-square", "blue")}
        ${kpiCard("Просрочено", kpis.overdue_tasks, "задач с истёкшим сроком", "alert", "red")}
      </div>

      <div class="dashboard-grid">
        <section class="card">
          <div class="card-head">
            <div>
              <h3>Проекты по статусам</h3>
              <p>Распределение всех проектов компании</p>
            </div>
            <span class="card-total">${projectTotal}</span>
          </div>
          <div class="bar-chart">${projectBars}</div>
          <div class="chart-footnote">
            Бюджет активных проектов: <b>${formatMoney(kpis.active_budget)}</b>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Задачи по статусам</h3>
              <p>Общая картина по всем проектам</p>
            </div>
            <span class="card-total">${taskTotal}</span>
          </div>
          <div class="donut-wrap">
            <div class="donut" style="background:${donutBackground}">
              <div class="donut-hole">
                <strong>${taskTotal}</strong>
                <span>задач</span>
              </div>
            </div>
            <div class="donut-legend">${taskLegend}</div>
          </div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Мои задачи</h3>
              <p>Ближайшие задачи, назначенные на вас</p>
            </div>
            <a class="card-link" href="#/tasks">Все задачи ${icon("chevron-right", 15)}</a>
          </div>
          <div class="mini-task-list">${myTasks}</div>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Ближайшие дедлайны</h3>
              <p>Сроки на ближайшие три недели</p>
            </div>
          </div>
          <div class="deadline-list">${upcoming}</div>
        </section>

        <section class="card card--wide">
          <div class="card-head">
            <div>
              <h3>Лента активности</h3>
              <p>Последние изменения в системе</p>
            </div>
          </div>
          <div class="activity-list">${activity}</div>
        </section>
      </div>
    `;
  }

  await load();
}
