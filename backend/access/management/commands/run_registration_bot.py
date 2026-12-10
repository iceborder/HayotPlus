import os
import re
from contextlib import contextmanager
from pathlib import Path
from time import monotonic, sleep

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from django.utils import timezone
from hayotplus.project_env import registration_bot_token

from access.models import RegistrationBotHeartbeat
from access.registration_bot import BotApiError, TelegramBotApi, process_update, purge_registration_data
from access.web_registration import registration_bot_username


@contextmanager
def poller_lock(username):
    if connection.vendor == 'postgresql':
        with connection.cursor() as cursor:
            cursor.execute('SELECT pg_try_advisory_lock(hashtextextended(%s, 0))',
                           [f'hayotplus-registration:{username.casefold()}'])
            if not cursor.fetchone()[0]:
                raise CommandError('A registration poller already owns this bot.')
            try:
                yield
            finally:
                cursor.execute('SELECT pg_advisory_unlock(hashtextextended(%s, 0))',
                               [f'hayotplus-registration:{username.casefold()}'])
        return
    database = Path(connection.settings_dict['NAME'])
    lock_path = database.with_name(f'{database.name}.registration-poller.lock')
    with lock_path.open('a+b') as lock:
        lock.seek(0)
        try:
            if os.name == 'nt':
                import msvcrt

                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise CommandError('A registration poller already owns this database.') from None
        yield


class Command(BaseCommand):
    help = 'Run the separate Telegram registration poller, or purge its expired data.'

    def add_arguments(self, parser):
        parser.add_argument('--purge-only', action='store_true')

    def handle(self, *args, **options):
        if options['purge_only']:
            purge_registration_data()
            return
        username = registration_bot_username()
        token = registration_bot_token()
        if (not username or not re.fullmatch(r'[0-9]+:[A-Za-z0-9_-]+', token)
                or token == settings.HAYOTPLUS_BOT_TOKEN):
            raise CommandError('Configure the username and token of a separate registration bot.')
        api = TelegramBotApi(token)
        try:
            with poller_lock(username):
                identity = api.call('getMe')
                if identity.get('username', '').casefold() != username.casefold():
                    raise CommandError('The registration token belongs to a different bot.')
                if api.call('getWebhookInfo').get('url'):
                    raise CommandError('Remove the registration bot webhook before starting polling.')
                self.stdout.write(f'Registration bot @{username} is polling.')
                self.poll(api, username)
        except KeyboardInterrupt:
            return
        except BotApiError:
            raise CommandError('Could not initialize the registration bot through Telegram.') from None

    def poll(self, api, username):
        offset = None
        last_purge = -float('inf')
        while True:
            if monotonic() - last_purge >= 300:
                purge_registration_data()
                last_purge = monotonic()
            try:
                options = {'timeout': 25, 'limit': 20, 'allowed_updates': ['message']}
                if offset is not None:
                    options['offset'] = offset
                updates = api.call('getUpdates', **options)
            except BotApiError as error:
                if error.status in {401, 403, 409}:
                    raise CommandError('Telegram rejected polling. Check the token, webhook and other pollers.') from None
                self.stderr.write('Registration bot polling interrupted. Retrying in 5 seconds.')
                sleep(5)
                continue
            RegistrationBotHeartbeat.objects.update_or_create(
                username=username.casefold(), defaults={'polled_at': timezone.now()},
            )
            for update in updates:
                process_update(api, username, update)
                offset = update['update_id'] + 1
            if not updates:
                # The offset was acknowledged. Reset it before Telegram can reseed update IDs.
                offset = None
