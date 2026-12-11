"""Customer shop: guest checkout, UPI QR payment, order tracking, and seller order management."""
import re
import secrets
from datetime import datetime
from typing import List, Optional
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Business, Order, OrderItem, PaymentProfile, Product, User
from ..auth import get_current_user
from ..services import notify, notify_admins
from .. import delivery

router = APIRouter(prefix="/api", tags=["Shop & Payments"])

UPI_RE = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9]{1,32}$")
SELLER_ROLES = {"entrepreneur", "founder", "admin"}
STATUS_FLOW = ["Pending Payment", "Payment Submitted", "Paid", "Shipped", "Delivered", "Cancelled"]


# ---------------------------------------------------------------- schemas
class CartLine(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=50)


class CheckoutIn(BaseModel):
    customer_name: str = Field(min_length=2, max_length=150)
    customer_phone: str
    customer_email: Optional[str] = None
    shipping_address: str = Field(min_length=8, max_length=500)
    items: List[CartLine] = Field(min_length=1, max_length=40)


class PaymentConfirmIn(BaseModel):
    customer_phone: str
    payment_ref: str = Field(min_length=6, max_length=40)


class PhoneIn(BaseModel):
    customer_phone: str


class StatusIn(BaseModel):
    status: str


class PaymentProfileIn(BaseModel):
    business_id: int
    upi_id: str
    payee_name: Optional[str] = None


# ---------------------------------------------------------------- helpers
def _digits(p: str) -> str:
    return re.sub(r"\D", "", p or "")[-10:]


def _upi_for(db: Session, business: Business) -> Optional[dict]:
    prof = db.query(PaymentProfile).filter(PaymentProfile.business_id == business.id).first()
    if prof:
        return {"upi_id": prof.upi_id, "payee_name": prof.payee_name or business.business_name}
    default = delivery._env("DEFAULT_UPI_ID")  # optional demo/fallback payee set in .env
    if default:
        return {"upi_id": default, "payee_name": delivery._env("DEFAULT_UPI_NAME", "WE-Empower")}
    return None


def _upi_link(upi: Optional[dict], order: Order) -> Optional[str]:
    """Standard UPI deep link: any UPI app that scans this QR opens with payee, amount and note filled in."""
    if not upi:
        return None
    return (f"upi://pay?pa={quote(upi['upi_id'], safe='@')}&pn={quote(upi['payee_name'])}"
            f"&am={order.total_amount:.2f}&cu=INR&tn={quote('Order ' + order.order_no)}&tr={order.order_no}")


def _order_out(db: Session, o: Order, with_payment: bool = True) -> dict:
    upi = _upi_for(db, o.business) if o.business else None
    out = {
        "order_no": o.order_no,
        "id": o.id,
        "seller": o.business.business_name if o.business else None,
        "status": o.status,
        "total_amount": o.total_amount,
        "customer_name": o.customer_name,
        "customer_phone": o.customer_phone,
        "customer_email": o.customer_email,
        "shipping_address": o.shipping_address,
        "payment_ref": o.payment_ref,
        "created_at": o.created_at.isoformat() if o.created_at else None,
        "paid_at": o.paid_at.isoformat() if o.paid_at else None,
        "items": [{"title": i.title, "unit_price": i.unit_price, "quantity": i.quantity,
                   "image_url": i.image_url} for i in o.items],
    }
    if with_payment and o.status == "Pending Payment":
        out["upi_link"] = _upi_link(upi, o)
        out["payee_name"] = upi["payee_name"] if upi else None
        out["upi_id"] = upi["upi_id"] if upi else None
    return out


def _new_order_no(db: Session) -> str:
    while True:
        no = "WE" + secrets.token_hex(3).upper()
        if not db.query(Order).filter(Order.order_no == no).first():
            return no


def _message_customer(o: Order, title: str, text: str):
    """Email / SMS the customer (they gave these details at checkout)."""
    phone = delivery.normalize_phone(o.customer_phone)
    delivery.dispatch(o.customer_email, phone, bool(o.customer_email), bool(phone), title, text, "order")


def _restore_stock(db: Session, o: Order):
    for it in o.items:
        p = db.query(Product).filter(Product.id == it.product_id).first() if it.product_id else None
        if p:
            p.inventory_count = (p.inventory_count or 0) + it.quantity


