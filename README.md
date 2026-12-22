# Книжная полка

Учебный книжный магазин на React, Vite, Django REST Framework и SQLite.

В каталоге можно искать книги по названию и автору, выбирать жанр и сортировать по названию или цене. После входа покупатель может добавить книги в корзину, изменить количество и подтвердить удаление позиции.

При оформлении магазин проверяет остатки. Если книг не хватает, корзина сохраняется. После успешной покупки сайт показывает номер заказа, списывает книги и очищает корзину.

Администратор добавляет и редактирует книги, просматривает и изменяет заказы. Менеджер видит состав заказов и меняет только статус.

## Первый запуск

Проект проверен на Windows с Python 3.14 и Node.js 24. Команды выполняются в PowerShell из папки проекта.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe backend\manage.py migrate
.\.venv\Scripts\python.exe backend\manage.py setup_staff
npm.cmd --prefix frontend ci
```

Миграции создадут базу `backend/db.sqlite3` и перенесут заказы из [исходной таблицы](source_orders.csv). Команда `setup_staff` создаст группы и учётные записи сотрудников.

Задайте пароли покупателю и сотрудникам. При вводе пароля символы не отображаются.

```powershell
.\.venv\Scripts\python.exe backend\manage.py changepassword anna
.\.venv\Scripts\python.exe backend\manage.py changepassword admin
.\.venv\Scripts\python.exe backend\manage.py changepassword manager
```

## Запуск магазина

В первом терминале запустите Django.

```powershell
.\.venv\Scripts\python.exe backend\manage.py runserver
```

Во втором терминале запустите React.

```powershell
npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --strictPort
```

Откройте [магазин](http://127.0.0.1:5173/) и войдите как `anna`. Оформите заказ и запомните его номер. В приватном окне откройте [панель Django](http://127.0.0.1:8000/admin/) под логином `admin` или `manager` и найдите этот номер в разделе «Заказы».

## Тесты

```powershell
.\.venv\Scripts\python.exe backend\manage.py test shop
```

Два модульных теста проверяют пустую корзину и расчёт суммы. Два теста по принципу «чёрного ящика» проверяют через API поиск с сортировкой и оформление заказа. Django создаёт отдельную тестовую базу.

## Материалы

[Техническое задание](requirements.md) · [ER-диаграмма](docs/er-diagram.png) · [Блок-схемы](docs/flowcharts) · [Скриншоты](docs/screenshots)
