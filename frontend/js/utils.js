// Общие утилиты: экранирование, форматирование дат, склонения и т.д.

export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

export const esc = escapeHtml;

export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;

  let text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    text += "T00:00:00Z";
  } else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(text)) {
    text = text.replace(" ", "T") + "Z";
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateShort(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatDateLong(value = new Date()) {
  const date = parseDate(value);
  if (!date) return "";
  const text = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatMoney(value) {
  const number = Number(value || 0);
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(number);
}

export function plural(number, one, few, many) {
  const abs = Math.abs(number) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function relativeTime(value) {
  const date = parseDate(value);
  if (!date) return "";
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);

  if (minutes < 1) return "только что";
  if (minutes < 60) {
    return `${minutes} ${plural(minutes, "минуту", "минуты", "минут")} назад`;
  }

  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours} ${plural(hours, "час", "часа", "часов")} назад`;
  }

  const days = Math.round(hours / 24);
  if (days === 1) return "вчера";
  if (days < 7) {
    return `${days} ${plural(days, "день", "дня", "дней")} назад`;
  }

  return formatDate(value);
}

export function daysUntil(value) {
  const target = parseDate(value);
  if (!target) return null;
  const targetUtc = Date.UTC(
    target.getUTCFullYear(),
    target.getUTCMonth(),
    target.getUTCDate(),
  );
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetUtc - todayUtc) / 86400000);
}

export function deadlineInfo(value) {
  const days = daysUntil(value);
  if (days === null) return { days: null, label: "Без срока", tone: "muted" };

  const daysText = (n) => `${n} ${plural(n, "день", "дня", "дней")}`;

  if (days < 0) {
    return {
      days,
      label: `Просрочено на ${daysText(-days)}`,
      tone: "danger",
    };
  }
  if (days === 0) return { days, label: "Сегодня", tone: "warning" };
  if (days === 1) return { days, label: "Завтра", tone: "warning" };
  if (days <= 7) {
    return { days, label: `Через ${daysText(days)}`, tone: "warning" };
  }
  return { days, label: `Через ${daysText(days)}`, tone: "muted" };
}

export function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function avatarClass(name) {
  const code = String(name || "")
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return `avatar-${(code % 6) + 1}`;
}

export function debounce(fn, delay = 350) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function formValue(form, name) {
  const field = form.elements[name];
  return String(field?.value ?? "").trim();
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}
