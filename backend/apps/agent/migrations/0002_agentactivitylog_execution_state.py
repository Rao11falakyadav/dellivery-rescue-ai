from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [("agent", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="agentactivitylog",
            name="execution_state",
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
    ]
