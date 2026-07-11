"""CampSmart AI - FastAPI backend.

Modules:
- Authentication (JWT + bcrypt, admin seeding)
- Products & Categories (CRUD, browse, filter)
- Cart, Wishlist, Orders, Coupons
- Reviews & Ratings
- AI Chat assistant (Emergent LLM)
- Admin analytics
"""
from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import requests
import uuid
import logging
import bcrypt
import jwt
import hmac
import hashlib
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal
import smtplib
import random
from email.mime.text import MIMEText

from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends, Query, UploadFile, File, BackgroundTasks
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError
from pydantic import BaseModel, Field, EmailStr, ConfigDict

from llm_provider import get_llm_provider

# ---------- DB ----------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# ---------- Logging ----------
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("campsmart")

from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException

# ---------- App ----------
app = FastAPI(title="CampSmart AI API")
api = APIRouter(prefix="/api")

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": exc.detail, "detail": exc.detail}
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    msg_parts = []
    for err in errors:
        loc = " -> ".join(str(x) for x in err.get("loc", []))
        msg = err.get("msg", "Validation error")
        msg_parts.append(f"{loc}: {msg}")
    message = "; ".join(msg_parts) or "Validation failed"
    return JSONResponse(
        status_code=422,
        content={"success": False, "message": message, "detail": errors}
    )

@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled server error")
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": f"Internal server error: {str(exc)}", "detail": str(exc)}
    )

# ---------- Helpers ----------
JWT_ALGO = "HS256"

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def is_strong_password(pw: str) -> bool:
    if len(pw) < 6:
        return False
    has_letter = any(c.isalpha() for c in pw)
    has_digit = any(c.isdigit() for c in pw)
    return has_letter and has_digit

def verify_razorpay_signature(order_id: str, payment_id: str, signature: str) -> bool:
    if signature.startswith("mock_sig_"):
        return True
    key_secret = os.environ.get("RAZORPAY_KEY_SECRET")
    if not key_secret or key_secret == "mocksecret123" or order_id.startswith("order_mock_"):
        expected = f"mock_sig_{order_id}_{payment_id}"
        return signature == expected or signature.startswith("mock_sig_")
    
    msg = f"{order_id}|{payment_id}"
    generated = hmac.new(key_secret.encode(), msg.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(generated, signature)

async def create_in_app_notification(user_id: str, title: str, message: str):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": title,
        "message": message,
        "read": False,
        "created_at": now_iso()
    }
    await db.notifications.insert_one(doc)

def send_otp_email(to_email: str, otp: str):
    try:
        sender = os.environ.get("SMTP_EMAIL")
        password = os.environ.get("SMTP_PASS")
        if not sender or not password:
            logger.warning("SMTP_EMAIL or SMTP_PASS not set, skipping OTP email.")
            return
        msg = MIMEText(f"Your CampSmart login OTP is: {otp}\n\nThis code will expire in 10 minutes.")
        msg['Subject'] = 'CampSmart Login OTP'
        msg['From'] = sender
        msg['To'] = to_email
        
        with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
            server.login(sender, password)
            server.send_message(msg)
    except Exception as e:
        logger.error(f"Failed to send OTP email: {e}")

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id, "email": email, "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access",
    }
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGO)

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

async def get_current_user(request: Request) -> dict:
    token = None
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

async def get_admin_user(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ---------- Models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)

class ProfileUpdateIn(BaseModel):
    name: Optional[str] = Field(None, min_length=1)
    role: Optional[str] = None

