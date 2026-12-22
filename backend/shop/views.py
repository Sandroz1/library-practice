import json
import re

from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.db.models import Q
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.http import require_GET, require_POST
from rest_framework.decorators import api_view, permission_classes, renderer_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response

from .models import Book, CartItem, Genre
from .serializers import BookSerializer


@require_GET
def session_info(request):
    return JsonResponse({
        'username': request.user.get_username(),
        'csrfToken': get_token(request),
    })


@require_POST
def login_view(request):
    try:
        data = json.loads(request.body)
    except ValueError:
        return JsonResponse({'detail': 'Некорректный формат данных'}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({'detail': 'Укажите логин и пароль'}, status=400)

    form = AuthenticationForm(request, data=data)
    if not form.is_valid():
        return JsonResponse({'detail': 'Неверный логин или пароль'}, status=400)
    login(request, form.get_user())
    return JsonResponse({'username': request.user.get_username()})


@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({'username': ''})


@api_view(['GET'])
@renderer_classes([JSONRenderer])
@permission_classes([IsAuthenticated])
def cart_detail(request):
    items = CartItem.objects.filter(cart__user=request.user).select_related('book')
    return Response([
        {'id': item.id, 'title': item.book.title, 'quantity': item.quantity} for item in items
    ])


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
    })