# ---------------------------------------------------------------- customer endpoints
@router.post("/orders", status_code=201)
def checkout(body: CheckoutIn, db: Session = Depends(get_db)):
    """Create orders from a cart. One order is created per seller, each paid to that seller's UPI."""
    phone = _digits(body.customer_phone)
    if len(phone) != 10:
        raise HTTPException(400, "Enter a valid 10-digit mobile number")
    email = (body.customer_email or "").strip() or None
    if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        raise HTTPException(400, "Enter a valid email address")

    # merge duplicate lines, lock in prices from the database (never trust the client)
    qty = {}
    for line in body.items:
        qty[line.product_id] = qty.get(line.product_id, 0) + line.quantity
    products = {p.id: p for p in db.query(Product).filter(Product.id.in_(qty.keys())).all()}
    by_seller = {}
    for pid, q in qty.items():
        p = products.get(pid)
        if not p or not p.is_active:
            raise HTTPException(404, f"Product #{pid} is no longer available")
        if (p.inventory_count or 0) < q:
            raise HTTPException(409, f"Only {p.inventory_count or 0} left of '{p.title}'")
        by_seller.setdefault(p.business_id, []).append((p, q))

    orders = []
    for biz_id, lines in by_seller.items():
        o = Order(order_no=_new_order_no(db), business_id=biz_id, customer_name=body.customer_name.strip(),
                  customer_phone=phone, customer_email=email, shipping_address=body.shipping_address.strip(),
                  total_amount=round(sum(p.price * q for p, q in lines), 2))
        db.add(o)
        db.flush()
        for p, q in lines:
            db.add(OrderItem(order_id=o.id, product_id=p.id, title=p.title, unit_price=p.price,
                             quantity=q, image_url=p.image_url))
            p.inventory_count = (p.inventory_count or 0) - q
        orders.append(o)
    db.commit()

    for o in orders:
        db.refresh(o)
        if o.business:
            notify(db, o.business.user_id, "New customer order 🛍️",
                   f"{o.customer_name} placed order {o.order_no} for ₹{o.total_amount:,.0f}. Awaiting payment.",
                   "order", "/dashboard/entrepreneur")
        _message_customer(o, f"Order {o.order_no} placed",
                          f"Thanks {o.customer_name}! Your order of ₹{o.total_amount:,.0f} is placed. "
                          f"Pay by UPI and track it with order no. {o.order_no}.")
    return {"orders": [_order_out(db, o) for o in orders]}


def _find_order(db: Session, order_no: str, phone: str) -> Order:
    o = db.query(Order).filter(Order.order_no == order_no.strip().upper()).first()
    if not o or _digits(phone) != o.customer_phone:
        raise HTTPException(404, "Order not found. Check the order number and mobile number.")
    return o


@router.get("/orders/track")
def track_order(order_no: str, phone: str, db: Session = Depends(get_db)):
    """Public tracking: needs both the order number and the mobile number used at checkout."""
    return _order_out(db, _find_order(db, order_no, phone))


@router.post("/orders/{order_no}/payment")
def submit_payment(order_no: str, body: PaymentConfirmIn, db: Session = Depends(get_db)):
    """Customer says 'I paid' and supplies the UPI transaction reference; the seller then verifies it."""
    o = _find_order(db, order_no, body.customer_phone)
    if o.status not in ("Pending Payment", "Payment Submitted"):
        raise HTTPException(400, f"This order is already {o.status}")
    ref = body.payment_ref.strip()
    if not re.match(r"^[A-Za-z0-9]{6,40}$", ref):
        raise HTTPException(400, "Enter the UPI transaction ID / UTR (letters and numbers only)")
    dup = db.query(Order).filter(Order.payment_ref == ref, Order.id != o.id).first()
    if dup:
        raise HTTPException(409, "This transaction ID was already used for another order")
    o.payment_ref = ref
    o.status = "Payment Submitted"
    db.commit()
    if o.business:
        notify(db, o.business.user_id, "Payment to verify 💳",
               f"Order {o.order_no}: customer reports paying ₹{o.total_amount:,.0f} (ref {ref}). "
               f"Check your UPI app and mark it Paid.", "order", "/dashboard/entrepreneur")
    return _order_out(db, o)


