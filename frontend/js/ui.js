// Переиспользуемые UI-компоненты: модальные окна, тосты, пагинация и т.д.

import { icon } from "./icons.js";
import {
  avatarClass,
  esc,
  initials,
} from "./utils.js";

let activeModal = null;
let closeTimer = null;

/* ---------------- Тосты ---------------- */

export function toast(message, type = "success") {
  const root = document.getElementById("toast-root");
  if (!root) return;

  const toastEl = document.createElement("div");
  toastEl.className = `toast toast--${type}`;
  const iconName = type === "error" ? "alert" : type === "info" ? "sparkle" : "check-circle";
  toastEl.innerHTML = `
    <span class="toast-icon">${icon(iconName, 18)}</span>
    <span class="toast-text">${esc(message)}</span>
  `;
  root.appendChild(toastEl);

  requestAnimationFrame(() => toastEl.classList.add("is-visible"));
  setTimeout(() => {
    toastEl.classList.remove("is-visible");
    setTimeout(() => toastEl.remove(), 250);
  }, 4200);
}

/* ---------------- Модальные окна ---------------- */

export function openModal({
  title,
  subtitle = "",
  body,
  submitText = "Сохранить",
  cancelText = "Отмена",
  danger = false,
  size = "",
  hideSubmit = false,
  onSubmit = null,
  onClose = null,
} = {}) {
  const root = document.getElementById("modal-root");
  if (!root) return;
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  activeModal = { onClose };

  root.innerHTML = `
    <div class="modal-overlay" role="presentation">
      <div class="modal ${size ? `modal--${size}` : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <div>
            <h3 id="modal-title">${esc(title)}</h3>
            ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
          </div>
          <button type="button" class="icon-btn" data-modal-close aria-label="Закрыть">
            ${icon("x", 18)}
          </button>
        </div>
        <form class="modal-form">
          <div class="modal-body">${body}</div>
          <div class="modal-foot">
            <button type="button" class="btn btn-ghost" data-modal-close>
              ${esc(hideSubmit ? "Закрыть" : cancelText)}
            </button>
            ${
              hideSubmit
                ? ""
                : `<button type="submit" class="btn ${danger ? "btn-danger" : "btn-primary"}">
                     ${esc(submitText)}
                   </button>`
            }
          </div>
        </form>
      </div>
    </div>
  `;

  const overlay = root.querySelector(".modal-overlay");
  const form = root.querySelector(".modal-form");
  const submitButton = form.querySelector('button[type="submit"]');

  document.body.classList.add("modal-open");
  requestAnimationFrame(() => overlay.classList.add("is-open"));

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeModal();
    if (event.target.closest("[data-modal-close]")) closeModal();
  });

  const firstField = form.querySelector(
    "input:not([type=hidden]), select, textarea",
  );
  setTimeout(() => firstField?.focus(), 80);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!onSubmit) return;
    if (!form.reportValidity()) return;

    setButtonLoading(submitButton, true, "Сохранение…");
    try {
      await onSubmit(form);
    } catch (error) {
      toast(error.message || "Не удалось сохранить изменения", "error");
    } finally {
      if (submitButton?.isConnected) {
        setButtonLoading(submitButton, false);
      }
    }
  });
}

export function closeModal(reason = "dismiss") {
  const root = document.getElementById("modal-root");
  if (!root) return;

  const overlay = root.querySelector(".modal-overlay");
  const callback = activeModal?.onClose;
  activeModal = null;

  if (overlay) {
    overlay.classList.remove("is-open");
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (!root.querySelector(".modal-overlay.is-open")) {
        root.innerHTML = "";
        document.body.classList.remove("modal-open");
      }
      closeTimer = null;
    }, 180);
  } else {
    document.body.classList.remove("modal-open");
  }

  callback?.(reason);
}

