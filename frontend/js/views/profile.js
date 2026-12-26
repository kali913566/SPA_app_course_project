// Профиль текущего пользователя и смена пароля.

import { api } from "../api.js";
import { ROLE_MAP } from "../constants.js";
import { icon } from "../icons.js";
import { state } from "../store.js";
import {
  avatar,
  badge,
  setButtonLoading,
  toast,
} from "../ui.js";
import {
  esc,
  formatDate,
  formValue,
} from "../utils.js";

export async function profileView(root) {
  const user = state.user;
  const role = ROLE_MAP[user.role];

  root.innerHTML = `
    <div class="profile-layout">
      <aside class="card profile-summary">
        ${avatar(user.full_name, "xl")}
        <h3>${esc(user.full_name)}</h3>
        <p>${esc(user.position || "Должность не указана")}</p>
        ${badge(role?.label || user.role, role?.tone || "gray")}

        <div class="profile-contacts">
          <div class="profile-contact">
            <span>${icon("mail", 17)}</span>
            <div><small>Email</small><b>${esc(user.email)}</b></div>
          </div>
          <div class="profile-contact">
            <span>${icon("phone", 17)}</span>
            <div><small>Телефон</small><b>${esc(user.phone || "Не указан")}</b></div>
          </div>
          <div class="profile-contact">
            <span>${icon("calendar", 17)}</span>
            <div><small>В системе с</small><b>${formatDate(user.created_at)}</b></div>
          </div>
        </div>

        <div class="profile-note">
          ${icon("shield", 17)}
          <span>Ваши права доступа определяет администратор компании.</span>
        </div>
      </aside>

      <div class="profile-forms">
        <section class="card">
          <div class="card-head">
            <div>
              <h3>Личные данные</h3>
              <p>Имя, должность и контактный телефон</p>
            </div>
          </div>
          <form id="profile-form" class="card-body form-grid form-grid--2">
            <label class="field field--full">
              <span>Имя и фамилия *</span>
              <input name="full_name" type="text" required minlength="2" maxlength="80"
                value="${esc(user.full_name)}">
            </label>
            <label class="field">
              <span>Должность</span>
              <input name="position" type="text" maxlength="80"
                value="${esc(user.position || "")}" placeholder="Например, разработчик">
            </label>
            <label class="field">
              <span>Телефон</span>
              <input name="phone" type="tel" maxlength="30"
                value="${esc(user.phone || "")}" placeholder="+7 900 000-00-00">
            </label>
            <label class="field field--full">
              <span>Email</span>
              <input type="email" value="${esc(user.email)}" disabled>
              <small class="field-hint">Email изменяет администратор в разделе «Сотрудники».</small>
            </label>
            <div class="form-actions field--full">
              <button type="submit" class="btn btn-primary">Сохранить изменения</button>
            </div>
          </form>
        </section>

        <section class="card">
          <div class="card-head">
            <div>
              <h3>Безопасность</h3>
              <p>Смена пароля завершит все другие активные сессии</p>
            </div>
          </div>
          <form id="password-form" class="card-body form-grid form-grid--2">
            <label class="field field--full">
              <span>Текущий пароль *</span>
              <input name="current_password" type="password" required
                autocomplete="current-password" placeholder="Введите текущий пароль">
            </label>
            <label class="field">
              <span>Новый пароль *</span>
              <input name="new_password" type="password" required minlength="6"
                autocomplete="new-password" placeholder="Минимум 6 символов">
            </label>
            <label class="field">
              <span>Повторите новый пароль *</span>
              <input name="new_password_confirm" type="password" required minlength="6"
                autocomplete="new-password" placeholder="Ещё раз">
            </label>
            <div class="form-actions field--full">
              <button type="submit" class="btn btn-ghost">Изменить пароль</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  `;

  const profileForm = document.getElementById("profile-form");
  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = profileForm.querySelector('button[type="submit"]');
    setButtonLoading(button, true);

    try {
      const data = await api("/auth/me", {
        method: "PUT",
        body: {
          full_name: formValue(profileForm, "full_name"),
          position: formValue(profileForm, "position"),
          phone: formValue(profileForm, "phone"),
        },
      });
      toast("Профиль обновлён");
      window.dispatchEvent(
        new CustomEvent("app:user-updated", { detail: data.user }),
      );
    } catch (error) {
      toast(error.message, "error");
      if (button.isConnected) setButtonLoading(button, false);
    }
  });

  const passwordForm = document.getElementById("password-form");
  passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = formValue(passwordForm, "current_password");
    const next = formValue(passwordForm, "new_password");
    const confirm = formValue(passwordForm, "new_password_confirm");

    if (next !== confirm) {
      toast("Новые пароли не совпадают", "error");
      passwordForm.elements.new_password_confirm.focus();
      return;
    }

    const button = passwordForm.querySelector('button[type="submit"]');
    setButtonLoading(button, true);

    try {
      await api("/auth/change-password", {
        method: "POST",
        body: {
          current_password: current,
          new_password: next,
        },
      });
      passwordForm.reset();
      toast("Пароль успешно изменён");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      if (button.isConnected) setButtonLoading(button, false);
    }
  });
}
