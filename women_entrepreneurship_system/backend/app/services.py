"""Shared helpers: notifications and cross-platform price benchmarking."""
import hashlib
from datetime import datetime
from typing import Optional, Iterable
from urllib.parse import quote_plus

from sqlalchemy.orm import Session

from .models import Notification, User, PlatformListing, Product, NotificationPref
from . import delivery


# ===================== NOTIFICATIONS =====================
def notify(
    db: Session,
    user_id: Optional[int],
    title: str,
    message: str,
    ntype: str = "info",
    link: Optional[str] = None,
    commit: bool = True,
) -> Optional[Notification]:
    """Create a notification for one user. Never raises into the calling request."""
    if not user_id:
        return None
    try:
        n = Notification(user_id=user_id, title=title[:200], message=message, type=ntype, link=link)
        db.add(n)
        if commit:
            db.commit()
        _deliver_external(db, user_id, title, message, ntype)
        return n
    except Exception as exc:  # notifications must never break the main action
        db.rollback()
        print(f"Notification note: {exc}")
        return None


def _deliver_external(db: Session, user_id: int, title: str, message: str, ntype: str) -> None:
    """Send the same notification by email / SMS if the user opted in. Never raises."""
    try:
        pref = db.query(NotificationPref).filter(NotificationPref.user_id == user_id).first()
        if not pref or not (pref.email_enabled or pref.sms_enabled):
            return
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return
        delivery.dispatch(user.email, delivery.normalize_phone(user.phone),
                          pref.email_enabled, pref.sms_enabled, title, message, ntype)
    except Exception as exc:
        print(f"Delivery note: {exc}")


def notify_many(db: Session, user_ids: Iterable[int], title: str, message: str,
                ntype: str = "info", link: Optional[str] = None) -> int:
    count = 0
    for uid in set(user_ids):
        if notify(db, uid, title, message, ntype, link, commit=False):
            count += 1
    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        print(f"Notification note: {exc}")
        return 0
    return count


def notify_admins(db: Session, title: str, message: str, ntype: str = "info", link: Optional[str] = None) -> int:
    ids = [u.id for u in db.query(User).filter(User.role == "admin", User.is_active == True).all()]
    return notify_many(db, ids, title, message, ntype, link)


# ===================== PLATFORM BENCHMARKS =====================
# platform -> (price multiplier vs. our price, free-shipping threshold, shipping fee below it, search URL template)
PLATFORMS = {
    "Amazon India":    (1.06, 499, 49, "https://www.amazon.in/s?k={q}"),
    "Flipkart":        (1.02, 500, 40, "https://www.flipkart.com/search?q={q}"),
    "Meesho":          (0.88, 0, 0, "https://www.meesho.com/search?q={q}"),
    "Etsy India":      (1.22, 10**9, 199, "https://www.etsy.com/in-en/search?q={q}"),
    "Myntra":          (1.12, 799, 79, "https://www.myntra.com/{q}"),
    "BigBasket":       (1.00, 500, 30, "https://www.bigbasket.com/ps/?q={q}"),
    "JioMart":         (0.96, 499, 40, "https://www.jiomart.com/search/{q}"),
    "IndiaMART":       (1.10, 0, 0, "https://dir.indiamart.com/search.mp?ss={q}"),
    "TradeIndia":      (1.04, 0, 0, "https://www.tradeindia.com/search.html?keyword={q}"),
    "Amazon Business": (1.15, 0, 0, "https://www.amazon.in/s?k={q}"),
}

CATEGORY_PLATFORMS = {
    "handicrafts": ["Amazon India", "Flipkart", "Meesho", "Etsy India"],
    "fashion": ["Amazon India", "Flipkart", "Myntra", "Meesho"],
    "food": ["Amazon India", "Flipkart", "BigBasket", "JioMart"],
    "tech": ["IndiaMART", "TradeIndia", "Amazon Business"],
}


def platforms_for_category(category: Optional[str]) -> list:
    c = (category or "").lower()
    if "fashion" in c or "apparel" in c or "textile" in c:
        return CATEGORY_PLATFORMS["fashion"]
    if "food" in c or "bever" in c or "organic" in c:
        return CATEGORY_PLATFORMS["food"]
    if "tech" in c or "health" in c or "software" in c:
        return CATEGORY_PLATFORMS["tech"]
    return CATEGORY_PLATFORMS["handicrafts"]


