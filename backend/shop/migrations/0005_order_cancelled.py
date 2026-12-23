from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('shop', '0004_catalog_labels'),
    ]

    operations = [
        migrations.AlterField(
            model_name='order',
            name='status',
            field=models.CharField(
                choices=[
                    ('Новый', 'Новый'),
                    ('В обработке', 'В обработке'),
                    ('Выполнен', 'Выполнен'),
                    ('Отменён', 'Отменён'),
                ],
                default='Новый',
                max_length=20,
                verbose_name='Статус',
            ),
        ),
    ]
