// Справочники статусов, приоритетов и ролей на клиенте.

function toMap(items) {
  return Object.fromEntries(items.map((item) => [item.value, item]));
}

export const PROJECT_STATUSES = [
  { value: "new", label: "Новый", tone: "blue" },
  { value: "in_progress", label: "В работе", tone: "violet" },
  { value: "on_hold", label: "Приостановлен", tone: "amber" },
  { value: "done", label: "Завершён", tone: "green" },
  { value: "cancelled", label: "Отменён", tone: "red" },
];

export const TASK_STATUSES = [
  { value: "todo", label: "К выполнению", tone: "gray" },
  { value: "in_progress", label: "В работе", tone: "blue" },
  { value: "review", label: "На проверке", tone: "amber" },
  { value: "done", label: "Готово", tone: "green" },
];

export const PRIORITIES = [
  { value: "low", label: "Низкий", tone: "gray" },
  { value: "medium", label: "Средний", tone: "blue" },
  { value: "high", label: "Высокий", tone: "red" },
];

export const CLIENT_STATUSES = [
  { value: "active", label: "Активный", tone: "green" },
  { value: "archived", label: "В архиве", tone: "gray" },
];

export const ROLES = [
  { value: "admin", label: "Администратор", tone: "violet" },
  { value: "manager", label: "Менеджер", tone: "blue" },
  { value: "employee", label: "Сотрудник", tone: "gray" },
];

export const PROJECT_STATUS_MAP = toMap(PROJECT_STATUSES);
export const TASK_STATUS_MAP = toMap(TASK_STATUSES);
export const PRIORITY_MAP = toMap(PRIORITIES);
export const CLIENT_STATUS_MAP = toMap(CLIENT_STATUSES);
export const ROLE_MAP = toMap(ROLES);

export const TASK_STATUS_HEX = {
  todo: "#94a3b8",
  in_progress: "#3b82f6",
  review: "#f59e0b",
  done: "#10b981",
};