export function confirmDialog({
  title = "Подтвердите действие",
  message,
  confirmText = "Удалить",
  danger = true,
}) {
  return new Promise((resolve) => {
    let resolved = false;

    openModal({
      title,
      body: `<p class="confirm-text">${esc(message)}</p>`,
      submitText: confirmText,
      danger,
      onSubmit: async () => {
        resolved = true;
        closeModal("confirm");
        resolve(true);
      },
      onClose: () => {
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
      },
    });
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModal();
});

/* ---------------- Мелкие компоненты ---------------- */

export function badge(label, tone = "gray") {
  return `<span class="badge badge--${tone}">${esc(label)}</span>`;
}

export function statusBadge(map, value) {
  const item = map?.[value];
  return badge(item?.label || value || "—", item?.tone || "gray");
}

export function avatar(name, size = "sm") {
  return `<span class="avatar avatar--${size} avatar--${avatarClass(name)}">${esc(initials(name))}</span>`;
}

export function options(items, selected, placeholder = "") {
  let html = placeholder
    ? `<option value="">${esc(placeholder)}</option>`
    : "";
  for (const item of items) {
    const isSelected = String(item.value) === String(selected ?? "");
    html += `<option value="${esc(item.value)}" ${isSelected ? "selected" : ""}>${esc(item.label)}</option>`;
  }
  return html;
}

export function emptyState(title, text, iconName = "inbox") {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">${icon(iconName, 26)}</div>
      <h4>${esc(title)}</h4>
      <p>${esc(text)}</p>
    </div>
  `;
}

export function tableSkeleton(rows = 5, columns = 6) {
  const cells = Array.from(
    { length: columns },
    () => `<td><span class="skeleton-line"></span></td>`,
  ).join("");
  return Array.from(
    { length: rows },
    () => `<tr class="skeleton-row">${cells}</tr>`,
  ).join("");
}

export function setButtonLoading(button, loading, text = "Подождите…") {
  if (!button) return;
  if (loading) {
    button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner spinner--light"></span><span>${esc(text)}</span>`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}

export function renderPagination(container, data, onPage) {
  if (!container) return;
  const { page, pages, total, limit } = data;

  if (!total) {
    container.innerHTML = "";
    return;
  }

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  let start = Math.max(1, page - 2);
  let end = Math.min(pages, start + 4);
  start = Math.max(1, end - 4);

  let pageButtons = "";
  if (start > 1) {
    pageButtons += `<button type="button" class="page-btn" data-page="1">1</button>`;
    if (start > 2) pageButtons += `<span class="page-ellipsis">…</span>`;
  }
  for (let number = start; number <= end; number += 1) {
    pageButtons += `
      <button type="button" class="page-btn ${number === page ? "is-active" : ""}"
        data-page="${number}" ${number === page ? 'aria-current="page"' : ""}>
        ${number}
      </button>`;
  }
  if (end < pages) {
    if (end < pages - 1) pageButtons += `<span class="page-ellipsis">…</span>`;
    pageButtons += `<button type="button" class="page-btn" data-page="${pages}">${pages}</button>`;
  }

  container.innerHTML = `
    <div class="pagination">
      <span class="pagination-info">${from}–${to} из ${total}</span>
      <div class="pagination-pages">
        <button type="button" class="page-btn page-btn--arrow" data-page="${page - 1}"
          ${page === 1 ? "disabled" : ""} aria-label="Предыдущая страница">
          ${icon("chevron-left", 17)}
        </button>
        ${pageButtons}
        <button type="button" class="page-btn page-btn--arrow" data-page="${page + 1}"
          ${page === pages ? "disabled" : ""} aria-label="Следующая страница">
          ${icon("chevron-right", 17)}
        </button>
      </div>
    </div>
  `;

  container.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", () => {
      const next = Number(button.dataset.page);
      if (next >= 1 && next <= pages && next !== page) onPage(next);
    });
  });
}

export function errorState(message) {
  return `
    <div class="error-state">
      <div class="error-state-icon">${icon("alert", 28)}</div>
      <h4>Не удалось загрузить данные</h4>
      <p>${esc(message)}</p>
      <a class="btn btn-ghost" href="">Обновить страницу</a>
    </div>
  `;
}
