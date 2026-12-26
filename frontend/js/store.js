// Глобальное состояние приложения.

export const state = {
  user: null,
};

export function canManage() {
  return ["admin", "manager"].includes(state.user?.role);
}

export function isAdmin() {
  return state.user?.role === "admin";
}
