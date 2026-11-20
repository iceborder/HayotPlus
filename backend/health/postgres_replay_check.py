"""Run with manage.py test health.postgres_replay_check on a disposable PostgreSQL test DB."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.db import connection, connections
from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APIClient

from access.models import AuditEvent
from .models import Measurement


@skipUnless(connection.vendor == "postgresql", "Requires PostgreSQL transactions")
class ConcurrentReplay(SimpleTestCase):
    # Separate processes/connections must see committed setup data. The dedicated runner
    # drops its test database on exit, including immutable audit events.
    databases = {"default"}

    def test_parallel_submission(self):
        owner = get_user_model().objects.create_user(f"synthetic-replay-{uuid4().hex}")
        payload = {
            "client_id": str(uuid4()), "type": "weight", "value": "65.25",
            "unit": "kg", "measured_at": timezone.now().isoformat(),
        }
        ready = Barrier(2)

        def submit():
            try:
                client = APIClient()
                client.force_login(get_user_model().objects.get(pk=owner.pk))
                ready.wait(timeout=10)
                result = client.post("/api/v1/health/measurements/", payload, format="json")
                return result.status_code, result.json().get("id")
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            replies = [pool.submit(submit) for _ in range(2)]
            results = [job.result(timeout=30) for job in replies]

        self.assertCountEqual([code for code, _ in results], [200, 201])
        measurement = Measurement.objects.get(owner=owner)
        self.assertEqual({key for _, key in results}, {str(measurement.pk)})
        actions = AuditEvent.objects.filter(owner_id=owner.pk, object_id=str(measurement.pk))
        self.assertCountEqual(actions.values_list("action", flat=True), ["create", "replay"])
