export function formatPrice(value) {
  return Number(value).toLocaleString('ru-RU') + ' ₽'
}

export async function apiRequest(url, method, csrfToken, body) {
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
    throw new Error('Нет доступа. Проверьте, под какой учётной записью вы вошли.')
  }
  if (response.status === 400) {
    const data = await response.json()
    if (data.sku) throw new Error('Проверьте артикул. Возможно, он уже занят.')
    throw new Error(data.detail || Object.values(data).flat()[0] || 'Проверьте поля формы.')
  }
  if (!response.ok) throw new Error('Не удалось выполнить запрос. Обновите страницу.')
  return response.json()
}
