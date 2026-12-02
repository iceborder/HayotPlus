from django.utils.crypto import salted_hmac


def offline_account_stamp(user):
    return salted_hmac("hayotplus.offline.appointments", str(user.pk), algorithm="sha256").hexdigest()
