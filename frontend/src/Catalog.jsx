import { useEffect, useState } from 'react'

function BookTable({ books }) {
  return (
    <table aria-label="Книги">
      <thead>
        <tr>
          <th>Название</th>
          <th>Автор</th>
          <th>Жанр</th>
          <th>Издательство</th>
          <th className="price">Цена</th>
          <th className="stock">Наличие</th>
        </tr>
      </thead>
      <tbody>
        {books.map(book => (
          <tr key={book.id}>
            <th scope="row">{book.title}</th>
            <td>{book.author}</td>
            <td>{book.genre}</td>
            <td>{book.publisher}</td>
            <td className="price">{Number(book.price).toLocaleString('ru-RU')} ₽</td>
            <td className="stock">{book.stock ? `${book.stock} шт.` : 'Нет в наличии'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function Catalog() {
  const [books, setBooks] = useState([])
  const [genres, setGenres] = useState([])
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('')
  const [ordering, setOrdering] = useState('title')
  const [message, setMessage] = useState('Загрузка книг…')

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ search: search.trim(), genre, ordering })

    async function loadBooks() {
      try {
        const response = await fetch(`/api/books/?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const data = await response.json()
        setBooks(data.books)
        setGenres(data.genres)
        setMessage(data.books.length ? '' : 'По вашему запросу книг не найдено.')
      } catch (error) {
        if (error.name !== 'AbortError') {
          setMessage('Не удалось загрузить книги. Обновите страницу.')
        }
      }
    }

    loadBooks()
    return () => controller.abort()
  }, [search, genre, ordering])

  function resetFilters() {
    setSearch('')
    setGenre('')
    setOrdering('title')
  }

  return (
    <>
      <div className="heading">
        <h1>Каталог книг</h1>
        {(search || genre || ordering !== 'title') && (
          <button onClick={resetFilters}>Сбросить</button>
        )}
      </div>
      <div className="filters">
        <label>
          Поиск
          <input
            type="search"
            placeholder="Название книги или автор"
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
        </label>
        <label>
          Жанр
          <select value={genre} onChange={event => setGenre(event.target.value)}>
            <option value="">Все жанры</option>
            {genres.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>
          Сортировка
          <select value={ordering} onChange={event => setOrdering(event.target.value)}>
            <option value="title">По названию (А–Я)</option>
            <option value="-title">По названию (Я–А)</option>
            <option value="price">Сначала дешевле</option>
            <option value="-price">Сначала дороже</option>
          </select>
        </label>
      </div>
      {message ? <p role="status">{message}</p> : <BookTable books={books} />}
    </>
  )
}
