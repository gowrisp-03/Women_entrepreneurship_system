from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, Float, DateTime, ForeignKey, Boolean
)
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), default="entrepreneur", nullable=False)  # founder, entrepreneur, mentor, or admin
    phone = Column(String(30), nullable=True)
    bio = Column(Text, nullable=True)
    avatar_url = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    businesses = relationship("Business", back_populates="owner", cascade="all, delete-orphan")
    mentor_profile = relationship("MentorProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    mentorship_bookings = relationship("MentorshipBooking", back_populates="entrepreneur", foreign_keys="[MentorshipBooking.entrepreneur_id]")
    scheme_applications = relationship("SchemeApplication", back_populates="applicant", cascade="all, delete-orphan")
    forum_posts = relationship("ForumPost", back_populates="author", cascade="all, delete-orphan")


class Business(Base):
    __tablename__ = "businesses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    business_name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False)  # Handicrafts, Organic Food, Tech & AI, Fashion, Services, etc.
    description = Column(Text, nullable=False)
    website_url = Column(String(255), nullable=True)
    city = Column(String(100), nullable=True)
    state = Column(String(100), nullable=True)
    stage = Column(String(50), default="Early Stage")  # Ideation, Early Stage, Growth, Scaled
    annual_revenue = Column(Float, default=0.0)
    logo_url = Column(String(255), nullable=True)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    owner = relationship("User", back_populates="businesses")
    products = relationship("Product", back_populates="business", cascade="all, delete-orphan")
    scheme_applications = relationship("SchemeApplication", back_populates="business")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id"), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    price = Column(Float, nullable=False)
    category = Column(String(100), nullable=True)
    image_url = Column(String(255), nullable=True)
    inventory_count = Column(Integer, default=10)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    business = relationship("Business", back_populates="products")
    inquiries = relationship("OrderInquiry", back_populates="product", cascade="all, delete-orphan")
    platform_listings = relationship("PlatformListing", back_populates="product", cascade="all, delete-orphan")


class Scheme(Base):
    __tablename__ = "schemes"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(250), nullable=False)
    ministry_or_body = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    max_grant_amount = Column(Float, default=0.0)
    min_business_age_months = Column(Integer, default=0)
    target_sector = Column(String(100), default="All")
    eligibility_criteria = Column(Text, nullable=False)
    application_url = Column(String(255), nullable=True)
    category = Column(String(100), default="Subsidized Loan")  # Grant, Loan, Equity, Training
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    applications = relationship("SchemeApplication", back_populates="scheme", cascade="all, delete-orphan")


class SchemeApplication(Base):
    __tablename__ = "scheme_applications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    scheme_id = Column(Integer, ForeignKey("schemes.id"), nullable=False)
    business_id = Column(Integer, ForeignKey("businesses.id"), nullable=True)
    requested_amount = Column(Float, default=0.0)
    status = Column(String(50), default="Submitted")  # Draft, Submitted, Under Review, Approved, Rejected
    notes = Column(Text, nullable=True)
    applied_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    applicant = relationship("User", back_populates="scheme_applications")
    scheme = relationship("Scheme", back_populates="applications")
    business = relationship("Business", back_populates="scheme_applications")


class MentorProfile(Base):
    __tablename__ = "mentor_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    title_designation = Column(String(150), nullable=False)
    expertise_domain = Column(String(150), nullable=False)  # Marketing, Finance & Pitching, Legal, Tech & AI, Operations
    years_experience = Column(Integer, default=5)
    linkedin_url = Column(String(255), nullable=True)
    hourly_rate = Column(Float, default=0.0)  # 0 = Pro-bono / Free
    bio = Column(Text, nullable=False)
    availability = Column(String(100), default="Weekends & Evenings")
    is_verified = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="mentor_profile")
    bookings = relationship("MentorshipBooking", back_populates="mentor_profile", cascade="all, delete-orphan")


