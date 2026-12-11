from typing import Dict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Product, PlatformListing, User
from ..schemas import PlatformListingCreate
from ..auth import get_current_user
from ..services import build_comparison, notify, generate_sample_listings

router = APIRouter(prefix="/api", tags=["Price Comparison"])


def _owner_or_admin(product: Product, user: User):
    owner_id = product.business.user_id if product.business else None
    if user.role != "admin" and owner_id != user.id:
        raise HTTPException(status_code=403, detail="Only the product owner or an admin can change comparison data")


@router.get("/products/{product_id}/compare")
def compare_product(product_id: int, db: Session = Depends(get_db)):
    """Compare a marketplace product with similar items on other selling platforms."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    listings = db.query(PlatformListing).filter(PlatformListing.product_id == product_id).all()
    return build_comparison(product, listings)


@router.get("/marketplace/insights")
def marketplace_insights(db: Session = Depends(get_db)) -> Dict[str, dict]:
    """Compact price-position summary for every active product (used for marketplace badges)."""
    out = {}
    for p in db.query(Product).filter(Product.is_active == True).all():
        c = build_comparison(p, p.platform_listings)
        out[str(p.id)] = {
            "level": c["level"],
            "verdict": c["verdict"],
            "platform_count": c["platform_count"],
            "our_rank": c["our_rank"],
            "lowest_platform": c["lowest_platform"],
            "lowest_platform_price": c["lowest_platform_price"],
            "average_market_price": c["average_market_price"],
        }
    return out


@router.post("/products/{product_id}/compare/listings", status_code=status.HTTP_201_CREATED)
def add_platform_listing(
    product_id: int,
    body: PlatformListingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Owner/admin: record a real price for this item on another platform (replaces an existing entry)."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    _owner_or_admin(product, current_user)
    if body.price <= 0:
        raise HTTPException(status_code=400, detail="Price must be greater than zero")
    platform = body.platform.strip()
    if not platform:
        raise HTTPException(status_code=400, detail="Platform name is required")
    if body.rating is not None and not (0 <= body.rating <= 5):
        raise HTTPException(status_code=400, detail="Rating must be between 0 and 5")

    listing = db.query(PlatformListing).filter(
        PlatformListing.product_id == product_id,
        PlatformListing.platform.ilike(platform),
    ).first()
    if not listing:
        listing = PlatformListing(product_id=product_id, platform=platform)
        db.add(listing)
    listing.listing_title = body.listing_title or f"{platform} listing"
    listing.price = body.price
    listing.shipping_fee = body.shipping_fee
    listing.rating = body.rating
    listing.url = body.url
    listing.in_stock = body.in_stock
    listing.is_sample = False
    from datetime import datetime
    listing.last_checked = datetime.utcnow()
    db.commit()
    db.refresh(listing)

    landed = listing.price + (listing.shipping_fee or 0)
    if landed < product.price * 0.9 and product.business:
        notify(
            db, product.business.user_id,
            "Competitor is undercutting you",
            f"'{product.title}' sells for ₹{landed:,.0f} on {listing.platform}, "
            f"{(product.price - landed) / product.price * 100:.0f}% below your ₹{product.price:,.0f}.",
            "price", "/?view=marketplace",
        )
    return build_comparison(product, db.query(PlatformListing).filter(PlatformListing.product_id == product_id).all())


@router.delete("/compare/listings/{listing_id}")
def delete_platform_listing(
    listing_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    listing = db.query(PlatformListing).filter(PlatformListing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    _owner_or_admin(listing.product, current_user)
    db.delete(listing)
    db.commit()
    return {"deleted": True}


@router.post("/products/{product_id}/compare/benchmark")
def regenerate_benchmark(
    product_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Owner/admin: fill in any missing platforms with indicative sample benchmarks."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    _owner_or_admin(product, current_user)
    added = generate_sample_listings(db, product)
    db.refresh(product)
    return {"added": added, **build_comparison(product, product.platform_listings)}
