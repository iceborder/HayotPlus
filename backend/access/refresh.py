from datetime import datetime, timezone
from uuid import UUID

from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView, TokenViewBase

from .models import RevokedRefresh
from .services import record_access
from .staff_auth import requires_staff_totp
from .views import StrictSerializer


def lock_token_owner(token):
    user = get_user_model().objects.select_for_update().filter(pk=token["user_id"], is_active=True).first()
    if user is None:
        raise AuthenticationFailed()
    return user


class LocalRefreshSerializer(TokenRefreshSerializer):
    @transaction.atomic
    def validate(self, attrs):
        token = RefreshToken(attrs["refresh"])
        user = lock_token_owner(token)
        if requires_staff_totp(user):
            raise InvalidToken()
        if RevokedRefresh.objects.filter(jti=UUID(token["jti"])).exists():
            raise InvalidToken()
        return super().validate(attrs)


class LocalRefreshView(TokenRefreshView):
    serializer_class = LocalRefreshSerializer


class RevokeInput(StrictSerializer):
    refresh = serializers.CharField(max_length=4096, write_only=True)


class RevokeRefreshView(TokenViewBase):
    serializer_class = RevokeInput

    @transaction.atomic
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            token = RefreshToken(serializer.validated_data["refresh"])
        except TokenError as exc:
            raise InvalidToken() from exc
        user = lock_token_owner(token)
        _, created = RevokedRefresh.objects.get_or_create(
            jti=UUID(token["jti"]), defaults={"expires_at": datetime.fromtimestamp(token["exp"], tz=timezone.utc)},
        )
        if created:
            record_access(actor=user, owner_id=user.pk, action="revoke", object_type="refresh_session")
        return Response(status=204)
