export function formatPrice(value) {
  return Number(value).toLocaleString('ru-RU') + ' ₽'
}

export async function cartRequest(url, method, csrfToken, body) {
  let response
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': csrfToken },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Нет связи с сервером. Обновите страницу.')
  }
  if (response.status === 403) {
    throw new Error('Для работы с корзиной войдите под учётной записью покупателя.')
  }
  if (response.status === 400) {
    const data = await response.json()
    throw new Error(data.detail)
  }
  if (!response.ok) throw new Error('Не удалось выполнить запрос. Обновите страницу.')
  return response.json()
}
