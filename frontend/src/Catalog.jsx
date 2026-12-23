import { useEffect, useState } from "react";
import { apiRequest, formatPrice } from "./shop";
import { BookForm } from "./Admin";

function BookTable({ books, session, onEdit }) {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState(null);
  const showActions = session && (!session.isStaff || session.canEditBooks);

  async function addBook(book) {
    if (!session?.username) {
      window.location.assign("/login");
      return;
    }
    setPending(true);
    try {
      const data = await apiRequest(
        `/api/cart/add/${book.id}/`,
        "POST",
        session.csrfToken,
      );
      setNotice({ id: book.id, text: `В корзине — ${data.quantity} шт.` });
    } catch (error) {
      setNotice({ id: book.id, text: error.message, error: true });
    } finally {
      setPending(false);
    }
  }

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
          {showActions && <th className="buy" aria-label="Действия"></th>}
        </tr>
      </thead>
      <tbody>
        {books.map((book) => (
          <tr key={book.id}>
            <th scope="row">
              {book.title}
              <div className="notice">
                {notice?.id === book.id && (
                  <small className="notice__small" role={notice.error ? "alert" : "status"}>
                    {notice.text}
                  </small>
                )}
              </div>
            </th>
            <td>{book.author}</td>
            <td>{book.genre}</td>
            <td>{book.publisher}</td>
            <td className="price">{formatPrice(book.price)}</td>
            <td className={book.stock ? "stock" : "stock unavailable"}>
              {book.stock ? `${book.stock} шт.` : "Нет в наличии"}
            </td>
            {showActions && (
              <td className="buy">
                {session.canEditBooks && (
                  <button onClick={() => onEdit(book)}>Изменить</button>
                )}
                {!session.isStaff && book.stock > 0 && (
                  <button disabled={pending} onClick={() => addBook(book)}>
                    В корзину
                  </button>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Catalog({ session }) {
  const [books, setBooks] = useState([]);
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState(null);
  const [genres, setGenres] = useState([]);
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("");
  const [ordering, setOrdering] = useState("title");
  const [message, setMessage] = useState("Загрузка книг…");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      search: search.trim(),
      genre,
      ordering,
    });

    async function loadBooks() {
      try {
        const response = await fetch(`/api/books/?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        setBooks(data.books);
        setGenres(data.genres);
        setMessage(
          data.books.length ? "" : "По вашему запросу книг не найдено.",
        );
      } catch (error) {
        if (error.name !== "AbortError") {
          setMessage("Не удалось загрузить книги. Обновите страницу.");
        }
      }
    }

    loadBooks();
    return () => controller.abort();
  }, [search, genre, ordering, saved]);

  function resetFilters() {
    setSearch("");
    setGenre("");
    setOrdering("title");
  }

  return (
    <>
      <div className="heading">
        <h1>Каталог книг</h1>
        {session?.canAddBooks && (
          <button className="primary" onClick={() => setEditing({})}>Добавить книгу</button>
        )}
        {(search || genre || ordering !== "title") && (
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
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label>
          Жанр
          <select
            value={genre}
            onChange={(event) => setGenre(event.target.value)}
          >
            <option value="">Все жанры</option>
            {genres.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Сортировка
          <select
            value={ordering}
            onChange={(event) => setOrdering(event.target.value)}
          >
            <option value="title">По названию (А–Я)</option>
            <option value="-title">По названию (Я–А)</option>
            <option value="price">Сначала дешевле</option>
            <option value="-price">Сначала дороже</option>
          </select>
        </label>
      </div>
      {editing && (
        <BookForm book={editing} session={session} onClose={() => setEditing(null)}
          onSave={(book) => {
            setEditing(null);
            setSaved(book);
            if (!editing.id) resetFilters();
          }}
        />
      )}
      {saved && <p role="status">«{saved.title}» — изменения сохранены.</p>}
      {message ? (
        <p role="status">{message}</p>
      ) : (
        <BookTable books={books} session={session} onEdit={setEditing} />
      )}
    </>
  );
}
