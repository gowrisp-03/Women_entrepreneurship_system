from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Business, Product, User, OrderInquiry
from ..schemas import (
    BusinessCreate, BusinessOut, ProductCreate, ProductOut, 
    OrderInquiryCreate, OrderInquiryOut, to_schema
)
from ..auth import get_current_user, get_optional_current_user, require_roles
from ..services import notify, notify_admins, generate_sample_listings, build_comparison

router = APIRouter(prefix="/api", tags=["Businesses & Marketplace"])


# ===================== BUSINESS ENDPOINTS =====================
@router.get("/businesses", response_model=List[BusinessOut])
def list_businesses(
    category: Optional[str] = None,
    stage: Optional[str] = None,
    city: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """List registered women-owned businesses with optional filtering."""
    query = db.query(Business)
    if category and category.lower() != "all":
        query = query.filter(Business.category.ilike(f"%{category}%"))
    if stage and stage.lower() != "all":
        query = query.filter(Business.stage == stage)
    if city:
        query = query.filter(Business.city.ilike(f"%{city}%"))
    if search:
        query = query.filter(
            Business.business_name.ilike(f"%{search}%") | 
            Business.description.ilike(f"%{search}%")
        )
    
    businesses = query.order_by(Business.created_at.desc()).all()
    results = []
    for b in businesses:
        owner_name = b.owner.full_name if b.owner else "Unknown"
        results.append(to_schema(BusinessOut, b, owner_name=owner_name))
    return results


@router.get("/businesses/my", response_model=List[BusinessOut])
def get_my_businesses(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all enterprises registered by the logged-in user."""
    businesses = db.query(Business).filter(Business.user_id == current_user.id).order_by(Business.created_at.desc()).all()
    return [to_schema(BusinessOut, b, owner_name=current_user.full_name) for b in businesses]


@router.get("/businesses/{business_id}", response_model=BusinessOut)
def get_business(business_id: int, db: Session = Depends(get_db)):
    """Retrieve details for a single business."""
    business = db.query(Business).filter(Business.id == business_id).first()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    owner_name = business.owner.full_name if business.owner else "Unknown"
    return to_schema(BusinessOut, business, owner_name=owner_name)


@router.post("/businesses", response_model=BusinessOut, status_code=status.HTTP_201_CREATED)
def create_business(
    b_in: BusinessCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Register a founder venture or entrepreneur enterprise."""
    if current_user.role not in {"founder", "entrepreneur"}:
        raise HTTPException(
            status_code=403,
            detail="Only founder and entrepreneur accounts can register businesses"
        )
    new_business = Business(
        user_id=current_user.id,
        business_name=b_in.business_name,
        category=b_in.category,
        description=b_in.description,
        website_url=b_in.website_url,
        city=b_in.city,
        state=b_in.state,
        stage=b_in.stage,
        annual_revenue=b_in.annual_revenue,
        logo_url=b_in.logo_url or "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=500&auto=format&fit=crop&q=60",
        is_verified=False
    )
    db.add(new_business)
    db.commit()
    db.refresh(new_business)
    notify(db, current_user.id, "Enterprise registered",
           f"'{new_business.business_name}' is awaiting admin verification.", "info", "/?view=marketplace")
    notify_admins(db, "New enterprise awaiting verification",
                  f"{current_user.full_name} registered '{new_business.business_name}'.", "info", "/dashboard/admin")
    return to_schema(BusinessOut, new_business, owner_name=current_user.full_name)


@router.put("/businesses/{business_id}/verify", response_model=BusinessOut)
def toggle_business_verification(
    business_id: int,
    verified: bool = True,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles(["admin"]))
):
    """Admin-only: Verify or revoke verification for a registered enterprise."""
    business = db.query(Business).filter(Business.id == business_id).first()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    business.is_verified = verified
    db.commit()
    db.refresh(business)
    notify(db, business.user_id,
           "Enterprise verified ✅" if verified else "Verification removed",
           f"'{business.business_name}' is now {'verified' if verified else 'no longer verified'} on the marketplace.",
           "success" if verified else "warning", "/?view=marketplace")
    owner_name = business.owner.full_name if business.owner else "Unknown"
    return to_schema(BusinessOut, business, owner_name=owner_name)


# ===================== MARKETPLACE & PRODUCTS =====================
@router.get("/products", response_model=List[ProductOut])
def list_products(
    category: Optional[str] = None,
    max_price: Optional[float] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """List marketplace products and services with filters."""
    query = db.query(Product).filter(Product.is_active == True)
    if category and category.lower() != "all":
        query = query.filter(Product.category.ilike(f"%{category}%"))
    if max_price:
        query = query.filter(Product.price <= max_price)
    if search:
        query = query.filter(
            Product.title.ilike(f"%{search}%") | 
            Product.description.ilike(f"%{search}%")
        )
    
    products = query.order_by(Product.created_at.desc()).all()
    results = []
    for p in products:
        b_name = p.business.business_name if p.business else "Independent"
        results.append(to_schema(ProductOut, p, business_name=b_name))
    return results


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    """Get single product details."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    b_name = product.business.business_name if product.business else "Independent"
    return to_schema(ProductOut, product, business_name=b_name)


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    p_in: ProductCreate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Entrepreneurs only: add a product or service to an owned enterprise."""
    if current_user.role not in {"entrepreneur", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="Only entrepreneur accounts may publish marketplace products"
        )
    business = db.query(Business).filter(Business.id == p_in.business_id).first()
    if not business:
        raise HTTPException(status_code=404, detail="Business not found")
    
    # Check ownership unless admin
    if business.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You can only add products to your own business")
    
    new_product = Product(
        business_id=p_in.business_id,
        title=p_in.title,
        description=p_in.description,
        price=p_in.price,
        category=p_in.category or business.category,
        image_url=p_in.image_url or "https://images.unsplash.com/photo-1544816155-12df9643f363?w=500&auto=format&fit=crop&q=60",
        inventory_count=p_in.inventory_count,
        is_active=True
    )
    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    # Benchmark the new item against other platforms and tell the seller where it stands
    generate_sample_listings(db, new_product)
    db.refresh(new_product)
    cmp = build_comparison(new_product, new_product.platform_listings)
    notify(db, business.user_id, "Product published",
           f"'{new_product.title}' is live on the marketplace. Price check: {cmp['verdict']}",
           "price" if cmp["level"] == "high" else "success", "/?view=marketplace")

    return to_schema(ProductOut, new_product, business_name=business.business_name)


# ===================== ORDER INQUIRIES =====================
@router.post("/products/{product_id}/inquire", response_model=OrderInquiryOut)
def submit_order_inquiry(
    product_id: int, 
    inq: OrderInquiryCreate, 
    db: Session = Depends(get_db)
):
    """Submit a customer order inquiry / buying request for a product."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    new_inquiry = OrderInquiry(
        product_id=product_id,
        customer_name=inq.customer_name,
        customer_email=inq.customer_email,
        customer_phone=inq.customer_phone,
        quantity=inq.quantity,
        message=inq.message,
        status="New"
    )
    db.add(new_inquiry)
    db.commit()
    db.refresh(new_inquiry)
    if product.business:
        notify(db, product.business.user_id, "New buyer inquiry 🛒",
               f"{inq.customer_name} wants {inq.quantity} x '{product.title}'.",
               "order", "/dashboard/entrepreneur")
    return new_inquiry


@router.get("/my/inquiries", response_model=List[OrderInquiryOut])
def get_my_business_inquiries(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all incoming customer inquiries for the logged-in entrepreneur's products."""
    my_business_ids = [b.id for b in current_user.businesses]
    if not my_business_ids:
        return []
    my_product_ids = [p.id for p in db.query(Product).filter(Product.business_id.in_(my_business_ids)).all()]
    if not my_product_ids:
        return []

    inquiries = db.query(OrderInquiry).filter(OrderInquiry.product_id.in_(my_product_ids)).order_by(OrderInquiry.created_at.desc()).all()
    return inquiries


@router.get("/my/products", response_model=List[ProductOut])
def get_my_products(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all marketplace products belonging to the logged-in user's enterprises."""
    my_business_ids = [b.id for b in current_user.businesses]
    if not my_business_ids:
        return []
    products = db.query(Product).filter(Product.business_id.in_(my_business_ids)).order_by(Product.created_at.desc()).all()
    return [to_schema(ProductOut, p, business_name=p.business.business_name if p.business else "Enterprise") for p in products]


@router.put("/my/inquiries/{inquiry_id}/status", response_model=OrderInquiryOut)
def update_inquiry_status(
    inquiry_id: int,
    new_status: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update status of an incoming order inquiry for the owner's product."""
    allowed = {"New", "Contacted", "Completed", "Cancelled"}
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Status must be one of: {', '.join(sorted(allowed))}")

    inquiry = db.query(OrderInquiry).filter(OrderInquiry.id == inquiry_id).first()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")

    product = db.query(Product).filter(Product.id == inquiry.product_id).first()
    business = db.query(Business).filter(Business.id == product.business_id).first() if product else None
    if not business or (business.user_id != current_user.id and current_user.role != "admin"):
        raise HTTPException(status_code=403, detail="You can only update inquiries for your own products")

    inquiry.status = new_status
    db.commit()
    db.refresh(inquiry)
    buyer = db.query(User).filter(User.email == inquiry.customer_email).first()
    if buyer:
        notify(db, buyer.id, f"Your order inquiry is now {new_status}",
               f"Update on '{product.title}' from {business.business_name}.", "order", "/?view=marketplace")
    return inquiry
