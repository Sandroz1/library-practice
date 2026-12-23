import json
import re
from typing import Any, cast

from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.views.decorators.http import require_GET, require_POST
from rest_framework.decorators import api_view, permission_classes, renderer_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response

from .models import Author, Book, Cart, CartItem, Genre, Order, OrderItem, Publisher
from .serializers import BookSerializer, OrderSerializer

@require_GET
def session_info(request):
    user = request.user
    return JsonResponse({
        'username': user.get_username(),
        'isStaff': user.is_staff,
        'canAddBooks': user.is_staff and user.has_perm('shop.add_book'),
        'canEditBooks': user.is_staff and user.has_perm('shop.change_book'),
        'canViewOrders': user.is_staff and user.has_perm('shop.view_order'),
        'canEditOrders': user.is_staff and user.has_perm('shop.change_order'),
        'canChangeStatus': user.is_staff and user.has_perm('shop.change_order_status'),
        'csrfToken': get_token(request),
    })


def form_data(request):
    try:
        data = json.loads(request.body)
    except ValueError:
        return {}
    if not isinstance(data, dict) or not all(isinstance(value, str) for value in data.values()):
        return {}
    return data


@require_POST
def login_view(request):
    form = AuthenticationForm(request, data=form_data(request))
    if not form.is_valid():
        return JsonResponse({'detail': 'Неверный логин или пароль'}, status=400)
    login(request, form.get_user())
    return JsonResponse({'username': request.user.get_username()})


@require_POST
def register(request):
    if request.user.is_authenticated:
        return JsonResponse({'detail': 'Вы уже вошли в аккаунт.'}, status=400)

    form = UserCreationForm(data=form_data(request))
    if not form.is_valid():
        error = next(iter(form.errors.values()))[0]
        return JsonResponse({'detail': error}, status=400)
    if form.cleaned_data['username'].casefold() in ('admin', 'manager'):
        return JsonResponse({'detail': 'Этот логин занят.'}, status=400)

    user = form.save()
    login(request, user)
    return JsonResponse({'username': user.get_username()}, status=201)


@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({'username': ''})


class IsCustomer(IsAuthenticated):
    def has_permission(self, request, view):
        return super().has_permission(request, view) and not request.user.is_staff


def cart_items(user):
    return CartItem.objects.filter(cart__user=user).select_related('book').order_by('id')


def cart_data(positions):
    items = []
    total = 0
    for item in positions:
        amount = item.book.price * item.quantity
        total += amount
        items.append({
            'id': item.id,
            'book_id': item.book_id,
            'title': item.book.title,
            'price': str(item.book.price),
            'quantity': item.quantity,
            'amount': str(amount),
        })
    return {'items': items, 'total': str(total)}


def stock_error(book):
    message = f'Недостаточно книг в наличии. «{book.title}» — доступно {book.stock} шт.'
    return Response({'detail': message}, status=400)


@api_view(['GET'])
@renderer_classes([JSONRenderer])
@permission_classes([IsCustomer])
def cart_detail(request):
    return Response(cart_data(cart_items(request.user)))


@api_view(['POST'])
@renderer_classes([JSONRenderer])
@permission_classes([IsCustomer])
@transaction.atomic
def add_to_cart(request, book_id):
    book = get_object_or_404(Book, pk=book_id)
    item = cart_items(request.user).filter(book=book).first()
    quantity = item.quantity + 1 if item else 1
    if quantity > book.stock:
        return stock_error(book)

    if item:
        item.quantity = quantity
        item.save(update_fields=['quantity'])
    else:
        cart, _ = Cart.objects.get_or_create(user=request.user)
        CartItem.objects.create(cart=cart, book=book)
    return Response({'quantity': quantity, **cart_data(cart_items(request.user))})


@api_view(['PATCH', 'DELETE'])
@renderer_classes([JSONRenderer])
@permission_classes([IsCustomer])
@transaction.atomic
def cart_item(request, item_id):
    item = get_object_or_404(cart_items(request.user), pk=item_id)
    if request.method == 'DELETE':
        item.delete()
    else:
        quantity = request.data.get('quantity') if isinstance(request.data, dict) else None
        if type(quantity) is not int or quantity < 1:
            return Response({'detail': 'Укажите целое количество от 1.'}, status=400)
        # Если остаток снизился, покупатель всё равно может убирать по одной книге.
        if quantity > item.book.stock and quantity >= item.quantity:
            return stock_error(item.book)
        item.quantity = quantity
        item.save(update_fields=['quantity'])
    return Response(cart_data(cart_items(request.user)))


