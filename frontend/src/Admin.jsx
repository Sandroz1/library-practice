import { useEffect, useRef, useState } from "react";
import { apiRequest, formatPrice } from "./shop";

function Editor({ title, url, method, session, onSave, onClose, children }) {
  const dialog = useRef(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    try {
      onSave(await apiRequest(url, method, session.csrfToken, data));
    } catch (error) {
      setError(error.message);
      setPending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="editor-title"
      onCancel={(event) => {
        if (pending) event.preventDefault();
        else onClose();
      }}
    >
      <form onSubmit={submit}>
        <h2 id="editor-title">{title}</h2>
        {children}
        {error && <p role="alert">{error}</p>}
        <div className="checkout">
          <button type="button" disabled={pending} onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={pending}>
            Сохранить
          </button>
        </div>
      </form>
    </dialog>
  );
}

function BookField({ label, name, value, options, maxLength = 150 }) {
  const [draft, setDraft] = useState(value || "");
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  function selectOption(option) {
    setDraft(option);
    setOpen(false);
    inputRef.current.focus();
  }

  return (
    <div
      className="book-field"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          inputRef.current.focus();
        }
      }}
    >
      <label htmlFor={name}>{label}</label>

      <div className="book-field-control">
        <input
          ref={inputRef}
          id={name}
          name={name}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={label}
          maxLength={maxLength}
          required
        />

        <button
          type="button"
          aria-label={`Открыть список: ${label}`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "▴" : "▾"}
        </button>
      </div>

      {open && (
        <div className="book-field-options">
          <button type="button" onClick={() => selectOption("")}>
            + Ввести вручную
          </button>

          {options.map((option) => (
            <button
              type="button"
              key={option}
              className={draft === option ? "selected" : ""}
              onClick={() => selectOption(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BookForm({ book, authors, genres, publishers, ...props }) {
  return (
    <Editor
      {...props}
      title={book.id ? "Изменить книгу" : "Добавить книгу"}
      url={book.id ? `/api/books/${book.id}/` : "/api/books/add/"}
      method="POST"
    >
      <label>
        Название
        <input
          name="title"
          defaultValue={book.title}
          maxLength={200}
          required
        />
      </label>
      <div className="fields">
        <label>
          Артикул
          <input name="sku" defaultValue={book.sku} maxLength={30} required />
        </label>
        <BookField
          label="Автор"
          name="author"
          value={book.author}
          options={authors}
        />
        <BookField
          label="Жанр"
          name="genre"
          value={book.genre}
          options={genres}
          maxLength={80}
        />
        <BookField
          label="Издательство"
          name="publisher"
          value={book.publisher}
          options={publishers}
        />
        <label>
          Цена, ₽
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            defaultValue={book.price}
            required
          />
        </label>
        <label>
          Остаток, шт.
          <input
            name="stock"
            type="number"
            min="0"
            defaultValue={book.stock ?? 0}
            required
          />
        </label>
      </div>
    </Editor>
  );
}

function total(order) {
  return formatPrice(
    order.items.reduce(
      (sum, item) => sum + item.quantity * Number(item.price),
      0,
    ),
  );
}

export function Orders({ session }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [order, setOrder] = useState(null);

  useEffect(() => {
    apiRequest("/api/orders/manage/", "GET", session.csrfToken)
      .then(setData)
      .catch((error) => setError(error.message));
  }, [session.csrfToken]);

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p>Загрузка заказов…</p>;

  const query = search.trim().toLowerCase().replace(/^№\s*/, "");
  const orders = data.orders.filter(
    (item) =>
      (!status || item.status === status) &&
      (String(item.id).includes(query) ||
        item.username.toLowerCase().includes(query)),
  );

  function saveOrder(updated) {
    setData({
      ...data,
      orders: data.orders.map((item) =>
        item.id === updated.id ? updated : item,
      ),
    });
    setOrder(null);
  }

  return (
    <>
      <div className="heading">
        <h1>Заказы</h1>
        <span>
          Найдено {orders.length} из {data.orders.length}
        </span>
      </div>
      <div className="fields">
        <label>
          Поиск
          <input
            type="search"
            placeholder="Номер заказа или логин"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label>
          Статус
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Все статусы</option>
            {data.statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {!orders.length && <p>Заказы не найдены.</p>}
      {orders.map((item) => (
        <button key={item.id} className="order" onClick={() => setOrder(item)}>
          <strong>№ {item.id}</strong>
          <span>{item.date.split("-").reverse().join(".")}</span>
          <span>{item.username}</span>
          <strong>{total(item)}</strong>
          <span className="order-status" data-status={item.status}>
            {item.status}
          </span>
          <span aria-hidden="true">›</span>
        </button>
      ))}
      {order && (
        <Editor
          title={`Заказ № ${order.id}`}
          session={session}
          url={`/api/orders/${order.id}/`}
          method="PATCH"
          onSave={saveOrder}
          onClose={() => setOrder(null)}
        >
          <div className="fields">
            <label>
              Покупатель
              {session.canEditOrders ? (
                <select name="user" defaultValue={order.user}>
                  {data.customers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.username}
                    </option>
                  ))}
                </select>
              ) : (
                <small>{order.username}</small>
              )}
            </label>
            <label>
              Дата
              <input
                type="date"
                name="date"
                defaultValue={order.date}
                disabled={!session.canEditOrders}
                required
              />
            </label>
          </div>
          {order.items.map((item, index) => (
            <div className="line" key={index}>
              <span>{item.title}</span>
              <span>
                {item.quantity} × {formatPrice(item.price)}
              </span>
            </div>
          ))}
          <strong>Итого {total(order)}</strong>
          <label>
            Статус
            <select
              name="status"
              defaultValue={order.status}
              disabled={!session.canEditOrders && !session.canChangeStatus}
            >
              {data.statuses.filter((value) => {
                if (order.status === "Отменён") return value === "Отменён";
                return value !== "Отменён" || order.status === "Новый";
              }).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </Editor>
      )}
    </>
  );
}
