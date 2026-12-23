from django.contrib import admin
from django.urls import path
from django.views.generic import RedirectView

from shop import views

urlpatterns = [
    path('', RedirectView.as_view(url='http://127.0.0.1:5173/')),
    path('admin/', admin.site.urls),
    path('api/books/', views.book_list, name='book-list'),
    path('api/books/add/', views.save_book),
    path('api/books/<int:book_id>/', views.save_book),
    path('api/orders/manage/', views.orders),
    path('api/orders/<int:order_id>/', views.update_order),
    path('api/session/', views.session_info, name='session'),
    path('api/login/', views.login_view, name='login'),
    path('api/register/', views.register, name='register'),
    path('api/logout/', views.logout_view, name='logout'),
    path('api/cart/', views.cart_detail, name='cart'),
    path('api/cart/add/<int:book_id>/', views.add_to_cart, name='add-to-cart'),
    path('api/cart/<int:item_id>/', views.cart_item, name='cart-item'),
    path('api/orders/', views.create_order, name='create-order'),
    path('api/orders/my/', views.my_orders, name='my-orders'),
    path('api/orders/<int:order_id>/cancel/', views.cancel_order, name='cancel-order'),
]