@api_view(['POST'])
@renderer_classes([JSONRenderer])
@permission_classes([IsCustomer])
@transaction.atomic
def create_order(request):
    items = list(cart_items(request.user))
    if not items:
        return Response({'detail': 'Корзина пуста. Добавьте книги в каталоге.'}, status=400)
    for item in items:
        if item.quantity > item.book.stock:
            return stock_error(item.book)

    order = Order.objects.create(user=request.user)
    for item in items:
        book = item.book
        OrderItem.objects.create(order=order, book=book, quantity=item.quantity, price=book.price)
        book.stock -= item.quantity
        book.save(update_fields=['stock'])
    cart_items(request.user).delete()
    return Response({'order_id': order.pk}, status=201)


@api_view(['GET'])
@renderer_classes([JSONRenderer])
def book_list(request):
    search = request.query_params.get('search', '').strip()
    genre = request.query_params.get('genre', '')
    ordering = request.query_params.get('ordering', 'title')

    if ordering not in ('title', '-title', 'price', '-price'):
        return Response({'detail': 'Неизвестный способ сортировки.'}, status=400)

    books = Book.objects.select_related('author', 'genre', 'publisher')
    if genre:
        books = books.filter(genre__name=genre)
    if search:
        # В SQLite icontains различает «Х» и «х». Экранируем запрос для iregex.
        pattern = re.escape(search)
        books = books.filter(Q(title__iregex=pattern) | Q(author__name__iregex=pattern))

    books = books.order_by(ordering, 'title', 'id')
    genres = Genre.objects.order_by('name').values_list('name', flat=True)
    return Response({
        'books': BookSerializer(books, many=True).data,
        'genres': list(genres),
        'authors': list(Author.objects.order_by('name').values_list('name', flat=True)),
        'publishers': list(Publisher.objects.order_by('name').values_list('name', flat=True)),
    })


@api_view(['POST'])
@permission_classes([IsAdminUser])
@transaction.atomic
def save_book(request, book_id=None):
    permission = 'shop.change_book' if book_id is not None else 'shop.add_book'

    if not request.user.has_perm(permission):
        raise PermissionDenied

    book = get_object_or_404(Book, pk=book_id) if book_id is not None else None

    form = BookSerializer(book, data=request.data)
    form.is_valid(raise_exception=True)

    data = cast(dict[str, Any], form.validated_data)

    author, _ = Author.objects.get_or_create(name=data['author'])
    genre, _ = Genre.objects.get_or_create(name=data['genre'])
    publisher, _ = Publisher.objects.get_or_create(name=data['publisher'])

    form.save(author=author, genre=genre, publisher=publisher)

    return Response(form.data, status=200 if book else 201)
@api_view(['GET'])
@permission_classes([IsAdminUser])
def orders(request):
    if not request.user.has_perms(['shop.view_order', 'shop.view_orderitem']):
        raise PermissionDenied
    orders = Order.objects.select_related('user').prefetch_related('items__book').order_by('-id')
    customers = []
    if request.user.has_perm('shop.change_order'):
        customers = User.objects.filter(is_staff=False).order_by('username').values('id', 'username')
    return Response({
        'orders': OrderSerializer(orders, many=True).data,
        'statuses': Order.Status.values,
        'customers': list(customers),
    })


@api_view(['PATCH'])
@permission_classes([IsAdminUser])
@transaction.atomic
def update_order(request, order_id):
    if not request.user.has_perms(['shop.view_order', 'shop.view_orderitem']):
        raise PermissionDenied
    if not isinstance(request.data, dict):
        return Response({'detail': 'Некорректные данные заказа.'}, status=400)
    if not request.user.has_perm('shop.change_order'):
        if not request.user.has_perm('shop.change_order_status') or set(request.data) != {'status'}:
            raise PermissionDenied
    order = get_object_or_404(Order.objects.select_for_update(), pk=order_id)
    form = OrderSerializer(order, data=request.data, partial=True)
    form.is_valid(raise_exception=True)
    data = cast(dict[str, Any], form.validated_data)
    if data.get('status') == Order.Status.CANCELLED and order.status != Order.Status.CANCELLED:
        if not order.cancel():
            return Response({'detail': 'Отменить можно только новый заказ.'}, status=400)
    form.save()
    return Response(form.data)


@api_view(['GET'])
@renderer_classes([JSONRenderer])
@permission_classes([IsCustomer])
def my_orders(request):
    orders = Order.objects.filter(
        user=request.user
    ).select_related('user').prefetch_related(
        'items__book'
    ).order_by('-id')

    return Response({
        'orders': OrderSerializer(orders, many=True).data
    })

@api_view(['POST'])
@renderer_classes([JSONRenderer])
@permission_classes([IsCustomer])
@transaction.atomic
def cancel_order(request, order_id):
    order = get_object_or_404(
        Order.objects.select_for_update(), pk=order_id, user=request.user
    )
    if not order.cancel():
        return Response({'detail': 'Отменить можно только новый заказ.'}, status=400)
    return Response(OrderSerializer(order).data)
