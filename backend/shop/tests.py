from decimal import Decimal
from secrets import token_urlsafe

from django.contrib.auth.models import User
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from .models import Book, CartItem, Order
from .views import cart_data


class CartTests(SimpleTestCase):
    def test_empty_cart(self):
        self.assertEqual(cart_data([]), {'items': [], 'total': '0'})

    def test_total_with_multiple_copies(self):
        hobbit = Book(title='Хоббит', price=Decimal('790.00'))
        heart = Book(title='Собачье сердце', price=Decimal('460.00'))
        cart = cart_data([
            CartItem(book=hobbit, quantity=1),
            CartItem(book=heart, quantity=2),
        ])
        self.assertEqual(cart['items'][1]['amount'], '920.00')
        self.assertEqual(cart['total'], '1710.00')


class ShopAPITests(APITestCase):
    def test_search_by_author_and_sort_by_price(self):
        response = self.client.get('/api/books/', {'search': 'брэдбери', 'ordering': '-price'})
        self.assertEqual(response.status_code, 200)
        titles = [book['title'] for book in response.json()['books']]
        self.assertEqual(titles, ['Марсианские хроники', '451 градус по Фаренгейту'])

    def test_register_and_checkout(self):
        password = token_urlsafe()
        registration = self.client.post('/api/register/', {
            'username': 'reader', 'password1': password, 'password2': password,
        }, format='json')
        self.assertEqual(registration.status_code, 201)
        self.assertFalse(self.client.get('/api/session/').json()['isStaff'])

        book = self.client.get('/api/books/', {'search': 'Хоббит'}).json()['books'][0]
        added = self.client.post(f"/api/cart/add/{book['id']}/")
        self.assertEqual(added.status_code, 200)

        order = self.client.post('/api/orders/')
        self.assertEqual(order.status_code, 201)
        self.assertGreater(order.json()['order_id'], 0)
        self.assertEqual(self.client.get('/api/cart/').json()['items'], [])
        updated = self.client.get('/api/books/', {'search': 'Хоббит'}).json()['books'][0]
        self.assertEqual(updated['stock'], book['stock'] - 1)

class OrderCancellationTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create(username='cancel-reader')
        self.other = User.objects.create(username='other-reader')
        self.staff = User.objects.create(
            username='cancel-admin', is_staff=True, is_superuser=True
        )
        self.client.force_authenticate(user=self.customer)
        self.book = Book.objects.filter(stock__gte=2).first()
        self.initial_stock = self.book.stock

        for _ in range(2):
            response = self.client.post(f'/api/cart/add/{self.book.pk}/')
            self.assertEqual(response.status_code, 200)

        response = self.client.post('/api/orders/')
        self.assertEqual(response.status_code, 201)
        self.order = Order.objects.get(pk=response.json()['order_id'])
        self.url = f'/api/orders/{self.order.pk}/cancel/'
        self.manage_url = f'/api/orders/{self.order.pk}/'
        self.assert_stock(self.initial_stock - 2)

    def assert_stock(self, expected):
        self.book.refresh_from_db()
        self.assertEqual(self.book.stock, expected)

    def test_cancel_restores_stock_once_and_keeps_history(self):
        response = self.client.post(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['status'], Order.Status.CANCELLED)
        self.assert_stock(self.initial_stock)

        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.CANCELLED)
        self.assertEqual(self.order.items.count(), 1)
        history = self.client.get('/api/orders/my/').json()['orders']
        self.assertEqual(history[0]['id'], self.order.pk)
        self.assertEqual(history[0]['status'], Order.Status.CANCELLED)

        self.assertEqual(self.client.post(self.url).status_code, 400)
        self.assert_stock(self.initial_stock)

    def test_cannot_cancel_another_customers_order(self):
        self.client.force_authenticate(user=self.other)
        self.assertEqual(self.client.post(self.url).status_code, 404)
        self.assert_stock(self.initial_stock - 2)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.NEW)

    def test_cannot_cancel_processing_or_completed_order(self):
        for status in (Order.Status.PROCESSING, Order.Status.COMPLETED):
            with self.subTest(status=status):
                Order.objects.filter(pk=self.order.pk).update(status=status)
                self.assertEqual(self.client.post(self.url).status_code, 400)
                self.assert_stock(self.initial_stock - 2)

    def test_anonymous_cannot_cancel(self):
        self.client.force_authenticate(user=None)
        self.assertIn(self.client.post(self.url).status_code, (401, 403))
        self.assert_stock(self.initial_stock - 2)

    def test_staff_cancel_and_cannot_reopen(self):
        self.client.force_authenticate(user=self.staff)
        response = self.client.patch(
            self.manage_url, {'status': Order.Status.CANCELLED}, format='json'
        )
        self.assertEqual(response.status_code, 200)
        self.assert_stock(self.initial_stock)

        response = self.client.patch(
            self.manage_url, {'status': Order.Status.CANCELLED}, format='json'
        )
        self.assertEqual(response.status_code, 200)
        self.assert_stock(self.initial_stock)

        response = self.client.patch(
            self.manage_url, {'status': Order.Status.NEW}, format='json'
        )
        self.assertEqual(response.status_code, 400)
        self.assert_stock(self.initial_stock)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, Order.Status.CANCELLED)
