import { useEffect, useState } from "react";
import { apiRequest, formatPrice } from "./shop";

export default function MyOrders({ csrfToken }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/orders/my/", "GET", csrfToken)
      .then((data) => setOrders(data.orders))
      .catch((error) => setError(error.message));
  }, [csrfToken]);

  if (error) return <p role="alert">{error}</p>;
  if (!orders) return <p>Загрузка заказов…</p>;

  return (
    <>
      <div className="heading">
        <h1>Мои заказы</h1>
        <a href="/">Перейти в каталог</a>
      </div>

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
          </div>
        </section>
      ))}
    </>
  );
}
