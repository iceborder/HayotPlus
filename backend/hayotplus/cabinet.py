from django.utils.crypto import constant_time_compare, salted_hmac


def cabinet_session_stamp(request):
    session_key = request.session.session_key
    if not request.user.is_authenticated or not session_key:
        return ""
    material = f"{request.user.pk}:{session_key}"
    return salted_hmac("hayotplus.cabinet.session", material, algorithm="sha256").hexdigest()


def matches_cabinet_session(request, supplied):
    expected = cabinet_session_stamp(request)
    return bool(expected and constant_time_compare(supplied, expected))
