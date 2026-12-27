"""Management command to poll the Dellivery TMS NDR feed (run via Render Cron Job)."""
from __future__ import annotations

from django.core.management.base import BaseCommand

from apps.shipments.services import upsert_ndr_event
from apps.tms.client import TMSClient, TMSClientError


class Command(BaseCommand):
    help = "Poll paginated NDR events from the configured TMS sandbox (30 req/min compliant)."

    def add_arguments(self, parser):
        parser.add_argument("--status", default="open", choices=["open", "closed"])
        parser.add_argument("--max-pages", type=int, default=5)

    def handle(self, *args, **options):
        status_filter = options["status"]
        max_pages = max(1, options["max_pages"])
        client = TMSClient()
        page = 1
        fetched = 0
        created = 0
        skipped = 0

        try:
            while page <= max_pages:
                data = client.fetch_ndr_page(status=status_filter, page=page, per_page=50)
                items = data.get("items") or data.get("data") or data.get("results") or []
                for item in items:
                    _, was_created = upsert_ndr_event(item, source="tms_poll")
                    fetched += 1
                    if was_created:
                        created += 1
                    else:
                        skipped += 1
                next_page = data.get("next_page")
                if not next_page:
                    break
                page = int(next_page)
        except TMSClientError as exc:
            self.stderr.write(self.style.ERROR(f"TMS poll stopped: {exc}"))
            return

        self.stdout.write(
            self.style.SUCCESS(
                f"TMS poll complete: fetched={fetched}, created={created}, skipped_existing={skipped}"
            )
        )
