import unittest
from datetime import datetime, timedelta, timezone

import jwt
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_analytics_db
from app.main import app
from app.models import DashboardUser
from app.config import settings
from app.security import ALGORITHM, ISSUER

VALID_PASSWORD = "password123"


class AuthApiTest(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        self.session_factory = sessionmaker(
            bind=self.engine, autoflush=False, expire_on_commit=False
        )

        def override_db():
            with self.session_factory() as session:
                yield session

        app.dependency_overrides[get_analytics_db] = override_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.engine.dispose()

    def register(self, username: str = "admin", password: str = VALID_PASSWORD):
        return self.client.post(
            "/api/auth/register",
            json={"username": username, "password": password},
        )

    def login(self, username: str = "admin", password: str = VALID_PASSWORD):
        return self.client.post(
            "/api/auth/login",
            json={"username": username, "password": password},
        )

    def set_active(self, username: str, active: bool) -> None:
        with self.session_factory() as session:
            user = session.query(DashboardUser).filter_by(username=username).one()
            user.is_active = active
            session.commit()

    def test_registration_closes_after_first_account(self) -> None:
        self.assertTrue(
            self.client.get("/api/auth/registration-status").json()["open"]
        )
        self.register("admin")
        self.assertFalse(
            self.client.get("/api/auth/registration-status").json()["open"]
        )

    def test_register_returns_created_account(self) -> None:
        response = self.register(" Admin ")
        self.assertEqual(response.status_code, 201)
        body = response.json()
        self.assertEqual(body["username"], "admin")
        self.assertIn("id", body)
        self.assertIn("created_at", body)

    def test_register_rejects_duplicate_username_case_insensitively(self) -> None:
        self.assertEqual(self.register("admin").status_code, 201)
        response = self.register("ADMIN")
        self.assertEqual(response.status_code, 403)

    def test_register_rejects_second_account(self) -> None:
        self.assertEqual(self.register("admin").status_code, 201)
        response = self.register("another-admin")
        self.assertEqual(response.status_code, 403)

    def test_register_rejects_short_password(self) -> None:
        response = self.register(password="short")
        self.assertEqual(response.status_code, 422)

    def test_register_rejects_password_over_bcrypt_limit(self) -> None:
        response = self.register(password="x" * 73)
        self.assertEqual(response.status_code, 422)

    def test_register_rejects_invalid_username(self) -> None:
        response = self.register(username="bad name!")
        self.assertEqual(response.status_code, 422)

    def test_login_returns_token_and_user(self) -> None:
        self.register()
        response = self.login()
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["token_type"], "bearer")
        self.assertGreater(body["expires_in"], 0)
        self.assertEqual(body["user"]["username"], "admin")
        self.assertTrue(body["access_token"])

    def test_login_rejects_wrong_password(self) -> None:
        self.register()
        response = self.login(password="wrong-password")
        self.assertEqual(response.status_code, 401)

    def test_login_rejects_unknown_user(self) -> None:
        response = self.login(username="missing")
        self.assertEqual(response.status_code, 401)

    def test_me_requires_token(self) -> None:
        response = self.client.get("/api/auth/me")
        self.assertEqual(response.status_code, 401)

    def test_me_returns_current_account(self) -> None:
        self.register()
        token = self.login().json()["access_token"]
        response = self.client.get(
            "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["username"], "admin")

    def test_me_rejects_invalid_token(self) -> None:
        response = self.client.get(
            "/api/auth/me", headers={"Authorization": "Bearer not-a-token"}
        )
        self.assertEqual(response.status_code, 401)

    def test_me_rejects_expired_token(self) -> None:
        now = datetime.now(timezone.utc)
        token = jwt.encode(
            {
                "sub": "1",
                "username": "admin",
                "iss": ISSUER,
                "iat": now - timedelta(hours=2),
                "exp": now - timedelta(hours=1),
            },
            settings.analytics_secret_key,
            algorithm=ALGORITHM,
        )
        response = self.client.get(
            "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
        )
        self.assertEqual(response.status_code, 401)

    def test_inactive_account_cannot_login_or_use_token(self) -> None:
        self.register()
        token = self.login().json()["access_token"]
        self.set_active("admin", False)

        self.assertEqual(self.login().status_code, 401)
        response = self.client.get(
            "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
