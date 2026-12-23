from django.contrib.auth.models import Group, Permission, User
from django.core.management.base import BaseCommand
from django.db import transaction


class Command(BaseCommand):
    help = 'Создать группы и учебные учётные записи сотрудников магазина'

    @transaction.atomic
    def handle(self, *args, **options):
        common = ['view_order', 'view_orderitem']
        roles = [
            ('admin', 'Администратор', common + [
                'view_book', 'add_book', 'change_book', 'change_order',
                'view_author', 'add_author', 'view_genre', 'add_genre',
                'view_publisher', 'add_publisher',
            ]),
            ('manager', 'Менеджер', common + ['change_order_status']),
        ]
        for username, name, permissions in roles:
            group, _ = Group.objects.get_or_create(name=name)
            group.permissions.set(Permission.objects.filter(
                content_type__app_label='shop', codename__in=permissions,
            ))
            if not User.objects.filter(username=username).exists():
                user = User.objects.create_user(username, is_staff=True)
                user.groups.add(group)
                self.stdout.write(f'Создан {username}. Задайте пароль через python manage.py changepassword {username}')
