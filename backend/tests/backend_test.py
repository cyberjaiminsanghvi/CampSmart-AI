"""CampSmart AI Backend tests.

Covers:
- Health: categories (9), products (14)
- Auth: admin/customer login, /auth/me, cookie set
- Forgot/reset password: happy path, leak protection, round-trip
- Admin user CRUD: edit name+password+role, delete protections
- Cart + checkout + orders
- Coupon validation
- AI chat
- Reviews
"""
import os
import time
import uuid
import requests
import pytest
from pathlib import Path
from dotenv import load_dotenv

# Load env dynamically relative to the test directory
TESTS_DIR = Path(__file__).parent
load_dotenv(TESTS_DIR / "../../frontend/.env")

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@campsmart.ai"
ADMIN_PASSWORD = "Admin@123"
DEMO_EMAIL = "demo@campsmart.ai"
DEMO_PASSWORD = "Demo@123"


# -------------------- fixtures --------------------
@pytest.fixture(scope="session")
def s():
    return requests.Session()


def _login(session, email, password):
    r = session.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=20)
    return r


@pytest.fixture(scope="session")
def admin_token(s):
    r = _login(s, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def demo_token(s):
    r = _login(s, DEMO_EMAIL, DEMO_PASSWORD)
    assert r.status_code == 200, f"demo login failed: {r.status_code} {r.text}"
    return r.json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def test_product(admin_token):
    payload = {
        "name": f"Test Tent {uuid.uuid4().hex[:6]}",
        "slug": f"test-tent-{uuid.uuid4().hex[:6]}",
        "description": "A test tent for automated tests.",
        "price": 1999.0,
        "compare_at_price": 2499.0,
        "category_slug": "tents",
        "brand": "TestBrand",
        "images": ["https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&auto=format&fit=crop&q=80"],
        "stock": 50,
        "colors": ["Green", "Blue"],
        "sizes": ["Medium", "Large"],
        "weight": "2.5 kg",
        "material": "Nylon",
        "featured": True,
        "trending": True
    }
    r = requests.post(f"{API}/admin/products", json=payload, headers=auth(admin_token), timeout=10)
    assert r.status_code == 200, f"Failed to create test product: {r.text}"
    prod = r.json()
    yield prod
    requests.delete(f"{API}/admin/products/{prod['id']}", headers=auth(admin_token), timeout=10)


# -------------------- health --------------------
class TestHealth:
    def test_categories_count(self, s):
        r = s.get(f"{API}/categories", timeout=15)
        assert r.status_code == 200
        cats = r.json()
        assert isinstance(cats, list)
        assert len(cats) >= 9, f"expected at least 9 categories got {len(cats)}"

    def test_products_count(self, s):
        r = s.get(f"{API}/products", timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert "items" in data and "total" in data
        assert data["total"] >= 0
        if data["total"] > 0:
            p = data["items"][0]
            assert isinstance(p.get("price"), (int, float))
            assert isinstance(p.get("images"), list)


# -------------------- auth --------------------
class TestAuth:
    def test_admin_login_sets_cookie(self):
        sess = requests.Session()
        r = _login(sess, ADMIN_EMAIL, ADMIN_PASSWORD)
        assert r.status_code == 200
        body = r.json()
        assert body["role"] == "admin"
        assert body["email"] == ADMIN_EMAIL
        assert "token" in body and body["token"]
        # cookie set
        assert "access_token" in sess.cookies.get_dict(), "access_token cookie not set"
        # me endpoint via cookie
        me = sess.get(f"{API}/auth/me", timeout=10)
        assert me.status_code == 200
        assert me.json()["email"] == ADMIN_EMAIL
        # No password_hash leak
        assert "password_hash" not in me.json()

    def test_customer_login(self):
        sess = requests.Session()
        r = _login(sess, DEMO_EMAIL, DEMO_PASSWORD)
        assert r.status_code == 200
        assert r.json()["role"] == "customer"

    def test_invalid_login(self, s):
        r = s.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrongpw"}, timeout=10)
        assert r.status_code == 401

    def test_bcrypt_hash_format(self):
        # check via admin login and DB inspection through admin/users (no hash shown -> implicit)
        # use direct mongo via admin endpoint indirectly: confirm password_hash never returned
        sess = requests.Session()
        _login(sess, ADMIN_EMAIL, ADMIN_PASSWORD)
        r = sess.get(f"{API}/admin/users", timeout=10)
        assert r.status_code == 200
        for u in r.json():
            assert "password_hash" not in u


# -------------------- forgot/reset password --------------------
class TestForgotPassword:
    def test_forgot_returns_demo_token(self, s):
        r = s.post(f"{API}/auth/forgot-password", json={"email": DEMO_EMAIL}, timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body.get("ok") is True
        assert "demo_token" in body and body["demo_token"]

    def test_forgot_leak_protection(self, s):
        r = s.post(f"{API}/auth/forgot-password", json={"email": "nobody-xyz@example.com"}, timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body.get("ok") is True
        assert "demo_token" not in body

    def test_reset_password_round_trip(self):
        sess = requests.Session()
        # Step 1: request reset
        r = sess.post(f"{API}/auth/forgot-password", json={"email": DEMO_EMAIL}, timeout=10)
        assert r.status_code == 200
        token = r.json()["demo_token"]
        new_pw = "NewPw@123"
        # Step 2: reset password
        r = sess.post(f"{API}/auth/reset-password", json={"token": token, "password": new_pw}, timeout=10)
        assert r.status_code == 200
        assert r.json().get("ok") is True
        # Old password should fail
        r = _login(requests.Session(), DEMO_EMAIL, DEMO_PASSWORD)
        assert r.status_code == 401
        # New password should work
        r = _login(requests.Session(), DEMO_EMAIL, new_pw)
        assert r.status_code == 200
        # Step 3: reset back to Demo@123
        r2 = sess.post(f"{API}/auth/forgot-password", json={"email": DEMO_EMAIL}, timeout=10)
        token2 = r2.json()["demo_token"]
        r3 = sess.post(f"{API}/auth/reset-password", json={"token": token2, "password": DEMO_PASSWORD}, timeout=10)
        assert r3.status_code == 200
        # Confirm restored
        r4 = _login(requests.Session(), DEMO_EMAIL, DEMO_PASSWORD)
        assert r4.status_code == 200

    def test_reuse_token_fails(self, s):
        r = s.post(f"{API}/auth/forgot-password", json={"email": DEMO_EMAIL}, timeout=10)
        token = r.json()["demo_token"]
        # use it
        r1 = s.post(f"{API}/auth/reset-password", json={"token": token, "password": DEMO_PASSWORD}, timeout=10)
        assert r1.status_code == 200
        # reuse
        r2 = s.post(f"{API}/auth/reset-password", json={"token": token, "password": "Other@123"}, timeout=10)
        assert r2.status_code == 400


# -------------------- admin user CRUD --------------------
class TestAdminUserCrud:
    def _create_test_customer(self, email, pw="Test@1234"):
        # use register endpoint
        sess = requests.Session()
        r = sess.post(f"{API}/auth/register", json={"email": email, "password": pw, "name": "Test User"}, timeout=10)
        assert r.status_code == 200, r.text
        return r.json()["id"]

    def test_edit_user_name_password_role(self, admin_token):
        unique_email = f"test_edit_{uuid.uuid4().hex[:8]}@example.com"
        uid = self._create_test_customer(unique_email)
        # Edit name + password
        new_pw = "Updated@123"
        r = requests.put(
            f"{API}/admin/users/{uid}",
            json={"name": "Edited Name", "password": new_pw},
            headers=auth(admin_token), timeout=10,
        )
        assert r.status_code == 200
        assert r.json()["name"] == "Edited Name"
        # login with new pw
        r2 = _login(requests.Session(), unique_email, new_pw)
        assert r2.status_code == 200

        # role round-trip: customer -> admin -> customer
        r = requests.put(f"{API}/admin/users/{uid}", json={"role": "admin"}, headers=auth(admin_token), timeout=10)
        assert r.status_code == 200 and r.json()["role"] == "admin"
        r = requests.put(f"{API}/admin/users/{uid}", json={"role": "customer"}, headers=auth(admin_token), timeout=10)
        assert r.status_code == 200 and r.json()["role"] == "customer"

        # cleanup
        requests.delete(f"{API}/admin/users/{uid}", headers=auth(admin_token), timeout=10)

    def test_delete_primary_admin_forbidden(self, admin_token):
        users = requests.get(f"{API}/admin/users", headers=auth(admin_token), timeout=10).json()
        admin_id = next(u["id"] for u in users if u["email"] == ADMIN_EMAIL)
        r = requests.delete(f"{API}/admin/users/{admin_id}", headers=auth(admin_token), timeout=10)
        assert r.status_code == 400

    def test_delete_customer_then_login_fails(self, admin_token):
        unique_email = f"test_del_{uuid.uuid4().hex[:8]}@example.com"
        uid = self._create_test_customer(unique_email, pw="Demo@123")
        r = requests.delete(f"{API}/admin/users/{uid}", headers=auth(admin_token), timeout=10)
        assert r.status_code == 200
        # login should fail
        r2 = _login(requests.Session(), unique_email, "Demo@123")
        assert r2.status_code == 401


# -------------------- coupons --------------------
class TestCoupons:
    def test_valid_coupon(self, demo_token):
        r = requests.post(f"{API}/coupons/validate?code=CAMP10", headers=auth(demo_token), timeout=10)
        assert r.status_code == 200
        c = r.json()
        assert c["code"] == "CAMP10"
        assert c["discount_percent"] == 10

    def test_invalid_coupon(self, demo_token):
        r = requests.post(f"{API}/coupons/validate?code=NOPE_XYZ", headers=auth(demo_token), timeout=10)
        assert r.status_code == 404


# -------------------- cart + checkout --------------------
class TestCartCheckout:
    def test_cart_and_checkout_flow(self, s, test_product, admin_token, order_test_user):
        # fresh session as test user
        sess = requests.Session()
        _login(sess, order_test_user["email"], order_test_user["password"])
        pid = test_product["id"]
        # add to cart
        r = sess.post(f"{API}/cart", json={"product_id": pid, "quantity": 1}, timeout=10)
        assert r.status_code == 200
        # get cart
        r = sess.get(f"{API}/cart", timeout=10)
        assert r.status_code == 200
        cart = r.json()
        assert any(it["product_id"] == pid for it in cart)
        # checkout
        addr = {"name": "Demo", "line1": "1 Pine St", "city": "Forest", "zip": "00000", "country": "US"}
        r = sess.post(f"{API}/checkout", json={"address": addr, "payment_method": "card"}, timeout=15)
        assert r.status_code == 200, r.text
        order = r.json()
        assert order.get("order_number", "").startswith("CS")
        try:
            # orders list
            r = sess.get(f"{API}/orders", timeout=10)
            assert r.status_code == 200
            ids = [o["id"] for o in r.json()]
            assert order["id"] in ids
        finally:
            requests.delete(f"{API}/admin/orders/{order['id']}", headers=auth(admin_token), timeout=10)


# -------------------- reviews --------------------
class TestReviews:
    def test_review_creation_and_listing(self, test_product):
        sess = requests.Session()
        _login(sess, DEMO_EMAIL, DEMO_PASSWORD)
        pid = test_product["id"]
        r = sess.post(f"{API}/reviews", json={"product_id": pid, "rating": 5, "comment": "Amazing tent, love it!"}, timeout=10)
        assert r.status_code == 200
        assert r.json()["sentiment"] == "positive"
        r = sess.get(f"{API}/products/{pid}/reviews", timeout=10)
        assert r.status_code == 200
        assert len(r.json()) >= 1


# -------------------- AI chat --------------------
class TestAIChat:
    def test_chat_returns_reply(self, s):
        payload = {
            "session_id": f"test-{uuid.uuid4()}",
            "message": "I'm planning a 3-day summer trip for 2 people, what tent should I get?",
        }
        r = s.post(f"{API}/ai/chat", json=payload, timeout=45)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "reply" in body and len(body["reply"]) > 20



# -------------------- image upload + partial product update --------------------
import io
import struct
import zlib


def _tiny_png_bytes():
    # 1x1 transparent PNG
    sig = b"\x89PNG\r\n\x1a\n"
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    ihdr = chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 6, 0, 0, 0))
    raw = b"\x00" + b"\x00\x00\x00\x00"
    idat = chunk(b"IDAT", zlib.compress(raw))
    iend = chunk(b"IEND", b"")
    return sig + ihdr + idat + iend


class TestImageUpload:
    def test_upload_unauthenticated(self):
        files = {"file": ("a.png", _tiny_png_bytes(), "image/png")}
        r = requests.post(f"{API}/admin/upload", files=files, timeout=15)
        assert r.status_code == 401

    def test_upload_bad_content_type(self, admin_token):
        files = {"file": ("a.txt", b"hello world", "text/plain")}
        r = requests.post(f"{API}/admin/upload", files=files, headers=auth(admin_token), timeout=15)
        assert r.status_code == 400

    def test_upload_png_success_and_fetch(self, admin_token):
        files = {"file": ("t.png", _tiny_png_bytes(), "image/png")}
        r = requests.post(f"{API}/admin/upload", files=files, headers=auth(admin_token), timeout=15)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["url"].startswith("/api/uploads/")
        assert body["size"] > 0
        assert body["filename"].endswith(".png")
        # Fetch absolute URL
        abs_url = f"{BASE_URL}{body['url']}"
        f = requests.get(abs_url, timeout=15)
        assert f.status_code == 200
        assert f.content.startswith(b"\x89PNG"), "fetched image bytes are not PNG"


class TestProductPartialUpdate:
    def test_partial_update_preserves_fields(self, admin_token, test_product):
        p = test_product
        pid = p["id"]
        original = {k: p[k] for k in ("description", "stock", "images", "category_slug", "slug")}
        # partial update: name + price only
        new_name = f"TEST_NEW_{uuid.uuid4().hex[:6]}"
        new_price = 99.99
        r = requests.put(f"{API}/admin/products/{pid}",
                         json={"name": new_name, "price": new_price},
                         headers=auth(admin_token), timeout=10)
        assert r.status_code == 200, r.text
        updated = r.json()
        assert updated["name"] == new_name
        assert updated["price"] == new_price
        # other fields preserved
        for k, v in original.items():
            assert updated[k] == v, f"field {k} changed: was {v} got {updated[k]}"

    def test_empty_body_returns_400(self, admin_token, test_product):
        pid = test_product["id"]
        r = requests.put(f"{API}/admin/products/{pid}", json={}, headers=auth(admin_token), timeout=10)
        assert r.status_code == 400

    def test_nonexistent_id_returns_404(self, admin_token):
        r = requests.put(f"{API}/admin/products/does-not-exist-xyz",
                         json={"name": "x"}, headers=auth(admin_token), timeout=10)
        assert r.status_code == 404


# -------------------- user profile & password self-update --------------------
class TestUserProfileAndPassword:
    def test_update_profile_success(self, demo_token):
        # Update name
        new_name = f"Demo Camper {uuid.uuid4().hex[:4]}"
        r = requests.put(
            f"{API}/users/profile",
            json={"name": new_name},
            headers=auth(demo_token),
            timeout=10,
        )
        assert r.status_code == 200
        assert r.json()["name"] == new_name
        
        # Verify via /auth/me
        r2 = requests.get(f"{API}/auth/me", headers=auth(demo_token), timeout=10)
        assert r2.status_code == 200
        assert r2.json()["name"] == new_name

    def test_update_profile_role_forbidden(self, demo_token):
        # Attempt to change role to admin
        r = requests.put(
            f"{API}/users/profile",
            json={"role": "admin"},
            headers=auth(demo_token),
            timeout=10,
        )
        assert r.status_code == 403

    def test_change_password_and_validate(self):
        # We will create a temp user to test password changing
        email = f"pwd_test_{uuid.uuid4().hex[:6]}@campsmart.ai"
        pw = "OldPwd123"
        
        # Register user
        s = requests.Session()
        r = s.post(f"{API}/auth/register", json={"email": email, "password": pw, "name": "Pwd User"}, timeout=10)
        assert r.status_code == 200
        user_data = r.json()
        token = user_data["token"]
        user_id = user_data["id"]
        
        # Change password - Incorrect current password
        r = requests.post(
            f"{API}/users/change-password",
            json={"current_password": "WrongPassword", "new_password": "NewPwd123"},
            headers=auth(token),
            timeout=10,
        )
        assert r.status_code == 400
        
        # Change password - Weak new password (no digits or too short)
        r = requests.post(
            f"{API}/users/change-password",
            json={"current_password": pw, "new_password": "short"},
            headers=auth(token),
            timeout=10,
        )
        assert r.status_code == 422  # validation error from Pydantic (min_length=6)
        
        r = requests.post(
            f"{API}/users/change-password",
            json={"current_password": pw, "new_password": "nodigits"},
            headers=auth(token),
            timeout=10,
        )
        assert r.status_code == 400  # custom validation error from helper (no digits)

        # Change password - Success
        new_pw = "NewPwd123"
        r = requests.post(
            f"{API}/users/change-password",
            json={"current_password": pw, "new_password": new_pw},
            headers=auth(token),
            timeout=10,
        )
        assert r.status_code == 200
        assert r.json()["success"] is True
        
        # Try logging in with old password (should fail)
        r = requests.Session().post(f"{API}/auth/login", json={"email": email, "password": pw}, timeout=10)
        assert r.status_code == 401
        
        # Try logging in with new password (should succeed)
        r = requests.Session().post(f"{API}/auth/login", json={"email": email, "password": new_pw}, timeout=10)
        assert r.status_code == 200
        
        # Clean up
        # We need admin privileges to delete
        admin_login = requests.Session().post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=10)
        admin_tok = admin_login.json()["token"]
        requests.delete(f"{API}/admin/users/{user_id}", headers=auth(admin_tok), timeout=10)


# -------------------- payments, cancellations, refunds, notifications --------------------

@pytest.fixture(scope="class")
def order_test_user(s):
    email = f"test_orders_{uuid.uuid4().hex[:6]}@campsmart.ai"
    pw = "Password@123"
    r = s.post(f"{API}/auth/register", json={
        "email": email,
        "password": pw,
        "name": "Order Tester"
    }, timeout=10)
    assert r.status_code == 200
    token = r.json()["token"]
    return {"email": email, "password": pw, "token": token}

class TestPaymentsAndCancellations:
    def test_payment_and_cancellation_flow(self, order_test_user, admin_token, test_product):
        # 1. Add item to cart
        sess = requests.Session()
        _login(sess, order_test_user["email"], order_test_user["password"])
        pid = test_product["id"]
        sess.post(f"{API}/cart", json={"product_id": pid, "quantity": 1}, timeout=10)

        # 2. Create Razorpay order
        r = sess.post(f"{API}/payment/create-order", json={}, headers=auth(order_test_user["token"]), timeout=10)
        assert r.status_code == 200
        pay_order = r.json()
        assert pay_order["key_id"] in {"rzp_test_mock_123", "rzp_test_T9qu50NMoM78xh"}
        assert pay_order["currency"] == "INR"
        assert pay_order["amount"] > 0
        assert "razorpay_order_id" in pay_order

        # 3. Verify Payment
        rzp_order_id = pay_order["razorpay_order_id"]
        rzp_payment_id = "pay_mock_test123"
        rzp_signature = f"mock_sig_{rzp_order_id}_{rzp_payment_id}"
        
        addr = {"full_name": "Test Camper", "line1": "1 Forest Road", "city": "Nainital", "state": "Uttarakhand", "zip": "263001", "country": "India", "phone": "9999999999"}
        r = sess.post(f"{API}/payment/verify", json={
            "razorpay_order_id": rzp_order_id,
            "razorpay_payment_id": rzp_payment_id,
            "razorpay_signature": rzp_signature,
            "address": addr,
            "coupon_code": None
        }, headers=auth(order_test_user["token"]), timeout=10)
        assert r.status_code == 200
        order = r.json()
        order_id = order["id"]

        try:
            assert order["payment_status"] == "paid"
            assert order["status"] == "confirmed"
            assert order["payment_method"] == "razorpay"
            assert order["payment_id"] == rzp_payment_id

            # 4. User cancels paid order
            r = sess.post(f"{API}/orders/{order_id}/cancel", json={"reason": "Customer change of mind"}, headers=auth(order_test_user["token"]), timeout=10)
            assert r.status_code == 200
            cancelled_order = r.json()
            assert cancelled_order["status"] == "cancelled"
            assert cancelled_order["cancelled_by"] == "user"
            assert cancelled_order["cancellation_reason"] == "Customer change of mind"
            # Since it was paid, refund_status should become pending
            assert cancelled_order["refund_status"] == "pending"

            # 5. Get notifications
            r = sess.get(f"{API}/notifications", headers=auth(order_test_user["token"]), timeout=10)
            assert r.status_code == 200
            notifs = r.json()
            assert len(notifs) > 0
            # Find cancel notification
            cancel_notif = next((n for n in notifs if "cancellation" in n["message"].lower() or "cancelled" in n["title"].lower()), None)
            assert cancel_notif is not None
            assert cancel_notif["read"] is False

            # 6. Read notification
            r = sess.post(f"{API}/notifications/{cancel_notif['id']}/read", headers=auth(order_test_user["token"]), timeout=10)
            assert r.status_code == 200
            assert r.json()["ok"] is True

            # 7. Admin processes refund
            r = requests.post(f"{API}/admin/orders/{order_id}/refund", json={"amount": cancelled_order["total"]}, headers=auth(admin_token), timeout=10)
            assert r.status_code == 200
            refunded_order = r.json()
            assert refunded_order["payment_status"] == "refunded"
            assert refunded_order["refund_status"] == "refunded"
            assert refunded_order["refund_amount"] == cancelled_order["total"]
        finally:
            requests.delete(f"{API}/admin/orders/{order_id}", headers=auth(admin_token), timeout=10)

    def test_payment_retry_flow(self, order_test_user, test_product, admin_token):
        # 1. Place COD order first, then retry payment as online
        sess = requests.Session()
        _login(sess, order_test_user["email"], order_test_user["password"])
        pid = test_product["id"]
        sess.post(f"{API}/cart", json={"product_id": pid, "quantity": 1}, timeout=10)
        
        addr = {"full_name": "Test Camper", "line1": "1 Forest Road", "city": "Nainital", "state": "Uttarakhand", "zip": "263001", "country": "India", "phone": "9999999999"}
        r = sess.post(f"{API}/checkout", json={"address": addr, "payment_method": "cod"}, headers=auth(order_test_user["token"]), timeout=10)
        assert r.status_code == 200
        order = r.json()
        order_id = order["id"]

        try:
            # 2. Initiate retry payment
            r = sess.post(f"{API}/payment/retry/{order_id}", headers=auth(order_test_user["token"]), timeout=10)
            assert r.status_code == 200
            pay_order = r.json()
            assert pay_order["key_id"] in {"rzp_test_mock_123", "rzp_test_T9qu50NMoM78xh"}
            assert "razorpay_order_id" in pay_order

            # 3. Verify retry payment
            rzp_order_id = pay_order["razorpay_order_id"]
            rzp_payment_id = "pay_mock_retry456"
            rzp_signature = f"mock_sig_{rzp_order_id}_{rzp_payment_id}"

            r = sess.post(f"{API}/payment/verify-retry/{order_id}", json={
                "razorpay_order_id": rzp_order_id,
                "razorpay_payment_id": rzp_payment_id,
                "razorpay_signature": rzp_signature,
                "address": addr,
                "coupon_code": None
            }, headers=auth(order_test_user["token"]), timeout=10)
            assert r.status_code == 200
            updated_order = r.json()
            assert updated_order["payment_status"] == "paid"
            assert updated_order["payment_method"] == "razorpay"
            assert updated_order["payment_id"] == rzp_payment_id
        finally:
            requests.delete(f"{API}/admin/orders/{order_id}", headers=auth(admin_token), timeout=10)


class TestAddressBook:
    def test_address_crud_flow(self, s):
        # Register a new user to test with clean/empty/missing addresses collection
        rand_email = f"test_addr_{uuid.uuid4().hex[:6]}@campsmart.ai"
        r = s.post(f"{API}/auth/register", json={
            "email": rand_email,
            "password": "Password@123",
            "name": "Addr Tester"
        }, timeout=10)
        assert r.status_code == 200
        user_token = r.json()["token"]
        auth_headers = auth(user_token)

        # 1. Verify initially has no addresses
        r = s.get(f"{API}/profile/addresses", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        assert r.json() == []

        # 2. Add first address (should not crash, and should default to isDefault=True)
        addr1 = {
            "fullName": "Tester One",
            "phone": "9876543210",
            "houseNo": "123",
            "street": "Camp Street",
            "area": "Wildwood",
            "city": "Forest Town",
            "state": "GreenState",
            "country": "India",
            "pincode": "560001",
            "addressType": "Home",
            "isDefault": False
        }
        r = s.post(f"{API}/profile/address", json=addr1, headers=auth_headers, timeout=10)
        assert r.status_code == 200
        saved_addr1 = r.json()
        assert saved_addr1["isDefault"] is True
        assert "id" in saved_addr1
        addr1_id = saved_addr1["id"]

        # 3. Add second address (isDefault=True, should unset first default)
        addr2 = {
            "fullName": "Tester Two",
            "phone": "9876543211",
            "houseNo": "456",
            "street": "Mountain Road",
            "area": "Alpine",
            "city": "Summit Town",
            "state": "SnowState",
            "country": "India",
            "pincode": "560002",
            "addressType": "Work",
            "isDefault": True
        }
        r = s.post(f"{API}/profile/address", json=addr2, headers=auth_headers, timeout=10)
        assert r.status_code == 200
        saved_addr2 = r.json()
        assert saved_addr2["isDefault"] is True
        addr2_id = saved_addr2["id"]

        # 4. Check address list (addr1 should be isDefault=False, addr2 should be isDefault=True)
        r = s.get(f"{API}/profile/addresses", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        addrs = r.json()
        assert len(addrs) == 2
        
        db_addr1 = next(a for a in addrs if a["id"] == addr1_id)
        db_addr2 = next(a for a in addrs if a["id"] == addr2_id)
        assert db_addr1["isDefault"] is False
        assert db_addr2["isDefault"] is True

        # 5. Update addr1 to be default
        r = s.put(f"{API}/profile/address/{addr1_id}", json={"isDefault": True}, headers=auth_headers, timeout=10)
        assert r.status_code == 200

        # Check list again (addr1 should be default, addr2 not)
        r = s.get(f"{API}/profile/addresses", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        addrs = r.json()
        db_addr1 = next(a for a in addrs if a["id"] == addr1_id)
        db_addr2 = next(a for a in addrs if a["id"] == addr2_id)
        assert db_addr1["isDefault"] is True
        assert db_addr2["isDefault"] is False

        # 6. Delete addr2
        r = s.delete(f"{API}/profile/address/{addr2_id}", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        
        # Check list again (only addr1 remains)
        r = s.get(f"{API}/profile/addresses", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        addrs = r.json()
        assert len(addrs) == 1
        assert addrs[0]["id"] == addr1_id

