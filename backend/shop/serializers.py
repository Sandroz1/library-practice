from rest_framework import serializers

from .models import Book, Order, OrderItem


class BookSerializer(serializers.ModelSerializer):
    author = serializers.CharField(max_length=150)
    genre = serializers.CharField(max_length=80)
    publisher = serializers.CharField(max_length=150)
    stock = serializers.IntegerField(min_value=0, max_value=2147483647)

    class Meta:
        model = Book
        fields = ['id', 'sku', 'title', 'author', 'genre', 'publisher', 'price', 'stock']


class OrderItemSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source='book.title')

    class Meta:
        model = OrderItem
        fields = ['title', 'quantity', 'price']


class OrderSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ['id', 'user', 'username', 'date', 'status', 'items']
