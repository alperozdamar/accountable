"""Who is calling: the Supabase token, checked on every request (decisions 13 and 14, R65, R83)."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request

from . import config

TEST_TOKEN_PREFIX = "test:"
# Supabase signs with an asymmetric key it publishes, so the backend needs no secret.
SIGNING_ALGORITHMS = ["ES256", "RS256"]
AUDIENCE = "authenticated"

# Given a token, returns the public key that should have signed it.
SigningKeyFinder = Callable[[str], Any]


@dataclass(frozen=True)
class User:
    id: str
    email: str


def sign_in_required() -> HTTPException:
    return HTTPException(401, "Sign in to continue", headers={"WWW-Authenticate": "Bearer"})


def supabase_key_finder(supabase_url: str) -> SigningKeyFinder:
    """Looks keys up in Supabase's published set. The client caches them, so most requests cost no network call."""
    client = jwt.PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json")
    return lambda token: client.get_signing_key_from_jwt(token).key


class TokenVerifier:
    def __init__(self, supabase_url: str | None, find_signing_key: SigningKeyFinder | None = None) -> None:
        self.issuer = f"{supabase_url}/auth/v1" if supabase_url else None
        self.find_signing_key = find_signing_key or (supabase_key_finder(supabase_url) if supabase_url else None)

    def verify(self, token: str) -> User | None:
        if self.issuer is None or self.find_signing_key is None:
            return None
        try:
            claims = jwt.decode(
                token,
                self.find_signing_key(token),
                algorithms=SIGNING_ALGORITHMS,
                audience=AUDIENCE,
                issuer=self.issuer,
                options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWTError:
            return None
        email = claims.get("email")
        return User(id=claims["sub"], email=email) if isinstance(email, str) and email else None


def _bearer_token(request: Request) -> str | None:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" and token.strip() else None


def _test_user(token: str) -> User | None:
    email = token.removeprefix(TEST_TOKEN_PREFIX)
    return User(id=f"test-user:{email}", email=email) if email else None


def current_user(request: Request) -> User:
    token = _bearer_token(request)
    user = None
    if token is not None:
        if token.startswith(TEST_TOKEN_PREFIX) and config.test_auth_enabled():
            user = _test_user(token)
        else:
            user = request.app.state.verifier.verify(token)
    if user is None:
        raise sign_in_required()
    return user


# A route's signed-in user: `user: CurrentUser`.
CurrentUser = Annotated[User, Depends(current_user)]