@router.post("/orders/{order_no}/cancel")
def customer_cancel(order_no: str, body: PhoneIn, db: Session = Depends(get_db)):
    """Customers may cancel until the seller has confirmed payment."""
    o = _find_order(db, order_no, body.customer_phone)
    if o.status not in ("Pending Payment", "Payment Submitted"):
        raise HTTPException(400, f"A {o.status} order can't be cancelled here. Please contact the seller.")
    o.status = "Cancelled"
    _restore_stock(db, o)
    db.commit()
    if o.business:
        notify(db, o.business.user_id, "Order cancelled", f"Customer cancelled order {o.order_no}.", "order", "/dashboard/entrepreneur")
    return _order_out(db, o)


# ---------------------------------------------------------------- seller endpoints
def _my_business_ids(db: Session, user: User):
    q = db.query(Business)
    if user.role != "admin":
        q = q.filter(Business.user_id == user.id)
    return [b.id for b in q.all()]


@router.get("/seller/orders")
def seller_orders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role not in SELLER_ROLES:
        raise HTTPException(403, "Seller accounts only")
    ids = _my_business_ids(db, user)
    rows = db.query(Order).filter(Order.business_id.in_(ids)).order_by(Order.created_at.desc()).limit(200).all() if ids else []
    return [_order_out(db, o, with_payment=False) for o in rows]


@router.put("/seller/orders/{order_no}/status")
def seller_set_status(order_no: str, body: StatusIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role not in SELLER_ROLES:
        raise HTTPException(403, "Seller accounts only")
    if body.status not in ("Paid", "Shipped", "Delivered", "Cancelled"):
        raise HTTPException(400, "Status must be Paid, Shipped, Delivered or Cancelled")
    o = db.query(Order).filter(Order.order_no == order_no.upper()).first()
    if not o or o.business_id not in _my_business_ids(db, user):
        raise HTTPException(404, "Order not found")
    if o.status == "Cancelled":
        raise HTTPException(400, "Cancelled orders can't be changed")
    if body.status == "Cancelled":
        if o.status in ("Shipped", "Delivered"):
            raise HTTPException(400, "Shipped orders can't be cancelled")
        _restore_stock(db, o)
    if body.status in ("Shipped", "Delivered") and o.status in ("Pending Payment", "Payment Submitted"):
        raise HTTPException(400, "Mark the order Paid before shipping it")
    if body.status == "Paid" and not o.paid_at:
        o.paid_at = datetime.utcnow()
    o.status = body.status
    db.commit()
    texts = {
        "Paid": f"We received your payment of ₹{o.total_amount:,.0f}. {o.business.business_name} is preparing your order.",
        "Shipped": "Your order has been shipped.",
        "Delivered": "Your order was delivered. Thank you for supporting a women-led business!",
        "Cancelled": "Your order was cancelled by the seller. Contact them if you already paid.",
    }
    _message_customer(o, f"Order {o.order_no}: {body.status}", texts[body.status])
    return _order_out(db, o, with_payment=False)


@router.get("/seller/payment-profiles")
def my_payment_profiles(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role not in SELLER_ROLES:
        raise HTTPException(403, "Seller accounts only")
    out = []
    for b in db.query(Business).filter(Business.id.in_(_my_business_ids(db, user) or [0])).all():
        prof = db.query(PaymentProfile).filter(PaymentProfile.business_id == b.id).first()
        out.append({"business_id": b.id, "business_name": b.business_name,
                    "upi_id": prof.upi_id if prof else "", "payee_name": (prof.payee_name if prof else "") or ""})
    return out


@router.put("/seller/payment-profile")
def set_payment_profile(body: PaymentProfileIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role not in SELLER_ROLES:
        raise HTTPException(403, "Seller accounts only")
    if body.business_id not in _my_business_ids(db, user):
        raise HTTPException(404, "Business not found")
    upi = body.upi_id.strip()
    if not UPI_RE.match(upi):
        raise HTTPException(400, "Enter a valid UPI ID, like name@bank")
    prof = db.query(PaymentProfile).filter(PaymentProfile.business_id == body.business_id).first()
    if not prof:
        prof = PaymentProfile(business_id=body.business_id, upi_id=upi)
        db.add(prof)
    prof.upi_id = upi
    prof.payee_name = (body.payee_name or "").strip()[:100] or None
    prof.updated_at = datetime.utcnow()
    db.commit()
    return {"business_id": body.business_id, "upi_id": prof.upi_id, "payee_name": prof.payee_name or ""}
