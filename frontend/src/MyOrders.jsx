import { useEffect, useRef, useState } from "react";
import { apiRequest, formatPrice } from "./shop";

const statuses = ["Новый", "В обработке", "Выполнен", "Отменён"];

function total(order) {
  return formatPrice(
    order.items.reduce(
      (sum, item) => sum + item.quantity * Number(item.price),
      0,
    ),
  );
}

function OrderDetails({ order, pending, error, onCancel, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="customer-order-dialog"
      aria-labelledby="customer-order-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <div className="customer-order-details">
        <h2 id="customer-order-title">Заказ № {order.id}</h2>
        <div className="fields">
          <div>
            <label>Дата</label>
            <div>{order.date.split("-").reverse().join(".")}</div>
          </div>
          <div>
            <label>Статус</label>
            <div>
              <span className="order-status" data-status={order.status}>
                {order.status}
              </span>
            </div>
          </div>
        </div>
        {order.items.map((item, index) => (
          <div className="line" key={index}>
            <span>{item.title}</span>
            <span>{item.quantity} × {formatPrice(item.price)}</span>
          </div>
        ))}
        <strong>Итого {total(order)}</strong>
        {error && <p role="alert">{error}</p>}
        <div className="checkout">
          <button type="button" disabled={pending} onClick={onClose}>
            Закрыть
          </button>
          {order.status === "Новый" && (
            <button
              type="button"
              className="cancel-order"
              disabled={pending}
              onClick={() => onCancel(order.id)}
            >
              {pending ? "Отмена…" : "Отменить заказ"}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

export default function MyOrders({ csrfToken }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [pending, setPending] = useState(false);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    apiRequest("/api/orders/my/", "GET", csrfToken)
      .then((data) => setOrders(data.orders))
      .catch((error) => setError(error.message));
  }, [csrfToken]);

  async function cancelOrder(orderId) {
    if (pending || !window.confirm(`Отменить заказ № ${orderId}?`)) return;

    setPending(true);
    setCancelError("");
    try {
      const updated = await apiRequest(
        `/api/orders/${orderId}/cancel/`,
        "POST",
        csrfToken,
      );
      setOrders((current) =>
        current.map((order) => order.id === updated.id ? updated : order),
      );
    } catch (error) {
      setCancelError(error.message);
    } finally {
      setPending(false);
    }
  }

  if (error) return <p role="alert">{error}</p>;
  if (!orders) return <p>Загрузка заказов…</p>;

  const query = search.trim().replace(/^№\s*/, "");
  const filtered = orders.filter(
    (order) => (!status || order.status === status) &&
      String(order.id).includes(query),
  );
  const selectedOrder = orders.find((order) => order.id === selectedId);

  return (
    <>
      <div className="heading">
        <h1>Мои заказы</h1>
        <span>Найдено {filtered.length} из {orders.length}</span>
      </div>
      <div className="fields">
        <label>
          Поиск
          <input
            type="search"
            placeholder="Номер заказа"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label>
          Статус
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Все статусы</option>
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </div>
      {!orders.length && <p>У вас пока нет заказов. <a href="/">Перейти в каталог</a></p>}
      {orders.length > 0 && !filtered.length && <p>Заказы не найдены.</p>}
      {filtered.map((order) => (
        <button
          type="button"
          key={order.id}
          className="order customer-order-row"
          onClick={() => {
            setCancelError("");
            setSelectedId(order.id);
          }}
        >
          <strong>№ {order.id}</strong>
          <span>{order.date.split("-").reverse().join(".")}</span>
          <strong>{total(order)}</strong>
          <span className="order-status" data-status={order.status}>
            {order.status}
          </span>
          <span aria-hidden="true">›</span>
        </button>
      ))}
      {selectedOrder && (
        <OrderDetails
          order={selectedOrder}
          pending={pending}
          error={cancelError}
          onCancel={cancelOrder}
          onClose={() => setSelectedId(null)}
        />
      )}
    </>
  );
}
