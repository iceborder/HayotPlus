from django.core.management.base import BaseCommand, CommandError

from notifications.reminders import release_due_batch


class Command(BaseCommand):
    help = "Release due in-app appointment reminders in one pass. External channels are not used."

    def add_arguments(self, parser):
        parser.add_argument("--batch-size", type=int, default=100)
        parser.add_argument("--quiet-if-idle", action="store_true", help="Omit the summary when no reminder was released.")

    def handle(self, *, batch_size, quiet_if_idle, **options):
        if not 1 <= batch_size <= 1000:
            raise CommandError("--batch-size must be between 1 and 1000.")
        candidates, released = release_due_batch(batch_size)
        if released or not quiet_if_idle:
            self.stdout.write(f"Appointment reminders: candidates={candidates} released={released}")
