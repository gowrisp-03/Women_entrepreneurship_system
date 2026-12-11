from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Scheme, SchemeApplication, User, Business
from ..schemas import (
    SchemeCreate, SchemeOut, SchemeEligibilityCheck, 
    SchemeEligibilityResult, SchemeApplicationCreate, SchemeApplicationOut, to_schema
)
from ..auth import get_current_user, require_roles

from ..services import notify, notify_admins

router = APIRouter(prefix="/api/schemes", tags=["Government Schemes & Grants"])


@router.get("", response_model=List[SchemeOut])
def list_schemes(
    category: Optional[str] = None,
    sector: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """List all available government grants and financial assistance schemes."""
    query = db.query(Scheme)
    if category and category.lower() != "all":
        query = query.filter(Scheme.category.ilike(f"%{category}%"))
    if sector and sector.lower() != "all":
        query = query.filter(
            (Scheme.target_sector == "All") | (Scheme.target_sector.ilike(f"%{sector}%"))
        )
    return query.order_by(Scheme.max_grant_amount.desc()).all()


@router.get("/{scheme_id}", response_model=SchemeOut)
def get_scheme(scheme_id: int, db: Session = Depends(get_db)):
    """Get full details of a specific financial scheme."""
    scheme = db.query(Scheme).filter(Scheme.id == scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found")
    return scheme


@router.post("", response_model=SchemeOut, status_code=status.HTTP_201_CREATED)
def create_scheme(
    scheme_in: SchemeCreate, 
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles(["admin"]))
):
    """Admin-only: Add a new government or institutional scheme."""
    new_scheme = Scheme(**scheme_in.dict())
    db.add(new_scheme)
    db.commit()
    db.refresh(new_scheme)
    return new_scheme


@router.post("/check-eligibility", response_model=List[SchemeEligibilityResult])
def check_scheme_eligibility(
    criteria: SchemeEligibilityCheck,
    db: Session = Depends(get_db)
):
    """Smart Eligibility Engine: Matches entrepreneur parameters against all schemes."""
    schemes = db.query(Scheme).all()
    results = []

    for s in schemes:
        score = 0
        reasons = []

        # Sector Check (Weight: 30)
        if s.target_sector == "All" or criteria.category.lower() in s.target_sector.lower():
            score += 30
            reasons.append("Sector aligns with scheme focus")
        else:
            reasons.append(f"Scheme prioritizes {s.target_sector}")

        # Business Age Check (Weight: 30)
        if criteria.business_age_months >= s.min_business_age_months:
            score += 30
            reasons.append(f"Meets minimum tenure requirement ({s.min_business_age_months} months)")
        else:
            reasons.append(f"Requires {s.min_business_age_months} months active operations")

        # Funding Amount Check (Weight: 40)
        if criteria.funding_needed <= s.max_grant_amount:
            score += 40
            reasons.append(f"Funding request falls within maximum limit (₹{s.max_grant_amount:,.0f})")
        else:
            partial_score = max(0, int(40 * (s.max_grant_amount / criteria.funding_needed)))
            score += partial_score
            reasons.append(f"Exceeds max scheme ceiling of ₹{s.max_grant_amount:,.0f}")

        is_eligible = score >= 60

        results.append(
            SchemeEligibilityResult(
                scheme=to_schema(SchemeOut, s),
                is_eligible=is_eligible,
                match_percentage=min(100, score),
                reason="; ".join(reasons)
            )
        )

    # Sort results with best matches first
    results.sort(key=lambda x: x.match_percentage, reverse=True)
    return results


# ===================== APPLICATIONS =====================
@router.post("/apply", response_model=SchemeApplicationOut, status_code=status.HTTP_201_CREATED)
def apply_for_scheme(
    app_in: SchemeApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Founders and entrepreneurs can submit funding applications."""
    if current_user.role not in {"founder", "entrepreneur"}:
        raise HTTPException(
            status_code=403,
            detail="Only founder and entrepreneur accounts can apply for schemes"
        )
    scheme = db.query(Scheme).filter(Scheme.id == app_in.scheme_id).first()
    if not scheme:
        raise HTTPException(status_code=404, detail="Scheme not found")

    new_app = SchemeApplication(
        user_id=current_user.id,
        scheme_id=app_in.scheme_id,
        business_id=app_in.business_id,
        requested_amount=app_in.requested_amount,
        notes=app_in.notes,
        status="Submitted"
    )
    db.add(new_app)
    db.commit()
    db.refresh(new_app)
    notify(db, current_user.id, "Application submitted",
           f"Your application for '{scheme.title}' (₹{app_in.requested_amount:,.0f}) was received.",
           "scheme", "/?view=schemes")
    notify_admins(db, "New scheme application",
                  f"{current_user.full_name} applied for '{scheme.title}'.", "scheme", "/dashboard/admin")
    return to_schema(SchemeApplicationOut, new_app, scheme_title=scheme.title, applicant_name=current_user.full_name)


@router.get("/applications/my", response_model=List[SchemeApplicationOut])
def get_my_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all funding applications submitted by the logged-in entrepreneur."""
    apps = db.query(SchemeApplication).filter(SchemeApplication.user_id == current_user.id).order_by(SchemeApplication.applied_at.desc()).all()
    results = []
    for a in apps:
        title = a.scheme.title if a.scheme else "Unknown Scheme"
        results.append(to_schema(SchemeApplicationOut, a, scheme_title=title, applicant_name=current_user.full_name))
    return results


@router.get("/applications/all", response_model=List[SchemeApplicationOut])
def get_all_applications(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles(["admin"]))
):
    """Admin-only: View and manage all platform funding applications."""
    apps = db.query(SchemeApplication).order_by(SchemeApplication.applied_at.desc()).all()
    results = []
    for a in apps:
        title = a.scheme.title if a.scheme else "Unknown Scheme"
        name = a.applicant.full_name if a.applicant else "Unknown Applicant"
        results.append(to_schema(SchemeApplicationOut, a, scheme_title=title, applicant_name=name))
    return results


@router.put("/applications/{app_id}/status", response_model=SchemeApplicationOut)
def update_application_status(
    app_id: int,
    new_status: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles(["admin"]))
):
    """Admin-only: Update the status of an application (e.g. Approved, Rejected, Under Review)."""
    app = db.query(SchemeApplication).filter(SchemeApplication.id == app_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    app.status = new_status
    db.commit()
    db.refresh(app)

    title = app.scheme.title if app.scheme else "Unknown Scheme"
    notify(db, app.user_id, f"Application {new_status}",
           f"Your application for '{title}' is now {new_status}.",
           "success" if new_status == "Approved" else ("warning" if new_status == "Rejected" else "scheme"),
           "/?view=schemes")
    name = app.applicant.full_name if app.applicant else "Unknown"
    return to_schema(SchemeApplicationOut, app, scheme_title=title, applicant_name=name)
