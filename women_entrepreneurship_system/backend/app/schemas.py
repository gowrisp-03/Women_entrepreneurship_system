from typing import Optional, List, Literal
from datetime import datetime
from pydantic import BaseModel, EmailStr


def to_schema(schema_cls, obj, **extra):
    """Safely converts an ORM model or dict to a Pydantic schema across Pydantic v1 and v2."""
    if hasattr(schema_cls, "model_validate"):
        inst = schema_cls.model_validate(obj, from_attributes=True)
    elif hasattr(schema_cls, "from_orm"):
        inst = schema_cls.from_orm(obj)
    else:
        inst = schema_cls(**obj)
    for k, v in extra.items():
        setattr(inst, k, v)
    return inst


# Base configuration supporting both Pydantic v1 (orm_mode) and v2 (from_attributes)
class ORMBaseModel(BaseModel):
    class Config:
        from_attributes = True
        orm_mode = True
        orm_mode = True


# ===================== USER SCHEMAS =====================
class UserBase(ORMBaseModel):
    full_name: str
    email: EmailStr
    role: str = "entrepreneur"
    phone: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None


class UserCreate(UserBase):
    password: str
    role: Literal["founder", "entrepreneur", "mentor"] = "entrepreneur"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True
        orm_mode = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class TokenData(BaseModel):
    user_id: Optional[int] = None
    role: Optional[str] = None


# ===================== BUSINESS SCHEMAS =====================
class BusinessBase(BaseModel):
    business_name: str
    category: str
    description: str
    website_url: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    stage: str = "Early Stage"
    annual_revenue: float = 0.0
    logo_url: Optional[str] = None


class BusinessCreate(BusinessBase):
    pass


class BusinessOut(BusinessBase):
    id: int
    user_id: int
    is_verified: bool
    created_at: datetime
    owner_name: Optional[str] = None

    class Config:
        from_attributes = True
        orm_mode = True


# ===================== PRODUCT SCHEMAS =====================
class ProductBase(BaseModel):
    title: str
    description: str
    price: float
    category: Optional[str] = None
    image_url: Optional[str] = None
    inventory_count: int = 10


class ProductCreate(ProductBase):
    business_id: int


class ProductOut(ProductBase):
    id: int
    business_id: int
    is_active: bool
    created_at: datetime
    business_name: Optional[str] = None

    class Config:
        from_attributes = True
        orm_mode = True


# ===================== ORDER INQUIRY SCHEMAS =====================
class OrderInquiryCreate(BaseModel):
    product_id: int
    customer_name: str
    customer_email: EmailStr
    customer_phone: Optional[str] = None
    quantity: int = 1
    message: Optional[str] = None


class OrderInquiryOut(BaseModel):
    id: int
    product_id: int
    customer_name: str
    customer_email: str
    customer_phone: Optional[str] = None
    quantity: int
    message: Optional[str] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True
        orm_mode = True


# ===================== SCHEME SCHEMAS =====================
class SchemeBase(BaseModel):
    title: str
    ministry_or_body: str
    description: str
    max_grant_amount: float
    min_business_age_months: int = 0
    target_sector: str = "All"
    eligibility_criteria: str
    application_url: Optional[str] = None
    category: str = "Subsidized Loan"


class SchemeCreate(SchemeBase):
    pass


class SchemeOut(SchemeBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
        orm_mode = True


class SchemeEligibilityCheck(BaseModel):
    annual_revenue: float
    business_age_months: int
    category: str
    funding_needed: float


class SchemeEligibilityResult(BaseModel):
    scheme: SchemeOut
    is_eligible: bool
    match_percentage: int
    reason: str


class SchemeApplicationCreate(BaseModel):
    scheme_id: int
    business_id: Optional[int] = None
    requested_amount: float
    notes: Optional[str] = None


class SchemeApplicationOut(BaseModel):
    id: int
    user_id: int
    scheme_id: int
    business_id: Optional[int] = None
    requested_amount: float
    status: str
    notes: Optional[str] = None
    applied_at: datetime
    scheme_title: Optional[str] = None
    applicant_name: Optional[str] = None

    class Config:
        from_attributes = True
        orm_mode = True


# ===================== MENTOR SCHEMAS =====================
class MentorProfileBase(BaseModel):
    title_designation: str
    expertise_domain: str
    years_experience: int
    linkedin_url: Optional[str] = None
    hourly_rate: float = 0.0
    bio: str
    availability: str = "Weekends & Evenings"


class MentorProfileCreate(MentorProfileBase):
    pass


class MentorProfileOut(MentorProfileBase):
    id: int
    user_id: int
    is_verified: bool
    created_at: datetime
    mentor_name: Optional[str] = None
    avatar_url: Optional[str] = None

    class Config:
        from_attributes = True
        orm_mode = True


class MentorshipBookingCreate(BaseModel):
    mentor_profile_id: int
    scheduled_at: datetime
    meeting_agenda: str


class MentorshipBookingOut(BaseModel):
    id: int
    entrepreneur_id: int
    mentor_profile_id: int
    scheduled_at: datetime
    status: str
    meeting_agenda: str
    meeting_link: Optional[str] = None
    created_at: datetime
    mentor_name: Optional[str] = None
    entrepreneur_name: Optional[str] = None

    class Config:
        from_attributes = True
        orm_mode = True


# ===================== FORUM SCHEMAS =====================
class ForumPostBase(BaseModel):
    title: str
    content: str
    tag: str = "General"


class ForumPostCreate(ForumPostBase):
    pass


class ForumPostOut(ForumPostBase):
    id: int
    user_id: int
    likes_count: int
    created_at: datetime
    author_name: Optional[str] = None
    author_role: Optional[str] = None

    class Config:
        from_attributes = True
        orm_mode = True


# ===================== DASHBOARD STATS =====================
class DashboardStatsOut(BaseModel):
    total_entrepreneurs: int
    total_businesses: int
    total_products: int
    total_schemes: int
    total_mentors: int
    total_applications: int
    total_bookings: int
    recent_businesses: List[BusinessOut]
    recent_products: List[ProductOut]
    featured_schemes: List[SchemeOut]


# ===================== NOTIFICATION SCHEMAS =====================
class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    type: str
    link: Optional[str] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True
        orm_mode = True


class BroadcastIn(BaseModel):
    title: str
    message: str
    audience: Literal["all", "founder", "entrepreneur", "mentor"] = "all"
    link: Optional[str] = None


# ===================== PRICE COMPARISON SCHEMAS =====================
class PlatformListingCreate(BaseModel):
    platform: str
    listing_title: Optional[str] = None
    price: float
    shipping_fee: float = 0.0
    rating: Optional[float] = None
    url: Optional[str] = None
    in_stock: bool = True


class NotificationPrefIn(BaseModel):
    email_enabled: bool
    sms_enabled: bool
    phone: Optional[str] = None
