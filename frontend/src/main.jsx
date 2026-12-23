import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Catalog from './Catalog'
import Cart from './Cart'
import { Orders } from './Admin'
import './style.css'

const page = window.location.pathname.replace(/\/$/, '') || '/'
const titles = { '/': 'Каталог книг', '/login': 'Вход', '/register': 'Регистрация', '/cart': 'Корзина', '/admin': 'Заказы' }
document.title = (titles[page] || 'Каталог книг') + ' — Книжная полка'

function AuthForm({ onSubmit, error, pending }) {
  const register = page === '/register'
  return (
    <form className="login" action={register ? '/api/register/' : '/api/login/'} method="post" onSubmit={onSubmit}>
      <h1>{register ? 'Регистрация' : 'Вход'}</h1>
      {page === '/cart' && <p>Войдите, чтобы открыть корзину.</p>}
      <label>
        Логин
        <input name="username" autoComplete="username" required />
      </label>
      <label>
        Пароль
        <input
          name={register ? 'password1' : 'password'}
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          required
        />
        {register && <small>Минимум 8 символов, не только цифры.</small>}
      </label>
      {register && (
        <label>
          Повторите пароль
          <input name="password2" type="password" autoComplete="new-password" required />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={pending}>{register ? 'Зарегистрироваться' : 'Войти'}</button>
      {register
        ? <p>Уже есть аккаунт? <a href="/login">Войти</a></p>
        : <p>Нет аккаунта? <a href="/register">Зарегистрироваться</a></p>}
    </form>
  )
}

function App() {
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const username = session?.username

  useEffect(() => {
    async function loadSession() {
      try {
        const response = await fetch('/api/session/')
        if (!response.ok) throw new Error()
        const data = await response.json()
        if ((data.username && (page === '/login' || page === '/register')) ||
            (data.isStaff && page === '/cart') ||
            (data.username && page === '/admin' && !data.canViewOrders)) {
          window.location.replace('/')
          return
        }
        setSession(data)
      } catch {
        setError('Не удалось проверить вход. Обновите страницу.')
      }
    }

    function restorePage(event) {
      if (event.persisted) window.location.reload()
    }

    loadSession()
    window.addEventListener('pageshow', restorePage)
    return () => window.removeEventListener('pageshow', restorePage)
  }, [])

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setPending(true)
    setError('')
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': session.csrfToken,
        },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
      if (response.ok) {
        window.location.replace(page === '/admin' && !username ? '/admin' : '/')
        return
      }
      if (response.status === 400) {
        const data = await response.json()
        setError(data.detail)
        if (form.elements.password) {
          form.elements.password.value = ''
          form.elements.password.focus()
        }
      } else {
        setError('Обновите страницу и попробуйте ещё раз.')
      }
    } catch {
      setError('Нет связи с сервером. Попробуйте ещё раз.')
    }
    setPending(false)
  }

  const isCatalog = page === '/' || !titles[page]
  const needsLogin = !isCatalog && session && !username
  return (
    <>
      <header>
        <div className="menu">
          <a className="brand" href="/">
            <img src="/book.svg" alt="" width="26" height="26" />
            Книжная полка
          </a>
          <nav>
            <a href="/" aria-current={page === '/' ? 'page' : undefined}>Каталог</a>
            {session && !session.isStaff && (
              <a href="/cart" aria-current={page === '/cart' ? 'page' : undefined}>Корзина</a>
            )}
            {session?.canViewOrders && (
              <a href="/admin" aria-current={page === '/admin' ? 'page' : undefined}>Заказы</a>
            )}
            {username ? (
              <form action="/api/logout/" method="post" onSubmit={submit}>
                <span>{username}</span>
                <button disabled={pending}>Выйти</button>
              </form>
            ) : (
              <>
                <a href="/login" aria-current={page === '/login' ? 'page' : undefined}>Войти</a>
                <a href="/register" aria-current={page === '/register' ? 'page' : undefined}>Регистрация</a>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>
        {error && !needsLogin && <p role="alert">{error}</p>}
        {isCatalog && <Catalog session={session} />}
        {page === '/admin' && session?.canViewOrders && <Orders session={session} />}
        {!isCatalog && !session && !error && <p>Загрузка…</p>}
        {needsLogin && <AuthForm onSubmit={submit} error={error} pending={pending} />}
        {username && page === '/cart' && <Cart csrfToken={session.csrfToken} />}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
