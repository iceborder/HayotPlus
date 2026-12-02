from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from access.models import AuditEvent
from access.services import account_role
from appointments.models import Clinic


class Command(BaseCommand):
    help = "List clinics or grant and revoke clinic schedule access for an existing staff account."

    def add_arguments(self, parser):
        actions = parser.add_subparsers(dest="action", required=True)
        listing = actions.add_parser("list", help="List clinic identifiers, optionally for an existing account.")
        listing.add_argument("--username")
        for action in ("grant", "revoke"):
            credentials = actions.add_parser(action)
            credentials.add_argument("clinic_id", type=int)
            credentials.add_argument("username")

    def handle(self, *, action, **options):
        username = options.get("username")
        if action == "list":
            clinics = Clinic.objects.order_by("name", "pk")
            if username is not None:
                clinics = clinics.filter(staff=self.find_user(username))
            for clinic_id, name in clinics.values_list("pk", "name").iterator():
                self.stdout.write(f"{clinic_id}\t{name}")
            return
        self.change_membership(action, options["clinic_id"], username)

    @staticmethod
    def find_user(username, *, lock=False):
        users = get_user_model().objects.all()
        if lock:
            users = users.select_for_update()
        member = users.filter(username=username).first()
        if member is None:
            raise CommandError("Staff account does not exist.")
        return member

    @transaction.atomic
    def change_membership(self, action, clinic_id, username):
        member = self.find_user(username, lock=True)
        clinic = Clinic.objects.select_for_update().filter(pk=clinic_id).first()
        if clinic is None:
            raise CommandError("Clinic does not exist.")
        grant = action == "grant"
        if grant and account_role(member) != "clinic":
            raise CommandError("The account must be active and have only the clinic role.")
        if clinic.staff.filter(pk=member.pk).exists() == grant:
            self.stdout.write("Clinic access already matches the requested state.")
            return

        if grant:
            clinic.staff.add(member)
        else:
            clinic.staff.remove(member)
        # actor_id=0 identifies a system action. A local CLI does not authenticate a web account.
        AuditEvent.objects.create(
            actor_id=0, owner_id=member.pk, object_type="clinic_staff",
            object_id=str(clinic.pk), action="grant" if grant else "revoke",
        )
        self.stdout.write(self.style.SUCCESS("Clinic access granted." if grant else "Clinic access revoked."))
