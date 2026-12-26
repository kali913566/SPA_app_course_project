let unauthorizedHandler = () => {};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function readCookie(name) {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const value = part.trim();
    if (value.startsWith(prefix)) {
      return decodeURIComponent(value.slice(prefix.length));
    }
  }
  return "";
}

export async function api(path, { method = "GET", body } = {}) {
  const options = {
    method,
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  };

  if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    options.headers["X-CSRF-Token"] = readCookie("taskflow_csrf");
  }

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError("Не удалось связаться с сервером. Проверьте подключение.", 0);
  }

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const isAuthRequest =
      path.startsWith("/auth/login") || path.startsWith("/auth/register");
    if (response.status === 401 && !isAuthRequest) {
      unauthorizedHandler();
    }
    throw new ApiError(
      data?.detail || `Ошибка запроса (${response.status})`,
      response.status,
    );
  }

  return data;
}
