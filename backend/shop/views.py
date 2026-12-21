import re

from django.db.models import Q
from rest_framework.decorators import api_view, renderer_classes
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response

from .models import Book, Genre
from .serializers import BookSerializer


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
