import { useEffect, useState } from "react";
import { apiRequest, formatPrice } from "./shop";

export default function MyOrders({ csrfToken }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(null);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    apiRequest("/api/orders/my/", "GET", csrfToken)
      .then((data) => setOrders(data.orders))
      .catch((error) => setError(error.message));
  }, [csrfToken]);

  async function cancelOrder(orderId) {
    if (pending !== null || !window.confirm(`Отменить заказ № ${orderId}?`)) return;

    setPending(orderId);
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
      setPending(null);
    }
  }

  if (error) return <p role="alert">{error}</p>;
  if (!orders) return <p>Загрузка заказов…</p>;

  return (
    <>
      <div className="heading">
        <h1>Мои заказы</h1>
        <a href="/">Перейти в каталог</a>
      </div>

      {cancelError && <p role="alert">{cancelError}</p>}
      {orders.length === 0 && <p>У вас пока нет заказов.</p>}

      {orders.map((order) => (
        <section className="customer-order" key={order.id}>
          <div className="heading">
            <strong>Заказ № {order.id}</strong>
            <span className="order-status" data-status={order.status}>
              {order.status}
            </span> 
          </div>

          <small>{order.date.split("-").reverse().join(".")}</small>

          {order.items.map((item, index) => (
            <div className="line" key={index}>
              <span>{item.title}</span>
              <span>
                {item.quantity} × {formatPrice(item.price)}
              </span>
            </div>
          ))}

          <div className="checkout">
            <strong>
              Итого{" "}
              {formatPrice(
                order.items.reduce(
                  (sum, item) => sum + item.quantity * Number(item.price),
                  0,
                ),
              )}
            </strong>
            {order.status === "Новый" && (
              <button
                type="button"
                className="cancel-order"
                disabled={pending !== null}
                onClick={() => cancelOrder(order.id)}
              >
                {pending === order.id ? "Отмена…" : "Отменить заказ"}
              </button>
            )}
          </div>
        </section>
      ))}
    </>
  );
}
