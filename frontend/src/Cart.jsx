import { useEffect, useState } from 'react'

export default function Cart() {
  const [items, setItems] = useState([])
  const [message, setMessage] = useState('Загрузка корзины…')

  useEffect(() => {
    async function loadCart() {
      try {
        const response = await fetch('/api/cart/')
        if (!response.ok) throw new Error()
        const data = await response.json()
        setItems(data)
        setMessage(data.length ? '' : 'Корзина пока пуста.')
      } catch {
        setMessage('Не удалось загрузить корзину. Обновите страницу.')
      }
    }

    loadCart()
  }, [])

  return (
    <>
      <h1>Корзина</h1>
      {message && <p>{message}</p>}
      {items.map(item => (
        <p key={item.id}>{item.title} — {item.quantity} шт.</p>
      ))}
      <a href="/">Перейти в каталог</a>
    </>
  )
}