class MentorshipBooking(Base):
    __tablename__ = "mentorship_bookings"

    id = Column(Integer, primary_key=True, index=True)
    entrepreneur_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    mentor_profile_id = Column(Integer, ForeignKey("mentor_profiles.id"), nullable=False)
    scheduled_at = Column(DateTime, nullable=False)
    status = Column(String(50), default="Pending")  # Pending, Confirmed, Completed, Cancelled
    meeting_agenda = Column(Text, nullable=False)
    meeting_link = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    entrepreneur = relationship("User", back_populates="mentorship_bookings", foreign_keys=[entrepreneur_id])
    mentor_profile = relationship("MentorProfile", back_populates="bookings")


class ForumPost(Base):
    __tablename__ = "forum_posts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(250), nullable=False)
    content = Column(Text, nullable=False)
    tag = Column(String(50), default="General")  # Funding, Marketing, Tech, Legal, Success Story, General
    likes_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    author = relationship("User", back_populates="forum_posts")


class OrderInquiry(Base):
    __tablename__ = "order_inquiries"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    customer_name = Column(String(150), nullable=False)
    customer_email = Column(String(150), nullable=False)
    customer_phone = Column(String(30), nullable=True)
    quantity = Column(Integer, default=1)
    message = Column(Text, nullable=True)
    status = Column(String(50), default="New")  # New, Contacted, Completed, Cancelled
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    product = relationship("Product", back_populates="inquiries")


class Notification(Base):
    """In-app notification delivered to a single user."""
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(40), default="info")  # info, success, warning, order, scheme, mentor, community, price
    link = Column(String(255), nullable=True)  # in-app destination, e.g. /?view=marketplace
    is_read = Column(Boolean, default=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    user = relationship("User")


class PlatformListing(Base):
    """A comparable item for a marketplace product on another selling platform.

    Rows flagged is_sample=True are indicative benchmark figures generated by the
    system. Sellers can replace them with real, verified prices at any time.
    """
    __tablename__ = "platform_listings"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    platform = Column(String(80), nullable=False)
    listing_title = Column(String(250), nullable=True)
    price = Column(Float, nullable=False)
    shipping_fee = Column(Float, default=0.0)
    rating = Column(Float, nullable=True)
    url = Column(String(500), nullable=True)
    in_stock = Column(Boolean, default=True)
    is_sample = Column(Boolean, default=True)
    last_checked = Column(DateTime, default=datetime.utcnow)

    product = relationship("Product", back_populates="platform_listings")


class NotificationPref(Base):
    """Per-user opt-in for email / SMS delivery of notifications (in-app bell is always on)."""
    __tablename__ = "notification_prefs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False, index=True)
    email_enabled = Column(Boolean, default=False)
    sms_enabled = Column(Boolean, default=False)
    updated_at = Column(DateTime, default=datetime.utcnow)


class PaymentProfile(Base):
    """Where a seller receives UPI payments (one row per business)."""
    __tablename__ = "payment_profiles"

    id = Column(Integer, primary_key=True, index=True)
    business_id = Column(Integer, ForeignKey("businesses.id"), unique=True, nullable=False, index=True)
    upi_id = Column(String(100), nullable=False)
    payee_name = Column(String(100), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow)

    business = relationship("Business")


class Order(Base):
    """A customer purchase from one seller (a multi-seller cart becomes several orders)."""
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_no = Column(String(20), unique=True, index=True, nullable=False)
    business_id = Column(Integer, ForeignKey("businesses.id"), nullable=False, index=True)
    customer_name = Column(String(150), nullable=False)
    customer_phone = Column(String(30), nullable=False)
    customer_email = Column(String(150), nullable=True)
    shipping_address = Column(Text, nullable=False)
    total_amount = Column(Float, nullable=False)
    # Pending Payment -> Payment Submitted -> Paid -> Shipped -> Delivered ; or Cancelled
    status = Column(String(40), default="Pending Payment", index=True)
    payment_ref = Column(String(60), nullable=True)  # UPI transaction / UTR reference entered by the customer
    created_at = Column(DateTime, default=datetime.utcnow)
    paid_at = Column(DateTime, nullable=True)

    business = relationship("Business")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    title = Column(String(200), nullable=False)   # snapshot so history survives product edits
    unit_price = Column(Float, nullable=False)
    quantity = Column(Integer, default=1)
    image_url = Column(String(255), nullable=True)

    order = relationship("Order", back_populates="items")