def _unit(seed: str) -> float:
    """Deterministic float in [0, 1) derived from a string."""
    return int(hashlib.md5(seed.encode("utf-8")).hexdigest()[:8], 16) / 0xFFFFFFFF


def generate_sample_listings(db: Session, product: Product, commit: bool = True) -> int:
    """Create indicative benchmark listings for a product on comparable platforms.

    Prices are *estimates* (deterministic per product + platform) flagged is_sample=True.
    Platforms that already have a listing for the product are left untouched.
    """
    existing = {l.platform for l in db.query(PlatformListing).filter(PlatformListing.product_id == product.id).all()}
    created = 0
    for platform in platforms_for_category(product.category):
        if platform in existing:
            continue
        mult, free_over, fee, url_tpl = PLATFORMS[platform]
        jitter = 0.92 + 0.16 * _unit(f"{product.title}|{platform}|price")  # 0.92 .. 1.08
        price = max(1.0, round(product.price * mult * jitter / 5) * 5)
        shipping = 0.0 if price >= free_over else float(fee)
        rating = round(3.8 + 0.9 * _unit(f"{product.title}|{platform}|rating"), 1)
        db.add(PlatformListing(
            product_id=product.id,
            platform=platform,
            listing_title=f"Similar: {product.title}",
            price=float(price),
            shipping_fee=shipping,
            rating=rating,
            url=url_tpl.format(q=quote_plus(product.title)),
            in_stock=_unit(f"{product.title}|{platform}|stock") > 0.1,
            is_sample=True,
            last_checked=datetime.utcnow(),
        ))
        created += 1
    if commit and created:
        db.commit()
    return created


def build_comparison(product: Product, listings: list) -> dict:
    """Compare our price with every platform listing (price + shipping = landed cost)."""
    our_total = float(product.price)
    rows = []
    for l in listings:
        total = float(l.price) + float(l.shipping_fee or 0)
        rows.append({
            "id": l.id,
            "platform": l.platform,
            "listing_title": l.listing_title,
            "price": float(l.price),
            "shipping_fee": float(l.shipping_fee or 0),
            "total": total,
            "rating": l.rating,
            "url": l.url,
            "in_stock": bool(l.in_stock),
            "is_sample": bool(l.is_sample),
            "last_checked": l.last_checked.isoformat() if l.last_checked else None,
            "diff_amount": round(total - our_total, 2),          # + means platform is dearer than us
            "diff_pct": round((total - our_total) / our_total * 100, 1) if our_total else 0.0,
        })
    rows.sort(key=lambda r: r["total"])

    totals = [r["total"] for r in rows]
    avg = round(sum(totals) / len(totals), 2) if totals else None
    cheaper = [r for r in rows if r["total"] < our_total]
    rank = len(cheaper) + 1  # our position among (platforms + us), 1 = cheapest

    if not rows:
        verdict, level = "No comparable listings yet. Add platform prices to benchmark this item.", "none"
    else:
        diff_avg = (our_total - avg) / avg * 100 if avg else 0
        if rank == 1:
            verdict, level = f"Best price: cheaper than all {len(rows)} compared platforms.", "best"
        elif diff_avg <= -3:
            verdict, level = f"Competitive: {abs(diff_avg):.0f}% below the platform average.", "good"
        elif diff_avg <= 5:
            verdict, level = "In line with the market average.", "fair"
        else:
            verdict, level = f"Priced {diff_avg:.0f}% above the platform average, consider revisiting the price.", "high"

    return {
        "product_id": product.id,
        "title": product.title,
        "our_price": our_total,
        "category": product.category,
        "platform_count": len(rows),
        "average_market_price": avg,
        "lowest_platform_price": rows[0]["total"] if rows else None,
        "lowest_platform": rows[0]["platform"] if rows else None,
        "our_rank": rank,
        "cheaper_platforms": len(cheaper),
        "verdict": verdict,
        "level": level,
        "has_sample_data": any(r["is_sample"] for r in rows),
        "listings": rows,
    }
