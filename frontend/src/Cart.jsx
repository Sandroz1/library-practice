import { useEffect, useState } from "react";
import { apiRequest, formatPrice } from "./shop";

export default function Cart({ csrfToken }) {
  const [cart, setCart] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/cart/", "GET", csrfToken)
      .then(setCart)
      .catch((error) => setError(error.message));
  }, [csrfToken]);

  async function updateCart(url, method, body) {
    setPending(true);
    setError("");
    setRemoving(null);
    try {
      const data = await apiRequest(url, method, csrfToken, body);
      if (data.order_id) setOrderId(data.order_id);
      else setCart(data);
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  function changeQuantity(item, step) {
    updateCart(`/api/cart/${item.id}/`, "PATCH", {
      quantity: item.quantity + step,
    });
  }

  return (
    <>
      <div className="heading">
        <h1>Корзина</h1>
        <a href="/">Перейти в каталог</a>
      </div>
      {error && <p role="alert">{error}</p>}
      {!cart && !error && <p>Загрузка корзины…</p>}
      {orderId && (
        <p role="status">
          Заказ № {orderId} оформлен. <a href="/orders">Мои заказы</a>
        </p>
      )}
      {cart?.items.length === 0 && (
        <p>Корзина пуста. Добавьте книги в каталоге.</p>
      )}
      {cart && !orderId && cart.items.length > 0 && (
        <>
          <ul className="cart">
            {cart.items.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <small>{formatPrice(item.price)} за шт.</small>
                </div>
                <div className="quantity">
                  <button
                    aria-label={`Уменьшить количество «${item.title}»`}
                    disabled={pending || item.quantity === 1}
                    onClick={() => changeQuantity(item, -1)}
                  >
                    −
                  </button>
                  {item.quantity}
                  <button
                    aria-label={`Увеличить количество «${item.title}»`}
                    disabled={pending}
                    onClick={() => changeQuantity(item, 1)}
                  >
                    +
                  </button>
                </div>
                <strong className="amount">{formatPrice(item.amount)}</strong>
                <div className="remove">
                  {removing === item.id ? (
                    <>
                      Удалить?
                      <button
                        onClick={() =>
                          updateCart(`/api/cart/${item.id}/`, "DELETE")
                        }
                      >
                        Да
                      </button>
                      <button onClick={() => setRemoving(null)}>Отмена</button>
                    </>
                  ) : (
                    <button
                      disabled={pending}
                      onClick={() => setRemoving(item.id)}
                    >
                      Удалить
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="checkout">
            <strong>Итого {formatPrice(cart.total)}</strong>
            <button
              disabled={pending || removing !== null}
              onClick={() => updateCart("/api/orders/", "POST")}
            >
              Оформить заказ
            </button>
          </div>
        </>
      )}
    </>
  );
}
