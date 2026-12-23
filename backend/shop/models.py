from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.utils import timezone


class Author(models.Model):
    name = models.CharField('Имя автора', max_length=150, unique=True)

    class Meta:
        verbose_name = 'автор'
        verbose_name_plural = 'Авторы'

    def __str__(self):
        return self.name


class Genre(models.Model):
    name = models.CharField('Название', max_length=80, unique=True)

    class Meta:
        verbose_name = 'жанр'
        verbose_name_plural = 'Жанры'

    def __str__(self):
        return self.name


class Publisher(models.Model):
    name = models.CharField('Название', max_length=150, unique=True)

    class Meta:
        verbose_name = 'издательство'
        verbose_name_plural = 'Издательства'

    def __str__(self):
        return self.name


class Book(models.Model):
    sku = models.CharField('Артикул', max_length=30, unique=True)
    title = models.CharField('Название', max_length=200)
    author = models.ForeignKey(Author, on_delete=models.PROTECT, verbose_name='Автор')
    genre = models.ForeignKey(Genre, on_delete=models.PROTECT, verbose_name='Жанр')
    publisher = models.ForeignKey(Publisher, on_delete=models.PROTECT, verbose_name='Издательство')
    price = models.DecimalField('Цена, ₽', max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    stock = models.PositiveIntegerField('Остаток, шт.', default=0)

    class Meta:
        verbose_name = 'издание'
        verbose_name_plural = 'Книги'
        constraints = [
            models.CheckConstraint(condition=models.Q(price__gte=0), name='book_price_nonnegative'),
        ]

    def __str__(self):
        return self.title


class Cart(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)

    def __str__(self):
        return f'Корзина {self.user}'


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    book = models.ForeignKey(Book, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(default=1)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['cart', 'book'], name='unique_cart_book'),
            models.CheckConstraint(condition=models.Q(quantity__gt=0), name='cart_quantity_positive'),
        ]


class Order(models.Model):
    class Status(models.TextChoices):
        NEW = 'Новый', 'Новый'
        PROCESSING = 'В обработке', 'В обработке'
        COMPLETED = 'Выполнен', 'Выполнен'
        CANCELLED = 'Отменён', 'Отменён'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, verbose_name='Покупатель',
        limit_choices_to={'is_staff': False},
    )
    date = models.DateField('Дата', default=timezone.localdate)
    status = models.CharField('Статус', max_length=20, choices=Status.choices, default=Status.NEW)

    class Meta:
        verbose_name = 'заказ'
        verbose_name_plural = 'Заказы'
        permissions = [('change_order_status', 'Изменение статуса заказа')]

    def status_change_error(self, status):
        if self.status == self.Status.CANCELLED and status != self.Status.CANCELLED:
            return 'Отменённый заказ нельзя восстановить.'
        if status == self.Status.CANCELLED and (
            not self.pk or self.status not in (self.Status.NEW, self.Status.CANCELLED)
        ):
            return 'Отменить можно только новый заказ.'
        return None

    @transaction.atomic
    def cancel(self):
        # Условное обновление защищает от повторного возврата книг.
        changed = Order.objects.filter(pk=self.pk, status=self.Status.NEW).update(
            status=self.Status.CANCELLED
        )
        if not changed:
            return False

        positions = OrderItem.objects.filter(order=self).values_list('book_id', 'quantity')
        for book_id, quantity in positions:
            Book.objects.filter(pk=book_id).update(stock=models.F('stock') + quantity)

        self.status = self.Status.CANCELLED
        return True

    def __str__(self):
        return f'Заказ № {self.pk}'


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    book = models.ForeignKey(Book, on_delete=models.PROTECT, verbose_name='Книга')
    quantity = models.PositiveIntegerField('Количество')
    price = models.DecimalField('Цена за шт., ₽', max_digits=10, decimal_places=2)

    class Meta:
        verbose_name = 'позиция заказа'
        verbose_name_plural = 'Состав заказа'
        constraints = [
            models.UniqueConstraint(fields=['order', 'book'], name='unique_order_book'),
            models.CheckConstraint(condition=models.Q(quantity__gt=0), name='order_quantity_positive'),
            models.CheckConstraint(condition=models.Q(price__gte=0), name='order_price_nonnegative'),
        ]

    def __str__(self):
        return f'Артикул {self.book.sku}'
