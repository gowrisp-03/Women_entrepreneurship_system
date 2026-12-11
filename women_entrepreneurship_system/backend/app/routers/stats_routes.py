from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User, Business, Product, Scheme, MentorProfile, SchemeApplication, MentorshipBooking
from ..schemas import DashboardStatsOut, BusinessOut, ProductOut, SchemeOut, to_schema

router = APIRouter(prefix="/api/stats", tags=["Analytics & Statistics"])


@router.get("/dashboard", response_model=DashboardStatsOut)
def get_dashboard_stats(db: Session = Depends(get_db)):
    """Aggregate statistics for the system dashboard."""
    total_entrepreneurs = db.query(User).filter(User.role.in_(["entrepreneur", "founder"])).count()
    total_businesses = db.query(Business).count()
    total_products = db.query(Product).filter(Product.is_active == True).count()
    total_schemes = db.query(Scheme).count()
    total_mentors = db.query(MentorProfile).count()
    total_applications = db.query(SchemeApplication).count()
    total_bookings = db.query(MentorshipBooking).count()

    recent_businesses = db.query(Business).order_by(Business.created_at.desc()).limit(4).all()
    recent_products = db.query(Product).filter(Product.is_active == True).order_by(Product.created_at.desc()).limit(4).all()
    featured_schemes = db.query(Scheme).order_by(Scheme.max_grant_amount.desc()).limit(3).all()

    biz_results = []
    for b in recent_businesses:
        name = b.owner.full_name if b.owner else "Founder"
        biz_results.append(to_schema(BusinessOut, b, owner_name=name))

    prod_results = []
    for p in recent_products:
        name = p.business.business_name if p.business else "Artisan"
        prod_results.append(to_schema(ProductOut, p, business_name=name))

    scheme_results = [to_schema(SchemeOut, s) for s in featured_schemes]

    return {
        "total_entrepreneurs": max(total_entrepreneurs, 1),
        "total_businesses": total_businesses,
        "total_products": total_products,
        "total_schemes": total_schemes,
        "total_mentors": total_mentors,
        "total_applications": total_applications,
        "total_bookings": total_bookings,
        "recent_businesses": biz_results,
        "recent_products": prod_results,
        "featured_schemes": scheme_results
    }
