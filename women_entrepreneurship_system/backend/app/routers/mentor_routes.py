from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import MentorProfile, MentorshipBooking, User
from ..schemas import (
    MentorProfileCreate, MentorProfileOut, 
    MentorshipBookingCreate, MentorshipBookingOut, to_schema
)
from ..auth import get_current_user

from ..services import notify

router = APIRouter(prefix="/api/mentors", tags=["Mentorship & Networking"])


@router.get("", response_model=List[MentorProfileOut])
def list_mentors(
    domain: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """List available industry mentors, filtered by expertise domain."""
    query = db.query(MentorProfile).filter(MentorProfile.is_verified == True)
    if domain and domain.lower() != "all":
        query = query.filter(MentorProfile.expertise_domain.ilike(f"%{domain}%"))
    
    mentors = query.all()
    results = []
    for m in mentors:
        name = m.user.full_name if m.user else "Anonymous Mentor"
        avatar = m.user.avatar_url if m.user else None
        results.append(to_schema(MentorProfileOut, m, mentor_name=name, avatar_url=avatar))
    return results


@router.get("/profile/my", response_model=Optional[MentorProfileOut])
def get_my_mentor_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve the logged-in mentor's advisory profile, if created."""
    profile = db.query(MentorProfile).filter(MentorProfile.user_id == current_user.id).first()
    if not profile:
        return None
    return to_schema(
        MentorProfileOut,
        profile,
        mentor_name=current_user.full_name,
        avatar_url=current_user.avatar_url
    )


@router.get("/{mentor_id}", response_model=MentorProfileOut)
def get_mentor(mentor_id: int, db: Session = Depends(get_db)):
    """Retrieve detailed bio and credentials for a mentor."""
    m = db.query(MentorProfile).filter(MentorProfile.id == mentor_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Mentor not found")
    name = m.user.full_name if m.user else "Anonymous Mentor"
    avatar = m.user.avatar_url if m.user else None
    return to_schema(MentorProfileOut, m, mentor_name=name, avatar_url=avatar)


@router.post("/profile", response_model=MentorProfileOut)
def create_or_update_mentor_profile(
    profile_in: MentorProfileCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create or update an advisory profile for mentor accounts only."""
    if current_user.role != "mentor":
        raise HTTPException(
            status_code=403,
            detail="Only mentor accounts can create or update an advisory profile"
        )
    profile = db.query(MentorProfile).filter(MentorProfile.user_id == current_user.id).first()
    if profile:
        for key, value in profile_in.dict().items():
            setattr(profile, key, value)
    else:
        profile = MentorProfile(user_id=current_user.id, **profile_in.dict())
        db.add(profile)
    
    db.commit()
    db.refresh(profile)
    
    return to_schema(MentorProfileOut, profile, mentor_name=current_user.full_name, avatar_url=current_user.avatar_url)


# ===================== BOOKINGS =====================
@router.post("/book", response_model=MentorshipBookingOut, status_code=status.HTTP_201_CREATED)
def book_mentorship_session(
    booking_in: MentorshipBookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Founders and entrepreneurs can book advisory sessions."""
    if current_user.role not in {"founder", "entrepreneur"}:
        raise HTTPException(
            status_code=403,
            detail="Only founder and entrepreneur accounts can book mentorship sessions"
        )
    mentor = db.query(MentorProfile).filter(MentorProfile.id == booking_in.mentor_profile_id).first()
    if not mentor:
        raise HTTPException(status_code=404, detail="Mentor not found")
    
    # Auto-generate video meeting room link
    meeting_link = f"https://meet.jit.si/WE-Empower-Session-{current_user.id}-{mentor.id}"

    new_booking = MentorshipBooking(
        entrepreneur_id=current_user.id,
        mentor_profile_id=mentor.id,
        scheduled_at=booking_in.scheduled_at,
        meeting_agenda=booking_in.meeting_agenda,
        status="Confirmed",
        meeting_link=meeting_link
    )
    db.add(new_booking)
    db.commit()
    db.refresh(new_booking)

    when = booking_in.scheduled_at.strftime("%d %b %Y, %I:%M %p")
    notify(db, mentor.user_id, "New mentorship booking 📅",
           f"{current_user.full_name} booked a session on {when}.", "mentor", "/dashboard/mentor")
    notify(db, current_user.id, "Session confirmed",
           f"Your session is booked for {when}. The meeting link is in My Sessions.", "mentor", "/?view=mentors")

    mentor_name = mentor.user.full_name if mentor.user else "Mentor"
    return to_schema(MentorshipBookingOut, new_booking, mentor_name=mentor_name, entrepreneur_name=current_user.full_name)


@router.get("/sessions/my", response_model=List[MentorshipBookingOut])
def get_my_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieve all advisory sessions for the current user (as entrepreneur or mentor)."""
    # If user is a mentor, check bookings on their mentor profile
    mentor_profile = db.query(MentorProfile).filter(MentorProfile.user_id == current_user.id).first()
    mentor_profile_id = mentor_profile.id if mentor_profile else -1

    bookings = db.query(MentorshipBooking).filter(
        (MentorshipBooking.entrepreneur_id == current_user.id) | 
        (MentorshipBooking.mentor_profile_id == mentor_profile_id)
    ).order_by(MentorshipBooking.scheduled_at.desc()).all()

    results = []
    for b in bookings:
        m_name = b.mentor_profile.user.full_name if (b.mentor_profile and b.mentor_profile.user) else "Mentor"
        e_name = b.entrepreneur.full_name if b.entrepreneur else "Entrepreneur"
        results.append(to_schema(MentorshipBookingOut, b, mentor_name=m_name, entrepreneur_name=e_name))
    return results


@router.put("/sessions/{booking_id}/status", response_model=MentorshipBookingOut)
def update_session_status(
    booking_id: int,
    new_status: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Allow the assigned mentor, booking entrepreneur, or admin to update a session status."""
    allowed = {"Pending", "Confirmed", "Completed", "Cancelled"}
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Status must be one of: {', '.join(sorted(allowed))}")

    booking = db.query(MentorshipBooking).filter(MentorshipBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    mentor_profile = db.query(MentorProfile).filter(MentorProfile.user_id == current_user.id).first()
    is_assigned_mentor = mentor_profile and booking.mentor_profile_id == mentor_profile.id
    is_owner = booking.entrepreneur_id == current_user.id
    if not (is_assigned_mentor or is_owner or current_user.role == "admin"):
        raise HTTPException(status_code=403, detail="Access denied for this mentorship session")

    booking.status = new_status
    db.commit()
    db.refresh(booking)
    mentor_user_id = booking.mentor_profile.user_id if booking.mentor_profile else None
    # tell the other party
    target = booking.entrepreneur_id if current_user.id != booking.entrepreneur_id else mentor_user_id
    if target and target != current_user.id:
        notify(db, target, f"Session {new_status}",
               f"{current_user.full_name} marked the session on {booking.scheduled_at.strftime('%d %b %Y')} as {new_status}.",
               "mentor", "/?view=mentors")

    m_name = booking.mentor_profile.user.full_name if (booking.mentor_profile and booking.mentor_profile.user) else "Mentor"
    e_name = booking.entrepreneur.full_name if booking.entrepreneur else "Entrepreneur"
    return to_schema(MentorshipBookingOut, booking, mentor_name=m_name, entrepreneur_name=e_name)
