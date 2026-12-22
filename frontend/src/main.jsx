import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Catalog from './Catalog'
import Cart from './Cart'
import './style.css'

const page = window.location.pathname.replace(/\/$/, '') || '/'
const titles = { '/': 'Каталог книг', '/login': 'Вход', '/cart': 'Корзина' }
document.title = (titles[page] || 'Каталог книг') + ' — Книжная полка'

function Login({ onSubmit, error, pending }) {
  return (
    <form className="login" action="/api/login/" method="post" onSubmit={onSubmit}>
      <h1>Вход</h1>
      {page === '/cart' && <p>Войдите, чтобы открыть корзину.</p>}
      <label>
        Логин
        <input name="username" autoComplete="username" required />
      </label>
      <label>
        Пароль
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button disabled={pending}>Войти</button>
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
        if (page === '/login' && data.username) {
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
        window.location.replace('/')
        return
      }
      if (response.status === 400 && form.elements.password) {
        const data = await response.json()
        setError(data.detail)
        form.elements.password.value = ''
        form.elements.password.focus()
      } else {
        setError('Обновите страницу и попробуйте ещё раз.')
      }
    } catch {
      setError('Нет связи с сервером. Попробуйте ещё раз.')
    }
    setPending(false)
  }

  const isCatalog = page !== '/login' && page !== '/cart'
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
            <a href="/cart" aria-current={page === '/cart' ? 'page' : undefined}>Корзина</a>
            {username ? (
              <form action="/api/logout/" method="post" onSubmit={submit}>
                <span>{username}</span>
                <button disabled={pending}>Выйти</button>
              </form>
            ) : (
              <a href="/login" aria-current={page === '/login' ? 'page' : undefined}>Войти</a>
            )}
          </nav>
        </div>
      </header>
      <main>
        {error && !needsLogin && <p role="alert">{error}</p>}
        {isCatalog && <Catalog session={session} />}
        {!isCatalog && !session && !error && <p>Загрузка…</p>}
        {needsLogin && <Login onSubmit={submit} error={error} pending={pending} />}
        {username && page === '/cart' && <Cart csrfToken={session.csrfToken} />}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