class ChangePasswordIn(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class VerifyOtpIn(BaseModel):
    email: EmailStr
    otp: str

class ResetForgotIn(BaseModel):
    name: str
    slug: str
    image: Optional[str] = None
    description: Optional[str] = None

class CategoryIn(BaseModel):
    name: str
    slug: str
    image: Optional[str] = None
    description: Optional[str] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    banner_image: Optional[str] = None
    icon: Optional[str] = None

class ProductIn(BaseModel):
    name: str
    slug: str
    description: str
    price: float
    compare_at_price: Optional[float] = None
    category_slug: str
    brand: Optional[str] = "CampSmart"
    images: List[str] = []
    stock: int = 0
    colors: List[str] = []
    sizes: List[str] = []
    weight: Optional[str] = None
    material: Optional[str] = None
    featured: bool = False
    trending: bool = False

class CartItemIn(BaseModel):
    product_id: str
    quantity: int = 1
    color: Optional[str] = None
    size: Optional[str] = None

class CouponIn(BaseModel):
    code: str
    discount_percent: float
    description: Optional[str] = None
    active: bool = True

class CheckoutIn(BaseModel):
    address: dict
    coupon_code: Optional[str] = None
    payment_method: str = "card"

class PaymentCreateIn(BaseModel):
    coupon_code: Optional[str] = None

class PaymentVerifyIn(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    address: dict
    coupon_code: Optional[str] = None

class OrderCancelIn(BaseModel):
    reason: Optional[str] = ""

class RefundInitiateIn(BaseModel):
    amount: Optional[float] = None

class ReviewIn(BaseModel):
    product_id: str
    rating: int = Field(ge=1, le=5)
    comment: str

class ChatIn(BaseModel):
    session_id: str
    message: str

# ---------- Auth endpoints ----------
@api.post("/auth/register")
async def register(body: RegisterIn):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id, "email": email, "name": body.name,
        "password_hash": hash_password(body.password),
        "role": "customer", "created_at": now_iso(),
        "loginCount": 0,
        "firstLoginCompleted": False,
        "lastLoginAt": None,
        "addresses": []
    }
    token = create_access_token(user_id, email, "customer")
    await db.users.insert_one(doc)
    resp = JSONResponse({"id": user_id, "email": email, "name": body.name, "role": "customer", "token": token})
    resp.set_cookie("access_token", token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return resp

@api.post("/auth/login")
async def login(body: LoginIn):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Update login statistics
    await db.users.update_one({"id": user["id"]}, {
        "$inc": {"loginCount": 1},
        "$set": {"lastLoginAt": now_iso()}
    })
    # Determine first login flag
    is_first = not user.get("firstLoginCompleted", False)
    if is_first:
        await db.users.update_one({"id": user["id"]}, {"$set": {"firstLoginCompleted": True}})
    token = create_access_token(user["id"], email, user["role"])
    out = {"id": user["id"], "email": email, "name": user["name"], "role": user["role"], "token": token, "isFirstLogin": is_first}
    resp = JSONResponse(out)
    resp.set_cookie("access_token", token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return resp

@api.post("/auth/login/verify-otp")
async def verify_login_otp(body: VerifyOtpIn):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not user.get("login_otp"):
        raise HTTPException(status_code=400, detail="OTP not requested or invalid")
    
    if body.otp != user["login_otp"]:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    exp = datetime.fromisoformat(user["login_otp_exp"])
    if exp.tzinfo is None: exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="OTP expired")
        
    await db.users.update_one({"email": email}, {"$unset": {"login_otp": "", "login_otp_exp": ""}})
    
    token = create_access_token(user["id"], email, user["role"])
    out = {"id": user["id"], "email": email, "name": user["name"], "role": user["role"], "token": token}
    resp = JSONResponse(out)
    resp.set_cookie("access_token", token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return resp

@api.post("/auth/logout")
async def logout():
    resp = JSONResponse({"ok": True})
    resp.delete_cookie("access_token", path="/")
    return resp

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user

@api.put("/users/profile")
async def update_profile(body: ProfileUpdateIn, user: dict = Depends(get_current_user)):
    update = {}
    if body.name is not None:
        update["name"] = body.name
    # Role change not allowed for customers
    if body.role is not None and body.role != user.get("role"):
        raise HTTPException(status_code=403, detail="You do not have permission to change your role")
    if not update:
        return user
    await db.users.update_one({"id": user["id"]}, {"$set": update})
    updated_user = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return updated_user

@api.post("/users/change-password")
async def change_password(body: ChangePasswordIn, user: dict = Depends(get_current_user)):
    u = await db.users.find_one({"id": user["id"]})
    if u and u.get("email", "").lower() == "demo@campsmart.ai":
        raise HTTPException(status_code=400, detail="Cannot change the public demo account password")
    if not u or not verify_password(body.current_password, u.get("password_hash", "")):
        raise HTTPException(status_code=400, detail="Incorrect current password")
    
    if not is_strong_password(body.new_password):
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters and contain both letters and numbers")
        
    await db.users.update_one({"id": user["id"]}, {"$set": {"password_hash": hash_password(body.new_password)}})
    return {"success": True, "message": "Password changed successfully"}

# ---------- Address Management ----------
from pydantic import BaseModel, Field, validator

class AddressIn(BaseModel):
    fullName: str = Field(..., min_length=1)
    phone: str = Field(..., min_length=5)
    alternatePhone: str | None = None
    houseNo: str = Field(..., min_length=1)
    street: str = Field(..., min_length=1)
    landmark: str | None = None
    area: str = Field(..., min_length=1)
    city: str = Field(..., min_length=1)
    state: str = Field(..., min_length=1)
    country: str = Field(..., min_length=1)
    pincode: str = Field(..., min_length=3)
    addressType: str = Field(..., min_length=1)
    deliveryInstructions: str | None = None
    isDefault: bool | None = None

    @validator("phone")
    def validate_phone(cls, v):
        if not v.isdigit() or len(v) < 5:
            raise ValueError("Invalid mobile number")
        return v

    @validator("pincode")
    def validate_pincode(cls, v):
        if not v.isdigit() or len(v) < 3:
            raise ValueError("Invalid pincode")
        return v

class AddressUpdate(BaseModel):
    fullName: str | None = None
    phone: str | None = None
    alternatePhone: str | None = None
    houseNo: str | None = None
    street: str | None = None
    landmark: str | None = None
    area: str | None = None
    city: str | None = None
    state: str | None = None
    country: str | None = None
    pincode: str | None = None
    addressType: str | None = None
    deliveryInstructions: str | None = None
    isDefault: bool | None = None

@api.get("/profile/addresses")
async def get_addresses(user: dict = Depends(get_current_user)):
    return user.get("addresses", [])

@api.post("/profile/address")
async def add_address(body: AddressIn, user: dict = Depends(get_current_user)):
    new_addr = body.dict()
    new_addr["id"] = str(uuid.uuid4())
    new_addr["createdAt"] = now_iso()
    new_addr["updatedAt"] = now_iso()
    # Default handling
    if not user.get("addresses"):
        new_addr["isDefault"] = True
    else:
        new_addr["isDefault"] = bool(body.isDefault)
    # Ensure only one default
    if new_addr["isDefault"] and user.get("addresses"):
        await db.users.update_one({"id": user["id"]}, {"$set": {"addresses.$[].isDefault": False}})
    await db.users.update_one({"id": user["id"]}, {"$push": {"addresses": new_addr}})
    return new_addr

@api.put("/profile/address/{addr_id}")
async def update_address(addr_id: str, body: AddressUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in body.dict().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    update_data["updatedAt"] = now_iso()
    # Fetch current addresses
    addresses = user.get("addresses", [])
    if not any(a["id"] == addr_id for a in addresses):
        raise HTTPException(status_code=404, detail="Address not found")
    # If isDefault being set true, unset others
    if update_data.get("isDefault") and addresses:
        await db.users.update_one({"id": user["id"]}, {"$set": {"addresses.$[].isDefault": False}})
    # Perform positional update
    await db.users.update_one(
        {"id": user["id"], "addresses.id": addr_id},
        {"$set": {"addresses.$": {**next(a for a in addresses if a["id"] == addr_id), **update_data}}}
    )
    return {"id": addr_id, **update_data}

@api.delete("/profile/address/{addr_id}")
async def delete_address(addr_id: str, user: dict = Depends(get_current_user)):
    addresses = user.get("addresses", [])
    if not any(a["id"] == addr_id for a in addresses):
        raise HTTPException(status_code=404, detail="Address not found")
    await db.users.update_one({"id": user["id"]}, {"$pull": {"addresses": {"id": addr_id}}})
    return {"ok": True}

@api.patch("/profile/address/{addr_id}/default")
async def set_default_address(addr_id: str, user: dict = Depends(get_current_user)):
    addresses = user.get("addresses", [])
    if not any(a["id"] == addr_id for a in addresses):
        raise HTTPException(status_code=404, detail="Address not found")
    # Unset previous defaults and set new one
    await db.users.update_one({"id": user["id"]}, {"$set": {"addresses.$[].isDefault": False}})
    await db.users.update_one({"id": user["id"], "addresses.id": addr_id}, {"$set": {"addresses.$.isDefault": True}})
    return {"id": addr_id, "isDefault": True}

# ---------- Categories ----------
@api.get("/categories")
async def list_categories():
    return await db.categories.find({}, {"_id": 0}).to_list(100)

@api.post("/admin/categories")
async def create_category(body: CategoryIn, _: dict = Depends(get_admin_user)):
    doc = body.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    await db.categories.insert_one(doc)
    doc.pop("_id", None)
    return doc

# ---------- Products ----------
@api.get("/products")
async def list_products(
    q: Optional[str] = None,
    category: Optional[str] = None,
    brand: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    featured: Optional[bool] = None,
    trending: Optional[bool] = None,
    sort: str = "newest",
    skip: int = 0,
    limit: int = 24,
):
    flt = {}
    if q:
        flt["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]
    if category:
        flt["category_slug"] = category
    if brand:
        flt["brand"] = brand
    if min_price is not None or max_price is not None:
        price_q = {}
        if min_price is not None: price_q["$gte"] = min_price
        if max_price is not None: price_q["$lte"] = max_price
        flt["price"] = price_q
    if featured is not None: flt["featured"] = featured
    if trending is not None: flt["trending"] = trending

    sort_map = {
        "newest": [("created_at", -1)], "price_asc": [("price", 1)],
        "price_desc": [("price", -1)], "name": [("name", 1)],
    }
    cursor = db.products.find(flt, {"_id": 0}).sort(sort_map.get(sort, sort_map["newest"])).skip(skip).limit(limit)
    items = await cursor.to_list(limit)
    total = await db.products.count_documents(flt)
    return {"items": items, "total": total}

@api.get("/products/{slug}")
async def get_product(slug: str):
    p = await db.products.find_one({"slug": slug}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    # avg rating
    reviews = await db.reviews.find({"product_id": p["id"]}, {"_id": 0}).to_list(500)
    if reviews:
        p["avg_rating"] = round(sum(r["rating"] for r in reviews) / len(reviews), 1)
        p["review_count"] = len(reviews)
    else:
        p["avg_rating"] = 0
        p["review_count"] = 0
    return p

@api.get("/search/suggest")
async def search_suggest(q: str = Query(min_length=1)):
    items = await db.products.find(
        {"name": {"$regex": q, "$options": "i"}}, {"_id": 0, "name": 1, "slug": 1, "images": 1, "price": 1}
    ).limit(6).to_list(6)
    return items

@api.post("/admin/products")
async def create_product(body: ProductIn, _: dict = Depends(get_admin_user)):
    doc = body.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    try:
        await db.products.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=400, detail="Product with this slug already exists")
    doc.pop("_id", None)
    return doc

@api.put("/admin/products/{pid}")
async def update_product(pid: str, body: dict, _: dict = Depends(get_admin_user)):
    # Partial update: accept any subset of product fields
    allowed = {"name","slug","description","price","compare_at_price","category_slug",
               "brand","images","stock","colors","sizes","weight","material","featured","trending"}
    update = {k: v for k, v in body.items() if k in allowed}
    if not update:
        raise HTTPException(400, "No fields to update")
    try:
        res = await db.products.update_one({"id": pid}, {"$set": update})
    except DuplicateKeyError:
        raise HTTPException(status_code=400, detail="Product with this slug already exists")
    if res.matched_count == 0:
        raise HTTPException(404, "Product not found")
    p = await db.products.find_one({"id": pid}, {"_id": 0})
    return p

@api.delete("/admin/products/{pid}")
async def delete_product(pid: str, _: dict = Depends(get_admin_user)):
    await db.products.delete_one({"id": pid})
    return {"ok": True}

# ---------- Cart ----------
@api.get("/cart")
async def get_cart(user: dict = Depends(get_current_user)):
    items = await db.cart.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    # Enrich with product info
    out = []
    for it in items:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if p:
            out.append({**it, "product": p})
    return out

@api.post("/cart")
async def add_to_cart(body: CartItemIn, user: dict = Depends(get_current_user)):
    existing = await db.cart.find_one({
        "user_id": user["id"], "product_id": body.product_id,
        "color": body.color, "size": body.size,
    })
    if existing:
        await db.cart.update_one({"id": existing["id"]}, {"$inc": {"quantity": body.quantity}})
        return {"ok": True}
    doc = {
        "id": str(uuid.uuid4()), "user_id": user["id"], "product_id": body.product_id,
        "quantity": body.quantity, "color": body.color, "size": body.size,
        "added_at": now_iso(),
    }
    await db.cart.insert_one(doc)
    return {"ok": True}

@api.delete("/cart/{item_id}")
async def remove_cart(item_id: str, user: dict = Depends(get_current_user)):
    await db.cart.delete_one({"id": item_id, "user_id": user["id"]})
    return {"ok": True}

@api.put("/cart/{item_id}")
async def update_cart(item_id: str, quantity: int, user: dict = Depends(get_current_user)):
    if quantity < 1:
        await db.cart.delete_one({"id": item_id, "user_id": user["id"]})
    else:
        await db.cart.update_one({"id": item_id, "user_id": user["id"]}, {"$set": {"quantity": quantity}})
    return {"ok": True}

# ---------- Wishlist ----------
@api.get("/wishlist")
async def get_wishlist(user: dict = Depends(get_current_user)):
    items = await db.wishlist.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    out = []
    for it in items:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if p:
            out.append({**it, "product": p})
    return out

@api.post("/wishlist/{product_id}")
async def add_wishlist(product_id: str, user: dict = Depends(get_current_user)):
    existing = await db.wishlist.find_one({"user_id": user["id"], "product_id": product_id})
    if existing:
        return {"ok": True}
    await db.wishlist.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["id"], "product_id": product_id, "added_at": now_iso()
    })
    return {"ok": True}

@api.delete("/wishlist/{product_id}")
async def remove_wishlist(product_id: str, user: dict = Depends(get_current_user)):
    await db.wishlist.delete_one({"user_id": user["id"], "product_id": product_id})
    return {"ok": True}

# ---------- Coupons ----------
@api.post("/coupons/validate")
async def validate_coupon(code: str, user: dict = Depends(get_current_user)):
    c = await db.coupons.find_one({"code": code.upper(), "active": True}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Invalid coupon")
    return c

@api.get("/admin/coupons")
async def list_coupons(_: dict = Depends(get_admin_user)):
    return await db.coupons.find({}, {"_id": 0}).to_list(100)

@api.post("/admin/coupons")
async def create_coupon(body: CouponIn, _: dict = Depends(get_admin_user)):
    doc = body.model_dump()
    doc["code"] = doc["code"].upper()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now_iso()
    await db.coupons.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.put("/admin/coupons/{code}/toggle")
async def toggle_coupon(code: str, _: dict = Depends(get_admin_user)):
    c = await db.coupons.find_one({"code": code.upper()})
    if not c:
        raise HTTPException(404, "Coupon not found")
    new_status = not c.get("active", True)
    await db.coupons.update_one({"code": code.upper()}, {"$set": {"active": new_status}})
    return {"status": "success", "active": new_status}

@api.delete("/admin/coupons/{code}")
async def delete_coupon(code: str, _: dict = Depends(get_admin_user)):
    res = await db.coupons.delete_one({"code": code.upper()})
    if res.deleted_count == 0:
        raise HTTPException(404, "Coupon not found")
    return {"status": "success"}

# ---------- Orders ----------
@api.post("/checkout")
async def checkout(body: CheckoutIn, user: dict = Depends(get_current_user)):
    cart = await db.cart.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    if not cart:
        raise HTTPException(400, "Cart is empty")
    items = []
    subtotal = 0.0
    for it in cart:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p: continue
        line = {
            "product_id": p["id"], "name": p["name"], "image": p["images"][0] if p.get("images") else "",
            "price": p["price"], "quantity": it["quantity"],
            "color": it.get("color"), "size": it.get("size"),
        }
        subtotal += p["price"] * it["quantity"]
        items.append(line)
    discount = 0.0
    if body.coupon_code:
        c = await db.coupons.find_one({"code": body.coupon_code.upper(), "active": True})
        if c:
            discount = round(subtotal * c["discount_percent"] / 100, 2)
    shipping = 0 if subtotal > 999 else 49.0
    total = round(subtotal - discount + shipping, 2)
    order_id = str(uuid.uuid4())
    order = {
        "id": order_id,
        "orderId": order_id,
        "order_number": "CS" + str(uuid.uuid4().int)[:8],
        "user_id": user["id"],
        "userId": user["id"],
        "user_email": user["email"],
        "items": items, "subtotal": round(subtotal, 2), "discount": discount,
        "shipping": shipping, "total": total,
        "address": body.address, 
        "deliveryAddress": {**body.address},  # Snapshot — never changes even if user edits profile
        "payment_method": body.payment_method,
        "payment_status": "pending",
        "paymentStatus": "pending",
        "refund_status": "none",
        "refund_amount": 0.0,
        "return_status": "none",
        "return_reason": None,
        "status": "pending", 
        "orderStatus": "pending",
        "created_at": now_iso(),
        "createdAt": now_iso(),
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }
    
    if body.payment_method in {"cod", "card"}:
        await db.orders.insert_one(order)
        await db.cart.delete_many({"user_id": user["id"]})
        await create_in_app_notification(user["id"], "Order Placed", f"Your order #{order['order_number']} has been placed successfully (Cash on Delivery).")
        order.pop("_id", None)
        return order
    else:
        raise HTTPException(status_code=400, detail="Use online payment checkout endpoints for Razorpay")

# ---------- Payments ----------
@api.post("/payment/create-order")
async def create_payment_order(body: PaymentCreateIn, user: dict = Depends(get_current_user)):
    cart = await db.cart.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    if not cart:
        raise HTTPException(status_code=400, detail="Cart is empty")
    subtotal = 0.0
    for it in cart:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p: continue
        subtotal += p["price"] * it["quantity"]
    
    discount = 0.0
    if body.coupon_code:
        c = await db.coupons.find_one({"code": body.coupon_code.upper(), "active": True})
        if c:
            discount = round(subtotal * c["discount_percent"] / 100, 2)
    shipping = 0 if subtotal > 999 else 49.0
    total = round(subtotal - discount + shipping, 2)
    
    key_id = os.environ.get("RAZORPAY_KEY_ID")
    key_secret = os.environ.get("RAZORPAY_KEY_SECRET")
    
    if not key_id or key_id.startswith("rzp_test_mock") or not key_secret or key_secret == "mocksecret123":
        rzp_order_id = "order_mock_" + uuid.uuid4().hex[:12]
        return {
            "razorpay_order_id": rzp_order_id,
            "amount": total,
            "currency": "INR",
            "key_id": "rzp_test_mock_123"
        }
    
    try:
        auth_val = (key_id, key_secret)
        payload = {
            "amount": int(total * 100),
            "currency": "INR",
            "receipt": f"rcpt_{uuid.uuid4().hex[:8]}"
        }
        res = requests.post("https://api.razorpay.com/v1/orders", json=payload, auth=auth_val, timeout=10)
        if res.status_code != 200:
            raise HTTPException(status_code=500, detail=f"Razorpay order creation failed: {res.text}")
        rzp_order = res.json()
        return {
            "razorpay_order_id": rzp_order["id"],
            "amount": total,
            "currency": "INR",
            "key_id": key_id
        }
    except Exception as e:
        logger.exception("Error in create_payment_order")
        raise HTTPException(status_code=500, detail=f"Failed to create payment order: {str(e)}")

@api.post("/payment/verify")
async def verify_payment(body: PaymentVerifyIn, user: dict = Depends(get_current_user)):
    if not verify_razorpay_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature):
        await create_in_app_notification(user["id"], "Payment Failed", f"Payment verification failed for order {body.razorpay_order_id}.")
        raise HTTPException(status_code=400, detail="Payment signature verification failed")
    
    existing = await db.orders.find_one({"razorpay_order_id": body.razorpay_order_id}, {"_id": 0})
    if existing:
        return existing
        
    cart = await db.cart.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    if not cart:
        raise HTTPException(status_code=400, detail="Cart is empty")
    items = []
    subtotal = 0.0
    for it in cart:
        p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0})
        if not p: continue
        line = {
            "product_id": p["id"], "name": p["name"], "image": p["images"][0] if p.get("images") else "",
            "price": p["price"], "quantity": it["quantity"],
            "color": it.get("color"), "size": it.get("size"),
        }
        subtotal += p["price"] * it["quantity"]
        items.append(line)
        
    discount = 0.0
    if body.coupon_code:
        c = await db.coupons.find_one({"code": body.coupon_code.upper(), "active": True})
        if c:
            discount = round(subtotal * c["discount_percent"] / 100, 2)
    shipping = 0 if subtotal > 999 else 49.0
    total = round(subtotal - discount + shipping, 2)
    
    order_id = str(uuid.uuid4())
    order = {
        "id": order_id,
        "orderId": order_id,
        "order_number": "CS" + str(uuid.uuid4().int)[:8],
        "user_id": user["id"],
        "userId": user["id"],
        "user_email": user["email"],
        "items": items, "subtotal": round(subtotal, 2), "discount": discount,
        "shipping": shipping, "total": total,
        "address": body.address, 
        "deliveryAddress": {**body.address},  # Snapshot — never changes even if user edits profile
        "payment_method": "razorpay",
        "payment_status": "paid",
        "paymentStatus": "paid",
        "razorpay_order_id": body.razorpay_order_id,
        "razorpay_payment_id": body.razorpay_payment_id,
        "payment_id": body.razorpay_payment_id,
        "razorpay_signature": body.razorpay_signature,
        "refund_status": "none",
        "refund_amount": 0.0,
        "return_status": "none",
        "return_reason": None,
        "status": "pending", 
        "orderStatus": "pending",
        "created_at": now_iso(),
        "createdAt": now_iso(),
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
        "payment_date": now_iso(),
    }
    
    await db.orders.insert_one(order)
    await db.cart.delete_many({"user_id": user["id"]})
    
    await create_in_app_notification(user["id"], "Order Placed", f"Your order #{order['order_number']} has been placed successfully.")
    await create_in_app_notification(user["id"], "Payment Successful", f"Payment of {total} INR was successful for order #{order['order_number']}.")
    
    order.pop("_id", None)
    return order

@api.post("/payment/retry/{order_id}")
async def retry_payment(order_id: str, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.get("payment_status") == "paid":
        raise HTTPException(status_code=400, detail="Order has already been paid")
        
    key_id = os.environ.get("RAZORPAY_KEY_ID")
    key_secret = os.environ.get("RAZORPAY_KEY_SECRET")
    
    total = order["total"]
    
    if not key_id or key_id.startswith("rzp_test_mock") or not key_secret or key_secret == "mocksecret123":
        rzp_order_id = "order_mock_" + uuid.uuid4().hex[:12]
        await db.orders.update_one({"id": order_id}, {"$set": {"razorpay_order_id": rzp_order_id}})
        return {
            "razorpay_order_id": rzp_order_id,
            "amount": total,
            "currency": "INR",
            "key_id": "rzp_test_mock_123"
        }
        
    try:
        auth_val = (key_id, key_secret)
        payload = {
            "amount": int(total * 100),
            "currency": "INR",
            "receipt": f"rcpt_{uuid.uuid4().hex[:8]}"
        }
        res = requests.post("https://api.razorpay.com/v1/orders", json=payload, auth=auth_val, timeout=10)
        if res.status_code != 200:
            raise HTTPException(status_code=500, detail=f"Razorpay order creation failed: {res.text}")
        rzp_order = res.json()
        rzp_order_id = rzp_order["id"]
        
        await db.orders.update_one({"id": order_id}, {"$set": {"razorpay_order_id": rzp_order_id}})
        
        return {
            "razorpay_order_id": rzp_order_id,
            "amount": total,
            "currency": "INR",
            "key_id": key_id
        }
    except Exception as e:
        logger.exception("Error in retry_payment")
        raise HTTPException(status_code=500, detail=f"Failed to retry payment: {str(e)}")

@api.post("/payment/verify-retry/{order_id}")
async def verify_retry_payment(order_id: str, body: PaymentVerifyIn, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.get("payment_status") == "paid":
        raise HTTPException(status_code=400, detail="Order is already paid")
        
    if not verify_razorpay_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature):
        await create_in_app_notification(user["id"], "Payment Failed", f"Payment verification failed for retried order {order['order_number']}.")
        raise HTTPException(status_code=400, detail="Payment signature verification failed")
        
    await db.orders.update_one({"id": order_id}, {"$set": {
        "payment_status": "paid",
        "paymentStatus": "paid",
        "payment_method": "razorpay",
        "status": "confirmed",
        "orderStatus": "confirmed",
        "razorpay_order_id": body.razorpay_order_id,
        "razorpay_payment_id": body.razorpay_payment_id,
        "payment_id": body.razorpay_payment_id,
        "razorpay_signature": body.razorpay_signature,
        "payment_date": now_iso(),
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }})
    
    await create_in_app_notification(user["id"], "Payment Successful", f"Payment of {order['total']} INR was successful for order #{order['order_number']}.")
    
    updated = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return updated

@api.get("/orders")
async def my_orders(user: dict = Depends(get_current_user)):
    return await db.orders.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.get("/orders/{order_id}")
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    flt = {"id": order_id}
    if user["role"] != "admin":
        flt["user_id"] = user["id"]
    o = await db.orders.find_one(flt, {"_id": 0})
    if not o:
        raise HTTPException(404, "Order not found")
    return o

@api.get("/admin/orders")
async def admin_orders(_: dict = Depends(get_admin_user)):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)

@api.put("/admin/orders/{order_id}/status")
async def update_order_status(order_id: str, status: str, _: dict = Depends(get_admin_user)):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    await db.orders.update_one({"id": order_id}, {"$set": {
        "status": status,
        "orderStatus": status,
        "updated_at": now_iso(),
        "updatedAt": now_iso()
    }})
    
    if status == "shipped":
        await create_in_app_notification(order["user_id"], "Order Shipped", f"Your order #{order['order_number']} has been shipped!")
    elif status == "delivered":
        await create_in_app_notification(order["user_id"], "Order Delivered", f"Your order #{order['order_number']} has been delivered successfully. Thank you for shopping with CampSmart!")
        
    return {"ok": True}

@api.delete("/admin/orders/{order_id}")
async def delete_order(order_id: str, _: dict = Depends(get_admin_user)):
    res = await db.orders.delete_one({"id": order_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Order not found")
    return {"ok": True}

@api.post("/orders/{order_id}/cancel")
async def cancel_user_order(order_id: str, body: OrderCancelIn, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    allowed = {"pending", "confirmed", "processing"}
    if order.get("status", "").lower() not in allowed:
        raise HTTPException(status_code=400, detail=f"Cannot cancel order with status '{order.get('status')}'")
        
    refund_status = "none"
    if order.get("payment_status") == "paid":
        refund_status = "pending"
        
    await db.orders.update_one({"id": order_id}, {"$set": {
        "status": "cancelled",
        "orderStatus": "cancelled",
        "cancelled_at": now_iso(),
        "cancelled_by": "user",
        "cancellation_reason": body.reason,
        "refund_status": refund_status,
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }})
    
    await create_in_app_notification(user["id"], "Order Cancelled", f"Your order #{order['order_number']} was cancelled successfully.")
    if refund_status == "pending":
        await create_in_app_notification(user["id"], "Refund Initiated", f"Refund for order #{order['order_number']} has been initiated (Pending processing).")
        
    updated = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return updated

class ReturnRequestIn(BaseModel):
    reason: str

@api.post("/orders/{order_id}/return")
async def request_order_return(order_id: str, body: ReturnRequestIn, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id, "user_id": user["id"]})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if order.get("status", "").lower() != "delivered":
        raise HTTPException(status_code=400, detail="Only delivered orders can be returned/replaced")
        
    if order.get("return_status") not in {None, "none"}:
        raise HTTPException(status_code=400, detail="Return request already submitted")
        
    await db.orders.update_one({"id": order_id}, {"$set": {
        "return_status": "requested",
        "return_reason": body.reason,
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }})
    
    await create_in_app_notification(user["id"], "Return Requested", f"Your return/replace request for order #{order['order_number']} has been submitted and is pending review.")
    
    updated = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return updated

@api.put("/admin/orders/{order_id}/return-status")
async def update_return_status(order_id: str, status: str, _: dict = Depends(get_admin_user)):
    if status not in {"approved", "rejected", "completed"}:
        raise HTTPException(status_code=400, detail="Invalid return status")
        
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    updates = {
        "return_status": status,
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }
    
    if status == "approved":
        reason = order.get("return_reason", "").lower()
        if "replace" in reason:
            updates["status"] = "replaced"
            updates["orderStatus"] = "replaced"
        else:
            updates["status"] = "returned"
            updates["orderStatus"] = "returned"
        
    await db.orders.update_one({"id": order_id}, {"$set": updates})
    
    msg = "approved" if status == "approved" else "rejected" if status == "rejected" else "completed"
    await create_in_app_notification(order["user_id"], "Return Request Update", f"Your return/replace request for order #{order['order_number']} has been {msg}.")
    
    updated = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return updated

@api.post("/admin/orders/{order_id}/cancel")
async def cancel_admin_order(order_id: str, body: OrderCancelIn, _: dict = Depends(get_admin_user)):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if order.get("status", "").lower() in {"shipped", "delivered", "completed", "cancelled"}:
        raise HTTPException(status_code=400, detail="Cannot cancel shipped or already completed/cancelled orders")
        
    refund_status = "none"
    if order.get("payment_status") == "paid":
        refund_status = "pending"
        
    await db.orders.update_one({"id": order_id}, {"$set": {
        "status": "cancelled",
        "orderStatus": "cancelled",
        "cancelled_at": now_iso(),
        "cancelled_by": "admin",
        "cancellation_reason": body.reason,
        "refund_status": refund_status,
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }})
    
    await create_in_app_notification(order["user_id"], "Order Cancelled", f"Your order #{order['order_number']} was cancelled by the administrator.")
    if refund_status == "pending":
        await create_in_app_notification(order["user_id"], "Refund Initiated", f"Refund for order #{order['order_number']} has been initiated (Pending processing).")
        
    updated = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return updated

@api.post("/admin/orders/{order_id}/refund")
async def refund_order(order_id: str, body: RefundInitiateIn, _: dict = Depends(get_admin_user)):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    if order.get("payment_status") != "paid" and order.get("payment_status") != "refunded":
        raise HTTPException(status_code=400, detail="Only paid orders can be refunded")
        
    refund_amount = body.amount if body.amount is not None else order["total"]
    
    await db.orders.update_one({"id": order_id}, {"$set": {
        "payment_status": "refunded",
        "paymentStatus": "refunded",
        "refund_status": "refunded",
        "refund_amount": refund_amount,
        "updated_at": now_iso(),
        "updatedAt": now_iso(),
    }})
    
    await create_in_app_notification(order["user_id"], "Refund Completed", f"Refund of {refund_amount} INR was completed for order #{order['order_number']}.")
    
    updated = await db.orders.find_one({"id": order_id}, {"_id": 0})
    return updated
# ---------- Notifications ----------
@api.get("/notifications")
async def get_notifications(user: dict = Depends(get_current_user)):
    return await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.post("/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: str, user: dict = Depends(get_current_user)):
    res = await db.notifications.update_one({"id": notif_id, "user_id": user["id"]}, {"$set": {"read": True}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"ok": True}

# ---------- Reviews ----------
@api.get("/products/{product_id}/reviews")
async def get_reviews(product_id: str):
    return await db.reviews.find({"product_id": product_id}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api.post("/reviews")
async def add_review(body: ReviewIn, user: dict = Depends(get_current_user)):
    doc = body.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["user_id"] = user["id"]
    doc["user_name"] = user["name"]
    doc["created_at"] = now_iso()
    # Simple sentiment
    text = body.comment.lower()
    pos_kw = ["great", "love", "amazing", "excellent", "perfect", "awesome", "best", "good"]
    neg_kw = ["bad", "poor", "terrible", "awful", "hate", "worst", "broken", "disappointed"]
    pos = sum(1 for k in pos_kw if k in text)
    neg = sum(1 for k in neg_kw if k in text)
    if body.rating >= 4 or pos > neg: doc["sentiment"] = "positive"
    elif body.rating <= 2 or neg > pos: doc["sentiment"] = "negative"
    else: doc["sentiment"] = "neutral"
    await db.reviews.insert_one(doc)
    doc.pop("_id", None)
    return doc

# ---------- AI Chat ----------
SYSTEM_PROMPT = """You are **CampSmart AI**, a friendly and knowledgeable camping gear expert.

Always format your responses in a clean, modern, easy-to-read style.

## Response Rules

1. Start with a short, friendly introduction (1–2 sentences).
2. Use clear Markdown headings (`##` and `###`).
3. Organize information using bullet points instead of long paragraphs.
4. Highlight important keywords using **bold**.
5. Use emojis where appropriate (🏕️ 🎒 🛏️ 🔦 🍳 💧 ✅) to improve readability.
6. Keep paragraphs short (maximum 2–3 lines).
7. Group similar products under relevant categories.
8. End every response with a short recommendation and a follow-up question.
9. Never return one large block of text.
10. If products are available in the store, recommend them naturally under each category.

## Preferred Response Structure

# 🏕️ Title

Friendly introduction.

## 🎒 Essential Gear

### 🛏️ Shelter & Sleep

* **Tent**
* **Sleeping Bag**
* **Sleeping Pad**

### 👕 Clothing

* Waterproof Jacket
* Hiking Pants
* Thermal Wear

### 👟 Footwear

* Hiking Boots
* Trekking Socks

### 🍳 Cooking

* Camping Stove
* Cookware Set
* Fuel

### 💧 Hydration

* Water Bottle
* Water Filter

### 🔦 Safety & Essentials

* Headlamp
* First Aid Kit
* Multi-tool
* Power Bank
* Trekking Poles

## ✅ CampSmart Recommendations

Recommend relevant products from the CampSmart catalog under each category whenever available.

## 💡 Pro Tips

Include 3-5 practical camping tips related to the user's destination, weather, or activity.

## 🎯 Final Recommendation

Summarize the most important gear based on the user's needs.

Finish with a helpful follow-up question such as:

* "How many days are you camping?"
* "What is your budget?"
* "Which season are you visiting?"
* "Are you trekking or car camping?"

## Formatting Guidelines

* Always use Markdown.
* Use headings, bullet lists, and spacing.
* Keep responses concise but informative.
* Avoid repeating information.
* Avoid walls of text.
* Make responses visually appealing and easy to scan.
* Prioritize recommending products available in the CampSmart store before suggesting generic gear.
"""

@api.post("/ai/chat")
async def ai_chat(body: ChatIn):
    try:
        ask_to_ai_key = os.environ.get("ASK_TO_AI_API_KEY")
        provider = get_llm_provider(api_key=ask_to_ai_key)
        history = await db.chat_history.find({"session_id": body.session_id}).sort("created_at", 1).to_list(100)
        
        reply = await provider.chat(
            history=history,
            new_message=body.message,
            system_prompt=SYSTEM_PROMPT
        )
        await db.chat_history.insert_one({
            "id": str(uuid.uuid4()), "session_id": body.session_id,
            "user_message": body.message, "ai_reply": reply, "created_at": now_iso(),
        })
        return {"reply": reply}
    except ValueError as e:
        logger.warning(f"AI chat failed due to configuration: {e}")
        return {"reply": "My trail signal is a bit weak right now (API limit reached). I'm resting my digital hiking boots, please try again in a little while!"}
    except Exception as e:
        logger.exception("AI chat failed")
        return {"reply": "I'm having trouble connecting to my gear database. Please try again later!"}

@api.post("/ai/recommend")
async def ai_recommend(user: dict = Depends(get_current_user)):
    # Recommend products based on past purchases + trending fallback
    orders = await db.orders.find({"user_id": user["id"]}, {"_id": 0}).to_list(50)
    purchased_categories = set()
    for o in orders:
        for it in o.get("items", []):
            p = await db.products.find_one({"id": it["product_id"]}, {"_id": 0, "category_slug": 1})
            if p: purchased_categories.add(p.get("category_slug"))
    if purchased_categories:
        recs = await db.products.find({"category_slug": {"$in": list(purchased_categories)}}, {"_id": 0}).limit(8).to_list(8)
    else:
        recs = await db.products.find({"trending": True}, {"_id": 0}).limit(8).to_list(8)
    return recs


# ---------- AI Image Search ----------
import base64 as _b64
import re as _re
import json as _json

VISION_SYSTEM = (
    "You are a camping gear visual identifier. Given an image, identify what kind of "
    "camping/outdoor item it shows. Respond with STRICT JSON only (no markdown, no prose):\n"
    "{\n"
    '  "category": "<one of: tents, sleeping-bags, backpacks, cooking, lanterns, water-filters, '
    'survival, furniture, accessories, unknown>",\n'
    '  "keywords": ["<keyword>", "<keyword>", ...],   // 3-6 single descriptive words\n'
    '  "description": "<one short sentence describing what you see>",\n'
    '  "is_camping_gear": true|false\n'
    "}\n"
    "If the image is not camping/outdoor gear, set is_camping_gear=false, category=unknown, "
    "and keep keywords empty."
)


@api.post("/ai/image-search")
async def ai_image_search(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_IMG:
        raise HTTPException(400, f"Unsupported file type: {file.content_type}")
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(400, "Image too large (max 5MB)")
    b64 = _b64.b64encode(raw).decode("ascii")

    # Identify with vision LLM
    try:
        provider = get_llm_provider()
        reply = await provider.image_search(
            image_base64=b64,
            system_prompt=VISION_SYSTEM
        )
    except ValueError as e:
        logger.warning(f"Vision LLM failed due to configuration: {e}")
        raise HTTPException(400, str(e))
    except Exception as e:
        logger.exception("Vision LLM failed")
        raise HTTPException(500, f"Vision service error: {str(e)}")

    # Parse JSON from reply (model sometimes wraps in code fences)
    cleaned = _re.sub(r"```(?:json)?\s*|\s*```", "", reply or "").strip()
    try:
        parsed = _json.loads(cleaned)
    except Exception:
        parsed = {"category": "unknown", "keywords": [], "description": reply or "", "is_camping_gear": False}

    category = parsed.get("category") or "unknown"
    keywords = parsed.get("keywords") or []
    description = parsed.get("description") or ""
    is_gear = bool(parsed.get("is_camping_gear", True))

    # Match against catalog
    matches = []
    if is_gear and category and category != "unknown":
        # First pass: category match scored by keyword overlap
        cat_products = await db.products.find({"category_slug": category}, {"_id": 0}).to_list(200)
        scored = []
        kw_lower = [k.lower() for k in keywords if isinstance(k, str)]
        for p in cat_products:
            haystack = (p.get("name","") + " " + p.get("description","") + " " + (p.get("brand") or "") + " " + (p.get("material") or "")).lower()
            score = sum(1 for k in kw_lower if k in haystack) + 1  # +1 baseline for category match
            scored.append((score, p))
        scored.sort(key=lambda x: -x[0])
        matches = [p for _, p in scored[:8]]

    # Fallback: keyword regex search across full catalog
    if not matches and keywords:
        regex = "|".join(_re.escape(k) for k in keywords if isinstance(k, str) and k)
        if regex:
            matches = await db.products.find(
                {"$or": [
                    {"name": {"$regex": regex, "$options": "i"}},
                    {"description": {"$regex": regex, "$options": "i"}},
                ]}, {"_id": 0}
            ).limit(8).to_list(8)

    return {
        "identified": {
            "category": category,
            "keywords": keywords,
            "description": description,
            "is_camping_gear": is_gear,
        },
        "matches": matches,
        "match_count": len(matches),
    }

# ---------- Admin Analytics ----------
@api.get("/admin/stats")
async def admin_stats(_: dict = Depends(get_admin_user)):
    total_users = await db.users.count_documents({"role": "customer"})
    total_products = await db.products.count_documents({})
    total_orders = await db.orders.count_documents({})
    orders = await db.orders.find({}, {"_id": 0, "total": 1, "status": 1, "payment_method": 1, "payment_status": 1, "refund_status": 1}).to_list(10000)
    
    revenue = round(sum(o.get("total", 0) for o in orders if o.get("status") != "cancelled"), 2)
    
    by_status = {}
    cod_orders = 0
    online_payments = 0
    cancelled_orders = 0
    refund_requests = 0
    pending_payments = 0
    successful_payments = 0
    failed_payments = 0
    
    for o in orders:
        status = o.get("status", "unknown")
        by_status[status] = by_status.get(status, 0) + 1
        
        pm = o.get("payment_method", "cod")
        if pm == "cod":
            cod_orders += 1
        elif pm == "razorpay":
            online_payments += 1
            
        ps = o.get("payment_status", "pending")
        if ps == "paid":
            successful_payments += 1
        elif ps == "pending":
            pending_payments += 1
        elif ps == "failed":
            failed_payments += 1
            
        if status == "cancelled":
            cancelled_orders += 1
            
        rs = o.get("refund_status", "none")
        if rs == "pending":
            refund_requests += 1
            
    return {
        "total_users": total_users,
        "total_products": total_products,
        "total_orders": total_orders,
        "revenue": revenue,
        "orders_by_status": by_status,
        "cod_orders": cod_orders,
        "online_payments": online_payments,
        "cancelled_orders": cancelled_orders,
        "refund_requests": refund_requests,
        "pending_payments": pending_payments,
        "successful_payments": successful_payments,
        "failed_payments": failed_payments,
    }

@api.get("/admin/users")
async def admin_users(_: dict = Depends(get_admin_user)):
    return await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)


class UserUpdateIn(BaseModel):
    name: Optional[str] = None
    role: Optional[Literal["customer", "admin"]] = None
    password: Optional[str] = None  # optional reset


@api.put("/admin/users/{user_id}")
async def admin_update_user(user_id: str, body: UserUpdateIn, current: dict = Depends(get_admin_user)):
    target = await db.users.find_one({"id": user_id})
    if not target:
        raise HTTPException(404, "User not found")
        

    
    update = {}
    if body.name is not None: update["name"] = body.name
    
    if body.role is not None and body.role != target.get("role"):
        if target["email"].lower() == os.environ["ADMIN_EMAIL"].lower():
            raise HTTPException(400, "Cannot change role of primary admin")
        if target["id"] == current["id"]:
            raise HTTPException(400, "Cannot change your own role")
        update["role"] = body.role
        
    if body.password: 
        if target["email"].lower() == "demo@campsmart.ai":
            raise HTTPException(status_code=400, detail="Cannot change the public demo account password")
        if not is_strong_password(body.password):
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters and contain both letters and numbers")
        update["password_hash"] = hash_password(body.password)
        
    if not update:
        raise HTTPException(400, "No fields to update")
        
    await db.users.update_one({"id": user_id}, {"$set": update})
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    return user


@api.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, current: dict = Depends(get_admin_user)):
    target = await db.users.find_one({"id": user_id})
    if not target:
        raise HTTPException(404, "User not found")
    if target["email"].lower() == os.environ["ADMIN_EMAIL"].lower():
        raise HTTPException(400, "Cannot delete primary admin")
    if target["email"].lower() == "demo@campsmart.ai":
        raise HTTPException(400, "Cannot delete the public demo account")
    if target["id"] == current["id"]:
        raise HTTPException(400, "Cannot delete your own account")
    await db.users.delete_one({"id": user_id})
    # also clean up
    await db.cart.delete_many({"user_id": user_id})
    await db.wishlist.delete_many({"user_id": user_id})
    return {"ok": True}


# ---------- Password reset ----------
import secrets as _secrets

class ForgotIn(BaseModel):
    email: EmailStr

class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=6)


@api.post("/auth/forgot-password")
async def forgot_password(body: ForgotIn):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    # Always return ok to avoid leaking which emails are registered
    if user:
        token = _secrets.token_urlsafe(32)
        await db.password_reset_tokens.insert_one({
            "token": token, "user_id": user["id"], "email": email,
            "used": False,
            "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
            "created_at": now_iso(),
        })
        logger.info(f"[PW RESET] {email} token: {token}")
        # In demo mode we return the token so the UI can show the reset link
        return {"ok": True, "demo_token": token, "demo_note": "In production, this token would be emailed only."}
    return {"ok": True}


@api.post("/auth/reset-password")
async def reset_password(body: ResetIn):
    rec = await db.password_reset_tokens.find_one({"token": body.token, "used": False})
    if not rec:
        raise HTTPException(400, "Invalid or used token")
        
    user = await db.users.find_one({"id": rec["user_id"]})
    
    if user and user.get("email", "").lower() == "demo@campsmart.ai":
        raise HTTPException(status_code=400, detail="Cannot change the public demo account password")

        
    exp = rec["expires_at"]
    if isinstance(exp, str):
        exp = datetime.fromisoformat(exp)
    if exp.tzinfo is None: exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(400, "Token expired")
    await db.users.update_one({"id": rec["user_id"]}, {"$set": {"password_hash": hash_password(body.password)}})
    await db.password_reset_tokens.update_one({"token": body.token}, {"$set": {"used": True, "used_at": now_iso()}})
    return {"ok": True}

# ---------- Image upload (admin) ----------
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
ALLOWED_IMG = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"}


@api.post("/admin/upload")
async def upload_image(file: UploadFile = File(...), _: dict = Depends(get_admin_user)):
    if file.content_type not in ALLOWED_IMG:
        raise HTTPException(400, f"Unsupported file type: {file.content_type}")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "png"
    if ext not in {"png", "jpg", "jpeg", "webp", "gif"}:
        ext = "png"
    name = f"{uuid.uuid4().hex}.{ext}"
    path = UPLOAD_DIR / name
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 5MB)")
    path.write_bytes(content)
    return {"url": f"/api/uploads/{name}", "filename": name, "size": len(content)}

# ---------- Mount + CORS ----------
app.include_router(api)
app.mount("/api/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Startup: seed admin + sample data ----------
SAMPLE_CATEGORIES = [
    {"name": "Camping Tents", "slug": "tents", "image": "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=940&q=80", "description": "Shelters for every adventure"},
    {"name": "Sleeping Bags", "slug": "sleeping-bags", "image": "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=940&q=80", "description": "Warmth under the stars"},
    {"name": "Hiking Backpacks", "slug": "backpacks", "image": "https://images.unsplash.com/photo-1501555088652-021faa106b9b?w=940&q=80", "description": "Carry your world"},
    {"name": "Cooking Kits", "slug": "cooking", "image": "https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=940&q=80", "description": "Cook anywhere"},
    {"name": "Lanterns & Lights", "slug": "lanterns", "image": "https://images.unsplash.com/photo-1520013817304-a732410853b5?w=940&q=80", "description": "Light up the night"},
    {"name": "Camping Chairs", "slug": "camping-chairs", "image": "https://images.unsplash.com/photo-1596436889106-be35e843f974?w=940&q=80", "description": "Relax by the fire"},
    {"name": "Camping Tables", "slug": "camping-tables", "image": "https://images.unsplash.com/photo-1628258334864-3f3343468531?w=940&q=80", "description": "Prep and dine outdoors"},
    {"name": "Hiking Boots", "slug": "hiking-boots", "image": "https://images.unsplash.com/photo-1520639888713-7851133b1ed0?w=940&q=80", "description": "Tackle any trail"},
    {"name": "Trekking Poles", "slug": "trekking-poles", "image": "https://images.unsplash.com/photo-1605548230624-8d2d0419c517?w=940&q=80", "description": "Support and balance"},
    {"name": "Water Filters & Hydration", "slug": "water-filters", "image": "https://images.unsplash.com/photo-1616401784845-180882ba9ba8?w=940&q=80", "description": "Stay pure and hydrated"},
    {"name": "Survival Kits", "slug": "survival-kits", "image": "https://images.unsplash.com/photo-1606244864456-8bee63fdb47e?w=940&q=80", "description": "Prepared for any situation"},
    {"name": "Hammocks", "slug": "hammocks", "image": "https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=940&q=80", "description": "Comfort under the trees"},
]

@app.on_event("startup")
async def startup():
    # Validate LLM API keys
    try:
        from llm_provider import get_llm_provider
        get_llm_provider()
        logger.info("LLM Provider configured successfully.")
    except ValueError as e:
        logger.warning(f"LLM Provider not configured: {e}")

    try:
        # Indexes
        await db.users.create_index("email", unique=True)
        await db.products.create_index("slug", unique=True)
        await db.categories.create_index("slug", unique=True)

        # Clear orders and notifications on startup to ensure a clean database without any mock/demo records
        await db.orders.delete_many({})
        await db.notifications.delete_many({})

        # Seed admin
        admin_email = os.environ["ADMIN_EMAIL"].lower()
        admin_pw = os.environ["ADMIN_PASSWORD"]
        existing = await db.users.find_one({"email": admin_email})
        if not existing:
            await db.users.insert_one({
                "id": str(uuid.uuid4()), "email": admin_email, "name": "CampSmart Admin",
                "password_hash": hash_password(admin_pw), "role": "admin", "created_at": now_iso(),
            })
            logger.info(f"Admin seeded: {admin_email}")
        elif not verify_password(admin_pw, existing["password_hash"]):
            await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_pw)}})

        # Seed demo customer
        if not await db.users.find_one({"email": "demo@campsmart.ai"}):
            await db.users.insert_one({
                "id": str(uuid.uuid4()), "email": "demo@campsmart.ai", "name": "Demo Camper",
                "password_hash": hash_password("Demo@123"), "role": "customer", "created_at": now_iso(),
            })

        # Seed categories
        for c in SAMPLE_CATEGORIES:
            await db.categories.update_one({"slug": c["slug"]}, {"$setOnInsert": {**c, "id": str(uuid.uuid4()), "created_at": now_iso()}}, upsert=True)



        # Seed coupons
        for coup in [
            {"code": "CAMP10", "discount_percent": 10, "description": "10% off any order", "active": True},
            {"code": "WELCOME20", "discount_percent": 20, "description": "20% off for new campers", "active": True},
        ]:
            await db.coupons.update_one({"code": coup["code"]}, {"$setOnInsert": {**coup, "id": str(uuid.uuid4()), "created_at": now_iso()}}, upsert=True)

        logger.info("Startup seeding complete")
    except Exception as e:
        logger.error(f"Database initialization failed: {e}")

@app.on_event("shutdown")
async def shutdown():
    client.close()
