from django.contrib import admin

from .models import Book, Order, OrderItem


admin.site.site_header = 'Книжная полка'
admin.site.site_title = 'Книжная полка'
admin.site.site_url = None


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ('title', 'sku', 'author', 'genre', 'publisher', 'price', 'stock')
    search_fields = ('sku', 'title')
    ordering = ('title',)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    fields = ('book', 'quantity', 'price')
    readonly_fields = fields
    extra = 0
    can_delete = False

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('book')


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    fields = ('user', 'date', 'status')
    list_display = ('__str__', 'user', 'date', 'status')
    ordering = ('-id',)
    list_filter = ('status',)
    inlines = [OrderItemInline]

    def has_change_permission(self, request, obj=None):
        return (
            super().has_change_permission(request, obj)
            or request.user.has_perm('shop.change_order_status')
        )

    def get_readonly_fields(self, request, obj=None):
        if request.user.has_perm('shop.change_order'):
            return ()
        return ('user', 'date')
