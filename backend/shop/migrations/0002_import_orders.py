import csv
from datetime import date
from decimal import Decimal
from pathlib import Path

from django.contrib.auth.hashers import make_password
from django.db import migrations


def split_values(value):
    return [part.strip() for part in value.split('|')]


def import_orders(apps, schema_editor):
    db = schema_editor.connection.alias
    users = apps.get_model('auth', 'User').objects.using(db)
    authors = apps.get_model('shop', 'Author').objects.using(db)
    genres = apps.get_model('shop', 'Genre').objects.using(db)
    publishers = apps.get_model('shop', 'Publisher').objects.using(db)
    books = apps.get_model('shop', 'Book').objects.using(db)
    orders = apps.get_model('shop', 'Order').objects.using(db)
    items = apps.get_model('shop', 'OrderItem').objects.using(db)

    source = Path(__file__).resolve().parents[3] / 'source_orders.csv'
    with source.open(encoding='utf-8-sig', newline='') as file:
        for row in csv.DictReader(file, delimiter=';'):
            first_name, _, last_name = row['Покупатель'].strip().partition(' ')
            user, _ = users.get_or_create(
                username=row['Логин'].strip(),
                defaults={
                    'first_name': first_name,
                    'last_name': last_name,
                    'password': make_password(None),
                },
            )
            order = orders.create(
                id=int(row['Номер заказа']),
                user=user,
                date=date.fromisoformat(row['Дата заказа']),
                status=row['Статус'].strip(),
            )

            # В каждом столбце книги идут в одном порядке.
            positions = zip(
                split_values(row['Артикулы']),
                split_values(row['Книги']),
                split_values(row['Авторы']),
                split_values(row['Жанры']),
                split_values(row['Издательства']),
                split_values(row['Цена за шт., руб.']),
                split_values(row['Кол-во, шт.']),
                split_values(row['Остаток, шт.']),
                strict=True,
            )
            for sku, title, author_name, genre_name, publisher_name, price, quantity, stock in positions:
                author, _ = authors.get_or_create(name=author_name)
                genre, _ = genres.get_or_create(name=genre_name)
                publisher, _ = publishers.get_or_create(name=publisher_name)
                # В остатках уже учтены все заказы из файла.
                book, _ = books.get_or_create(
                    sku=sku,
                    defaults={
                        'title': title,
                        'author': author,
                        'genre': genre,
                        'publisher': publisher,
                        'price': Decimal(price),
                        'stock': int(stock),
                    },
                )
                items.create(order=order, book=book, quantity=int(quantity), price=Decimal(price))


class Migration(migrations.Migration):
    dependencies = [
        ('shop', '0001_initial'),
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        migrations.RunPython(import_orders),
    ]
