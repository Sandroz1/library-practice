import { useEffect, useState } from "react";
import { apiRequest, formatPrice } from "./shop";
import { BookForm } from "./Admin";

function BookTable({ books, session, onEdit }) {
  const [items, setItems] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const showActions = session && (!session.isStaff || session.canEditBooks);

  useEffect(() => {
    if (!session.username || session.isStaff) return;
    apiRequest("/api/cart/", "GET", session.csrfToken)
      .then(cart => setItems(cart.items))
      .catch(error => setError(error.message));
  }, [session]);

  async function updateCart(url, method, body) {
    setPending(true);
    setError("");
    try {
      const cart = await apiRequest(url, method, session.csrfToken, body);
      setItems(cart.items);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  function cartControls(book) {
    const item = items?.find(item => item.book_id === book.id);
    if (!item) {
      if (!book.stock) return null;
      return (
        <button disabled={!items || pending} onClick={() => updateCart(`/api/cart/add/${book.id}/`, "POST")}>
          В корзину
        </button>
      );
    }

    function changeQuantity(step) {
      const url = `/api/cart/${item.id}/`;
      const quantity = item.quantity + step;
      if (quantity > 0) {
        updateCart(url, "PATCH", { quantity });
      } else if (window.confirm(`Убрать «${book.title}» из корзины?`)) {
        updateCart(url, "DELETE");
      }
    }

    return (
      <div className="quantity">
        <button aria-label={`Уменьшить количество «${book.title}»`}
          disabled={pending} onClick={() => changeQuantity(-1)}>−</button>
        <span aria-live="polite">{item.quantity}</span>
        <button aria-label={`Увеличить количество «${book.title}»`}
          disabled={pending || item.quantity >= book.stock} onClick={() => changeQuantity(1)}>+</button>
      </div>
    );
  }

  return (
    <table aria-label="Книги">
      {error && <caption role="alert">{error}</caption>}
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
            <th scope="row">{book.title}</th>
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
                {!session.username && book.stock > 0 && <a className="primary" href="/login">В корзину</a>}
                {session.username && !session.isStaff && cartControls(book)}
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
  const [authors, setAuthors] = useState([]);
  const [publishers, setPublishers] = useState([]);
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
        setAuthors(data.authors);
        setPublishers(data.publishers);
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
        <BookForm book={editing} authors={authors} genres={genres} publishers={publishers}
          session={session} onClose={() => setEditing(null)}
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
        <BookTable key={session.username} books={books} session={session} onEdit={setEditing} />
      )}
    </>
  );
}
