import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Catalog from "./Catalog";
import Cart from "./Cart";
import { Orders } from "./Admin";
import "./style.css";
import MyOrders from "./MyOrders";

function currentPage() {
  return window.location.pathname.replace(/\/$/, "") || "/";
}
const titles = {
  "/": "Каталог книг",
  "/login": "Вход",
  "/register": "Регистрация",
  "/cart": "Корзина",
  "/admin": "Заказы",
  "/orders": "Мои заказы",
};

function AuthForm({ page, onSubmit, error, pending }) {
  const register = page === "/register";
  return (
    <form
      className="login"
      action={register ? "/api/register/" : "/api/login/"}
      method="post"
      onSubmit={onSubmit}
    >
      <h1>{register ? "Регистрация" : "Вход"}</h1>
      {page === "/cart" && <p>Войдите, чтобы открыть корзину.</p>}
      <label>
        Логин
        <input name="username" autoComplete="username" required />
      </label>
      <label>
        Пароль
        <input
          name={register ? "password1" : "password"}
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
        />
        {register && <small>Минимум 8 символов, не только цифры.</small>}
      </label>
      {register && (
        <label>
          Повторите пароль
          <input
            name="password2"
            type="password"
            autoComplete="new-password"
            required
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={pending}>
        {register ? "Зарегистрироваться" : "Войти"}
      </button>
      {register ? (
        <p>
          Уже есть аккаунт? <a href="/login">Войти</a>
        </p>
      ) : (
        <p>
          Нет аккаунта? <a href="/register">Зарегистрироваться</a>
        </p>
      )}
    </form>
  );
}

function App() {
  const [page, setPage] = useState(currentPage);
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const username = session?.username;

  async function loadSession() {
    try {
      const response = await fetch("/api/session/");
      if (!response.ok) throw new Error();
      setSession(await response.json());
    } catch {
      setError("Не удалось проверить вход. Обновите страницу.");
    }
  }

  useEffect(() => {
    function restorePage(event) {
      if (event.persisted) loadSession();
      setPage(currentPage());
      setError("");
    }

    loadSession();
    window.addEventListener("pageshow", restorePage);
    window.addEventListener("popstate", restorePage);
    return () => {
      window.removeEventListener("pageshow", restorePage);
      window.removeEventListener("popstate", restorePage);
    };
  }, []);

  useEffect(() => {
    if (
      username &&
      (page === "/login" ||
        page === "/register" ||
        ((page === "/cart" || page === "/orders") && session.isStaff) ||
        (page === "/admin" && !session.canViewOrders))
    ) {
      window.history.replaceState(null, "", "/");
      setPage("/");
      return;
    }
    document.title = (titles[page] || titles["/"]) + " — Книжная полка";
  }, [page, session, username]);

  function navigate(event) {
    const link = event.target.closest("a");
    if (
      !link ||
      link.origin !== location.origin ||
      !titles[link.pathname] ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    if (page === link.pathname || pending) return;
    window.history.pushState(null, "", link.pathname);
    setPage(link.pathname);
    setError("");
    window.scrollTo(0, 0);
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError("");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": session.csrfToken,
        },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (response.ok) {
        await loadSession();
        if (page !== "/admin" || username) {
          window.history.replaceState(null, "", "/");
          setPage("/");
        }
        setPending(false);
        return;
      }
      if (response.status === 400) {
        const data = await response.json();
        setError(data.detail);
        if (form.elements.password) {
          form.elements.password.value = "";
          form.elements.password.focus();
        }
      } else {
        setError("Обновите страницу и попробуйте ещё раз.");
      }
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    }
    setPending(false);
  }

  const isCatalog = page === "/" || !titles[page];
  const needsLogin = !isCatalog && session && !username;
  return (
    <div onClick={navigate}>
      <header>
        <div className="menu">
          <a className="brand" href="/">
            Книжная полка
          </a>
          <nav>
            <a href="/" aria-current={page === "/" ? "page" : undefined}>
              Каталог
            </a>
            {session && !session.isStaff && (
              <a
                href="/cart"
                aria-current={page === "/cart" ? "page" : undefined}
              >
                Корзина
              </a>
            )}
            {username && !session.isStaff && (
              <a
                href="/orders"
                aria-current={page === "/orders" ? "page" : undefined}
              >
                Мои заказы
              </a>
            )}
            {session?.canViewOrders && (
              <a
                href="/admin"
                aria-current={page === "/admin" ? "page" : undefined}
              >
                Заказы
              </a>
            )}
            {username ? (
              <form action="/api/logout/" method="post" onSubmit={submit}>
                <span className="username">{username}</span>
                <button disabled={pending}>Выйти</button>
              </form>
            ) : (
              <>
                <a
                  href="/login"
                  aria-current={page === "/login" ? "page" : undefined}
                >
                  Войти
                </a>
                <a
                  href="/register"
                  aria-current={page === "/register" ? "page" : undefined}
                >
                  Регистрация
                </a>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>
        {error && !needsLogin && <p role="alert">{error}</p>}
        {isCatalog && session && <Catalog session={session} />}
        {page === "/admin" && session?.canViewOrders && (
          <Orders session={session} />
        )}
        {!isCatalog && !session && !error && <p>Загрузка…</p>}
        {needsLogin && (
          <AuthForm
            key={page}
            page={page}
            onSubmit={submit}
            error={error}
            pending={pending}
          />
        )}
        {username && !session.isStaff && page === "/cart" && (
          <Cart csrfToken={session.csrfToken} />
        )}
        {username && !session.isStaff && page === "/orders" && (
          <MyOrders csrfToken={session.csrfToken} />
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
