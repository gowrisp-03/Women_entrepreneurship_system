from datetime import datetime, timedelta
from .database import SessionLocal, engine, Base
from .models import User, Business, Product, Scheme, MentorProfile, MentorshipBooking, ForumPost
from .auth import hash_password


def seed_database():
    """Initializes schema and pre-populates realistic starter data."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Check if data already exists
    if db.query(User).first():
        # Ensure seeded demo founder account uses the distinct 'founder' role if unmodified
        kavita_user = db.query(User).filter(User.email == "kavita@techsol.io").first()
        if kavita_user and kavita_user.role == "entrepreneur":
            kavita_user.role = "founder"
            db.commit()
        print("Database already contains data. Skipping seeding.")
        db.close()
        return

    print("Seeding database with comprehensive demo data...")

    # 1. Create Users
    admin = User(
        full_name="Admin Director",
        email="admin@shakti.org",
        password_hash=hash_password("admin123"),
        role="admin",
        phone="+91 98765 00001",
        bio="National Women Entrepreneurship Cell Administrator",
        avatar_url="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80"
    )

    ananya = User(
        full_name="Ananya Sharma",
        email="ananya@earthycrafts.com",
        password_hash=hash_password("secret123"),
        role="entrepreneur",
        phone="+91 98765 11111",
        bio="Founder of Earthy Crafts. Empowering 40+ rural women artisans across Rajasthan.",
        avatar_url="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
    )

    priya = User(
        full_name="Priya Patel",
        email="priya@spiceroute.org",
        password_hash=hash_password("secret123"),
        role="entrepreneur",
        phone="+91 98765 22222",
        bio="Organic spice producer directly partnering with certified tribal farming cooperatives.",
        avatar_url="https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80"
    )

    kavita = User(
        full_name="Kavita Reddy",
        email="kavita@techsol.io",
        password_hash=hash_password("secret123"),
        role="founder",
        phone="+91 98765 33333",
        bio="Tech Founder developing affordable AI-assisted diagnostic tools for maternal health.",
        avatar_url="https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?w=150&auto=format&fit=crop&q=80"
    )

    sunita = User(
        full_name="Sunita Singhania",
        email="sunita@finmentor.com",
        password_hash=hash_password("secret123"),
        role="mentor",
        phone="+91 98765 44444",
        bio="Ex-VC Partner & Angel Investor. Advised 50+ seed and Series A startups on financial modeling.",
        avatar_url="https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80"
    )

    rashmi = User(
        full_name="Rashmi Verma",
        email="rashmi@brandscale.in",
        password_hash=hash_password("secret123"),
        role="mentor",
        phone="+91 98765 55555",
        bio="D2C Growth Strategist. Scaled leading Indian consumer brands from 0 to ₹10 Crore ARR.",
        avatar_url="https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80"
    )

    db.add_all([admin, ananya, priya, kavita, sunita, rashmi])
    db.commit()

    # 2. Mentor Profiles
    m_profile1 = MentorProfile(
        user_id=sunita.id,
        title_designation="Venture Partner & Financial Advisor",
        expertise_domain="Finance & Seed Pitching",
        years_experience=14,
        linkedin_url="https://linkedin.com",
        hourly_rate=0.0,  # Pro-bono
        bio="Specializing in business valuation, pitch-deck refinement, and navigating institutional venture capital.",
        availability="Tuesdays & Thursdays (5 PM - 8 PM)"
    )

    m_profile2 = MentorProfile(
        user_id=rashmi.id,
        title_designation="Head of D2C Growth & Digital Marketing",
        expertise_domain="Marketing & Brand Strategy",
        years_experience=9,
        linkedin_url="https://linkedin.com",
        hourly_rate=0.0,  # Pro-bono
        bio="Hands-on mentor helping women founders launch omnichannel marketing, social selling, and performance campaigns.",
        availability="Saturdays (10 AM - 2 PM)"
    )

    db.add_all([m_profile1, m_profile2])
    db.commit()

    # 3. Businesses
    b1 = Business(
        user_id=ananya.id,
        business_name="Earthy Crafts Heritage",
        category="Handicrafts & Decor",
        description="Sustainable handcrafted home decor and festive artifacts created using indigenous methods by women artisans.",
        website_url="https://earthycrafts.example.com",
        city="Jaipur",
        state="Rajasthan",
        stage="Growth",
        annual_revenue=1800000.0,
        logo_url="https://images.unsplash.com/photo-1606857521015-7f9fcf423740?w=200&auto=format&fit=crop&q=80",
        is_verified=True
    )

    b2 = Business(
        user_id=priya.id,
        business_name="SpiceRoute Organics",
        category="Food & Beverage",
        description="Single-origin pesticide-free spices, natural sweeteners, and cold-pressed cooking oils sourced sustainably.",
        website_url="https://spiceroute.example.com",
        city="Kochi",
        state="Kerala",
        stage="Early Stage",
        annual_revenue=850000.0,
        logo_url="https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=200&auto=format&fit=crop&q=80",
        is_verified=True
    )

    b3 = Business(
        user_id=kavita.id,
        business_name="AuraTech AI Health",
        category="Tech & Healthcare",
        description="Non-invasive AI software suite assisting primary rural health workers in early maternal complication detection.",
        website_url="https://auratech.example.com",
        city="Bengaluru",
        state="Karnataka",
        stage="Growth",
        annual_revenue=3200000.0,
        logo_url="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=200&auto=format&fit=crop&q=80",
        is_verified=True
    )

    db.add_all([b1, b2, b3])
    db.commit()

    # 4. Products for Marketplace
    p1 = Product(
        business_id=b1.id,
        title="Handcrafted Terracotta Floral Planter",
        description="Eco-friendly clay planter sculpted by master Rajasthani women potters with natural mineral glaze.",
        price=799.0,
        category="Handicrafts & Decor",
        image_url="https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=500&auto=format&fit=crop&q=80",
        inventory_count=25
    )

    p2 = Product(
        business_id=b1.id,
        title="Pure Ahimsa Silk Handwoven Shawl",
        description="Cruelty-free silk shawl featuring delicate traditional border embroidery.",
        price=2499.0,
        category="Fashion & Apparel",
        image_url="https://images.unsplash.com/photo-1607344645866-009c320c5ab8?w=500&auto=format&fit=crop&q=80",
        inventory_count=12
    )

    p3 = Product(
        business_id=b2.id,
        title="High-Curcumin Wild Lakadong Turmeric (250g)",
        description="Organic mountain-grown turmeric with >7.5% natural curcumin content, tested in accredited laboratories.",
        price=450.0,
        category="Food & Beverage",
        image_url="https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=500&auto=format&fit=crop&q=80",
        inventory_count=50
    )

    p4 = Product(
        business_id=b2.id,
        title="Single-Origin Cardamom Pods (100g)",
        description="Hand-picked green cardamom from organic shade-grown plantations in the Idukki hills.",
        price=599.0,
        category="Food & Beverage",
        image_url="https://images.unsplash.com/photo-1599940824399-b87987ceb72a?w=500&auto=format&fit=crop&q=80",
        inventory_count=40
    )

    p5 = Product(
        business_id=b3.id,
        title="AuraHealth AI Clinic Subscription (Annual)",
        description="Cloud screening software license for maternal clinics with diagnostic triage and offline sync.",
        price=12000.0,
        category="Tech & Healthcare",
        image_url="https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=500&auto=format&fit=crop&q=80",
        inventory_count=100
    )

    db.add_all([p1, p2, p3, p4, p5])
    db.commit()

    # 5. Government Schemes & Financial Grants
    s1 = Scheme(
        title="Stand-Up India Scheme for Women",
        ministry_or_body="Ministry of Finance & SIDBI",
        description="Facilitates bank loans between ₹10 Lakhs and ₹1 Crore to at least one woman borrower per bank branch for greenfield enterprises.",
        max_grant_amount=10000000.0,  # 1 Crore
        min_business_age_months=0,    # Greenfield eligible
        target_sector="Manufacturing, Services, Trading",
        eligibility_criteria="Woman entrepreneur holding at least 51% stake in greenfield manufacturing or service enterprise.",
        application_url="https://www.standupmitra.in",
        category="Bank Loan"
    )

    s2 = Scheme(
        title="Mudra Yojana for Women Entrepreneurs (Tarun / Kishor)",
        ministry_or_body="Ministry of MSME",
        description="Collateral-free business loans up to ₹10 Lakhs with concession in interest rate for women entrepreneurs.",
        max_grant_amount=1000000.0,   # 10 Lakhs
        min_business_age_months=6,
        target_sector="All",
        eligibility_criteria="Micro and small enterprises operated by women. No collateral security required.",
        application_url="https://www.mudra.org.in",
        category="Collateral-free Loan"
    )

    s3 = Scheme(
        title="TREAD Scheme (Trade Related Entrepreneurship Assistance)",
        ministry_or_body="Ministry of MSME",
        description="Provides government grant up to 30% of total project cost appraised by lending institutions for women SHGs.",
        max_grant_amount=3000000.0,   # 30 Lakhs
        min_business_age_months=12,
        target_sector="Handicrafts, Textiles, Agribusiness",
        eligibility_criteria="Registered NGOs and Self-Help Groups championing women economic empowerment.",
        application_url="https://msme.gov.in",
        category="Capital Grant"
    )

    s4 = Scheme(
        title="Mahila Udyam Nidhi Scheme",
        ministry_or_body="Punjab National Bank & SIDBI",
        description="Assists women entrepreneurs in setting up new projects in tiny/small-scale sectors and rehabilitation of viable sick units.",
        max_grant_amount=1000000.0,
        min_business_age_months=0,
        target_sector="Small Scale Industries",
        eligibility_criteria="Women holding minimum 51% equity; project cost must be within ₹10 Lakhs limit.",
        application_url="https://pnbindia.in",
        category="Soft Loan"
    )

    s5 = Scheme(
        title="PMEGP Women Beneficiary Special Subsidy",
        ministry_or_body="Khadi & Village Industries Commission (KVIC)",
        description="Credit-linked subsidy program offering up to 35% margin money assistance for women setting up micro-enterprises.",
        max_grant_amount=5000000.0,   # 50 Lakhs
        min_business_age_months=0,
        target_sector="Manufacturing & Services",
        eligibility_criteria="Any woman above 18 years. Projects above ₹10 Lakhs require 8th standard pass.",
        application_url="https://www.kviconline.gov.in/pmegpeportal",
        category="Subsidy & Grant"
    )

    db.add_all([s1, s2, s3, s4, s5])
    db.commit()

    # 6. Forum Posts
    f1 = ForumPost(
        user_id=ananya.id,
        title="How we onboarded our first 40 rural artisans onto e-commerce",
        content="When we started Earthy Crafts in 2024, our biggest hurdle was digital literacy and catalog photography. We organized weekend workshops with local cameras and established standard packing boxes. Never underestimate community trust!",
        tag="Success Story",
        likes_count=18
    )

    f2 = ForumPost(
        user_id=sunita.id,
        title="Top 3 mistakes women founders make when pitching to Angel Investors",
        content="1. Understating market size: Women founders often build sustainable units but pitch conservatively. 2. Not owning the unit economics: Know your CAC, LTV, and gross margins cold. 3. Forgetting the 'Why Now?'. Feel free to book a session if you are preparing a deck!",
        tag="Funding",
        likes_count=32
    )

    f3 = ForumPost(
        user_id=priya.id,
        title="Navigating FSSAI and organic export certifications",
        content="Has anyone applied for the APEDA organic certification recently? Would love recommendations for good accreditation labs in South India.",
        tag="Legal",
        likes_count=7
    )

    db.add_all([f1, f2, f3])
    db.commit()

    # 7. Mentorship Booking
    booking1 = MentorshipBooking(
        entrepreneur_id=ananya.id,
        mentor_profile_id=m_profile1.id,
        scheduled_at=datetime.utcnow() + timedelta(days=2, hours=3),
        status="Confirmed",
        meeting_agenda="Review financial cashflow projections for the upcoming export order.",
        meeting_link="https://meet.jit.si/WE-Empower-Session-Ananya-Sunita"
    )
    db.add(booking1)
    db.commit()

    db.close()
    print("Database seeding completed successfully!")


if __name__ == "__main__":
    seed_database()
