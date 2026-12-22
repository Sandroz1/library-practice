from django.contrib import admin
from django.urls import path

from shop import views

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/books/', views.book_list, name='book-list'),
    path('api/session/', views.session_info, name='session'),
    path('api/login/', views.login_view, name='login'),
    path('api/logout/', views.logout_view, name='logout'),
    path('api/cart/', views.cart_detail, name='cart'),
]
