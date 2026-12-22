from decimal import Decimal
from secrets import token_urlsafe

from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from .models import Book, CartItem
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
