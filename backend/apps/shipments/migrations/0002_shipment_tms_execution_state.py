from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [("shipments", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="shipment",
            name="tms_execution_state",
            field=models.CharField(
                choices=[
                    ("pending", "Pending"),
                    ("simulated", "Simulated"),
                    ("submitted", "Submitted"),
                    ("confirmed", "Confirmed"),
                    ("failed", "Failed"),
                ],
                db_index=True,
                default="pending",
                max_length=16,
            ),
        ),
        migrations.AddField(
            model_name="shipment",
            name="tms_proposed_action",
            field=models.CharField(blank=True, default="", max_length=48),
        ),
    ]
