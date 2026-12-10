import re

from django.core.management.base import BaseCommand, CommandError

from access.registration_bot import BotApiError, TelegramBotApi
from access.registration_webhook import webhook_bot, webhook_secret, webhook_url


class Command(BaseCommand):
    help = 'Connect the separate registration bot to the HTTPS presentation.'

    def add_arguments(self, parser):
        parser.add_argument('host', help='Public HTTPS hostname of the registration website')

    def handle(self, host, **options):
        if not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+', host):
            raise CommandError('Use the public hostname without a protocol, port, or path.')
        bot = webhook_bot()
        if bot is None:
            raise CommandError('Configure the username and token of a separate registration bot.')
        username, token = bot
        api = TelegramBotApi(token)
        target = webhook_url(host)
        try:
            if api.call('getMe').get('username', '').casefold() != username.casefold():
                raise CommandError('The registration token belongs to a different bot.')
            if not api.call('setWebhook', url=target, secret_token=webhook_secret(token),
                            max_connections=1, allowed_updates=['message']):
                raise CommandError('Telegram did not accept the registration webhook.')
            if api.call('getWebhookInfo').get('url') != target:
                raise CommandError('Telegram did not confirm the requested webhook URL.')
        except BotApiError:
            raise CommandError('Could not configure the registration webhook through Telegram.') from None
        self.stdout.write(self.style.SUCCESS(f'Registration webhook confirmed for {host}.'))
