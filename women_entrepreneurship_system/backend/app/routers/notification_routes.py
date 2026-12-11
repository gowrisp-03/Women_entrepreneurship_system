from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Notification, User, NotificationPref
from ..schemas import NotificationOut, BroadcastIn, NotificationPrefIn
from ..auth import get_current_user, require_roles
from ..services import notify_many, notify
from .. import delivery

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def _prefs_payload(db: Session, user: User) -> dict:
    pref = db.query(NotificationPref).filter(NotificationPref.user_id == user.id).first()
    return {
        "email": user.email,
        "phone": user.phone,
        "phone_valid": delivery.normalize_phone(user.phone) is not None,
        "email_enabled": bool(pref and pref.email_enabled),
        "sms_enabled": bool(pref and pref.sms_enabled),
        **delivery.status(),
    }


@router.get("/preferences")
def get_preferences(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Email / SMS delivery settings for the logged-in user."""
    return _prefs_payload(db, current_user)


@router.put("/preferences")
def update_preferences(body: NotificationPrefIn, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Opt in or out of email / SMS delivery; optionally update the mobile number."""
    if body.phone is not None:
        phone = body.phone.strip()
        if phone and not delivery.normalize_phone(phone):
            raise HTTPException(status_code=400, detail="Enter a valid mobile number, e.g. 98765 43210 or +91 98765 43210")
        current_user.phone = phone or None
    if body.sms_enabled and not delivery.normalize_phone(current_user.phone):
        raise HTTPException(status_code=400, detail="Add a valid mobile number to receive SMS alerts")
    pref = db.query(NotificationPref).filter(NotificationPref.user_id == current_user.id).first()
    if not pref:
        pref = NotificationPref(user_id=current_user.id)
        db.add(pref)
    pref.email_enabled = body.email_enabled
    pref.sms_enabled = body.sms_enabled
    db.commit()
    db.refresh(current_user)
    return _prefs_payload(db, current_user)


@router.post("/test")
def send_test(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Send yourself a test alert on every channel you have enabled."""
    pref = db.query(NotificationPref).filter(NotificationPref.user_id == current_user.id).first()
    if not pref or not (pref.email_enabled or pref.sms_enabled):
        raise HTTPException(status_code=400, detail="Turn on email or SMS alerts first")
    notify(db, current_user.id, "Test alert", "This is a test notification from WE-Empower. Alerts are working.", "success")
    return {"sent": True, "email": pref.email_enabled, "sms": pref.sms_enabled, **delivery.status()}


@router.get("", response_model=List[NotificationOut])
def list_notifications(
    unread_only: bool = False,
    limit: int = Query(30, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Newest-first notifications for the logged-in user."""
    q = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        q = q.filter(Notification.is_read == False)
    return q.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(limit).all()


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = db.query(Notification).filter(
        Notification.user_id == current_user.id, Notification.is_read == False
    ).count()
    return {"unread": n}


@router.put("/read-all")
def mark_all_read(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    updated = db.query(Notification).filter(
        Notification.user_id == current_user.id, Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"updated": updated}


@router.put("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = db.query(Notification).filter(
        Notification.id == notification_id, Notification.user_id == current_user.id
    ).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    db.refresh(n)
    return n


@router.delete("/{notification_id}")
def delete_notification(notification_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    n = db.query(Notification).filter(
        Notification.id == notification_id, Notification.user_id == current_user.id
    ).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    db.delete(n)
    db.commit()
    return {"deleted": True}


@router.delete("")
def clear_read_notifications(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Remove all already-read notifications."""
    deleted = db.query(Notification).filter(
        Notification.user_id == current_user.id, Notification.is_read == True
    ).delete()
    db.commit()
    return {"deleted": deleted}


@router.post("/broadcast")
def broadcast(
    body: BroadcastIn,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_roles(["admin"])),
):
    """Admin-only: send an announcement to everyone or to one role."""
    q = db.query(User).filter(User.is_active == True)
    if body.audience != "all":
        q = q.filter(User.role == body.audience)
    sent = notify_many(db, [u.id for u in q.all()], body.title, body.message, "info", body.link)
    return {"sent": sent, "audience": body.audience}
