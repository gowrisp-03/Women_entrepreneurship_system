"""Idempotent marketplace expansion.

Runs on every startup (safe on an existing database): adds a new seller, extra
products, indicative cross-platform benchmark listings, and starter notifications.
Nothing is duplicated if it already exists.
"""
from .database import SessionLocal
from .models import User, Business, Product, Notification, PlatformListing, MentorProfile
from .auth import hash_password
from .services import generate_sample_listings, notify

# Image URLs reuse photos already used by the original seed data; the UI falls back gracefully if one fails.
IMG_CRAFT = "https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=500&auto=format&fit=crop&q=80"
IMG_TEXTILE = "https://images.unsplash.com/photo-1607344645866-009c320c5ab8?w=500&auto=format&fit=crop&q=80"
IMG_SPICE = "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=500&auto=format&fit=crop&q=80"
IMG_SPICE2 = "https://images.unsplash.com/photo-1599940824399-b87987ceb72a?w=500&auto=format&fit=crop&q=80"
IMG_TECH = "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=500&auto=format&fit=crop&q=80"

# (business name, title, description, price, category, image, stock)
NEW_PRODUCTS = [
    ("Earthy Crafts", "Hand-painted Madhubani Wall Plate Set (3 pcs)",
     "Three ceramic wall plates hand-painted in traditional Madhubani motifs by women artisans of Bihar and Rajasthan.",
     1350.0, "Handicrafts & Decor", IMG_CRAFT, 30),
    ("Earthy Crafts", "Jute & Cotton Macrame Wall Hanging",
     "Boho wall hanging knotted by hand from natural jute and recycled cotton cord. 60 cm drop.",
     950.0, "Handicrafts & Decor", IMG_CRAFT, 40),
    ("Earthy Crafts", "Jaipur Blue Pottery Tea Light Holders (Set of 4)",
     "Quartz-based blue pottery tea light holders, glazed and fired using the centuries-old Jaipur technique.",
     680.0, "Handicrafts & Decor", IMG_CRAFT, 60),
    ("Earthy Crafts", "Block-Printed Cotton Double Bedsheet",
     "Soft 200TC cotton bedsheet hand block-printed with vegetable dyes, includes two pillow covers.",
     1899.0, "Handicrafts & Decor", IMG_TEXTILE, 22),
    ("Earthy Crafts", "Hand-embroidered Phulkari Dupatta",
     "Lightweight cotton dupatta with dense silk-thread Phulkari embroidery, made by a Punjab women's collective.",
     1650.0, "Fashion & Apparel", IMG_TEXTILE, 18),

    ("SpiceRoute Organics", "Cold-Pressed Virgin Coconut Oil (500 ml)",
     "Single-batch, cold-pressed virgin coconut oil from Kerala smallholder farms. No heat, no additives.",
     425.0, "Food & Beverage", IMG_SPICE2, 80),
    ("SpiceRoute Organics", "Tellicherry Black Pepper (100 g)",
     "Bold, aromatic Tellicherry peppercorns, sun-dried and sorted by hand.",
     320.0, "Food & Beverage", IMG_SPICE2, 90),
    ("SpiceRoute Organics", "Organic Jaggery Powder (500 g)",
     "Chemical-free sugarcane jaggery powder, a mineral-rich alternative to refined sugar.",
     210.0, "Food & Beverage", IMG_SPICE, 120),
    ("SpiceRoute Organics", "Wild Forest Honey (500 g)",
     "Raw, unprocessed honey gathered by tribal cooperatives from forest hives.",
     560.0, "Food & Beverage", IMG_SPICE, 45),
    ("SpiceRoute Organics", "Masala Chai Blend (200 g)",
     "Small-batch chai masala with cardamom, ginger, clove and cinnamon ground to order.",
     290.0, "Food & Beverage", IMG_SPICE2, 70),

    ("AuraTech AI Health", "AuraHealth Maternal Risk Screening: Clinic Monthly Plan",
     "Month-to-month licence of the AI triage tool for one clinic, with offline sync and WhatsApp-style alerts.",
     1299.0, "Tech & Healthcare", IMG_TECH, 200),
    ("AuraTech AI Health", "ASHA Worker Training Module Pack",
     "Self-paced digital training kit on early maternal danger-sign detection, in 5 regional languages.",
     3500.0, "Tech & Healthcare", IMG_TECH, 150),

    ("Coir & Weave Studio", "Handwoven Coir Doormat",
     "Durable natural coir doormat woven by Alappuzha women weavers. Biodegradable and weather-resistant.",
     549.0, "Handicrafts & Decor", IMG_CRAFT, 55),
    ("Coir & Weave Studio", "Banana-Fibre Tote Bag",
     "Strong, lightweight tote made from upcycled banana-fibre fabric with cotton lining.",
     799.0, "Fashion & Apparel", IMG_TEXTILE, 35),
    ("Coir & Weave Studio", "Kasavu Cotton Saree (Kerala)",
     "Handloom cotton saree with the classic gold kasavu border, woven by a Balaramapuram cooperative.",
     3200.0, "Fashion & Apparel", IMG_TEXTILE, 14),
]


def _av(seed):
    return f"https://api.dicebear.com/7.x/initials/svg?seed={seed}"


# (name, email, phone, short bio, designation, domain, years, rate/hr, availability, profile bio)
NEW_MENTORS = [
    ("Adv. Neha Kapoor", "neha@legalshakti.in", "+91 98100 11001",
     "Corporate & IP lawyer helping women-led MSMEs stay compliant.",
     "Corporate & IP Lawyer", "Legal & Compliance", 12, 0.0, "Mondays & Wednesdays (6 PM - 8 PM)",
     "Company registration, GST and MSME compliance, trademarks, founder agreements and contract review for early-stage businesses."),
    ("Dr. Lakshmi Iyer", "lakshmi@healthbridge.in", "+91 98100 11002",
     "Digital-health leader and former hospital-network CTO.",
     "Digital Health & AI Advisor", "Tech & Healthcare", 16, 1500.0, "Fridays (4 PM - 7 PM)",
     "Product strategy for health-tech, clinical validation, data privacy, and selling to hospitals and public health programmes."),
    ("Pooja Malhotra", "pooja@scalecfo.in", "+91 98100 11003",
     "Fractional CFO for 40+ small businesses.",
     "Fractional CFO & Funding Strategist", "Finance & Seed Pitching", 11, 1200.0, "Saturdays (11 AM - 3 PM)",
     "Cash-flow management, MUDRA and bank-loan readiness, unit economics, investor-ready financial models."),
    ("Farah Khan", "farah@d2cgrowth.in", "+91 98100 11004",
     "Built three marketplace-first brands on Amazon and Meesho.",
     "E-commerce & Marketplace Specialist", "Marketing & Brand Strategy", 8, 800.0, "Sundays (10 AM - 1 PM)",
     "Listing optimisation, marketplace ads, pricing against competitors, reviews and ratings strategy, social selling."),
    ("Anjali Deshpande", "anjali@opsmaster.in", "+91 98100 11005",
     "Supply chain head at a leading FMCG company.",
     "Operations & Supply Chain Head", "Operations & Supply Chain", 15, 0.0, "Wednesdays (7 PM - 9 PM)",
     "Sourcing from artisan clusters, quality control, packaging, logistics cost reduction and scaling production without losing quality."),
    ("Revathi Subramanian", "revathi@exportready.in", "+91 98100 11006",
     "Export consultant working with 200+ handicraft exporters.",
     "Export & Cross-border Trade Consultant", "Export & Global Trade", 13, 1000.0, "Thursdays (3 PM - 6 PM)",
     "IEC and export documentation, DGFT schemes, Etsy and Amazon Global Selling, shipping, customs and international pricing."),
    ("Tanvi Joshi", "tanvi@impactvc.in", "+91 98100 11007",
     "Impact investor focused on women-led early-stage ventures.",
     "Impact Investor & Angel", "Finance & Seed Pitching", 10, 0.0, "Tuesdays (11 AM - 1 PM)",
     "Pitch deck review, term sheets, valuation, and introductions to angel networks and women-focused funds."),
    ("Meenakshi Rao", "meenakshi@brandcraft.in", "+91 98100 11008",
     "Brand designer for artisan and organic-food labels.",
     "Brand & Packaging Designer", "Marketing & Brand Strategy", 9, 600.0, "Saturdays (2 PM - 5 PM)",
     "Brand identity, packaging that sells, product photography, storytelling for handmade and sustainable products."),
    ("Dr. Shalini Bhatt", "shalini@skillsfirst.in", "+91 98100 11009",
     "Founder of a skilling nonprofit with 10,000+ women trained.",
     "Skilling & Community Enterprise Coach", "Operations & Supply Chain", 18, 0.0, "Fridays (10 AM - 12 PM)",
     "Building cooperatives and self-help-group enterprises, hiring and training, and tapping government skilling programmes."),
    ("Ishita Banerjee", "ishita@datagrow.in", "+91 98100 11010",
     "Data scientist turned startup advisor.",
     "Tech, Data & AI Advisor", "Tech & Healthcare", 7, 900.0, "Sundays (4 PM - 7 PM)",
     "Choosing no-code and cloud tools, analytics for small shops, automating orders and inventory, practical AI adoption."),
]


def ensure_marketplace_extras():
    db = SessionLocal()
    try:
        # --- extra seller -------------------------------------------------
        meera = db.query(User).filter(User.email == "meera@coirweave.in").first()
        if not meera:
            meera = User(
                full_name="Meera Nair",
                email="meera@coirweave.in",
                password_hash=hash_password("secret123"),
                role="entrepreneur",
                phone="+91 98765 66666",
                bio="Runs a women-led coir and natural-fibre studio in Alappuzha.",
                avatar_url="https://api.dicebear.com/7.x/initials/svg?seed=Meera Nair",
            )
            db.add(meera)
            db.commit()
            db.refresh(meera)

        coir = db.query(Business).filter(Business.business_name == "Coir & Weave Studio").first()
        if not coir:
            coir = Business(
                user_id=meera.id,
                business_name="Coir & Weave Studio",
                category="Handicrafts & Decor",
                description="Natural-fibre home goods and accessories woven by a cooperative of 25 women in Alappuzha.",
                website_url="https://coirweave.example.com",
                city="Alappuzha",
                state="Kerala",
                stage="Early Stage",
                annual_revenue=420000.0,
                logo_url="https://images.unsplash.com/photo-1606857521015-7f9fcf423740?w=200&auto=format&fit=crop&q=80",
                is_verified=True,
            )
            db.add(coir)
            db.commit()
            db.refresh(coir)

        # --- extra mentors --------------------------------------------------
        new_mentors = 0
        for (name, email, phone, ubio, desig, domain, yrs, rate, avail, pbio) in NEW_MENTORS:
            u = db.query(User).filter(User.email == email).first()
            if not u:
                u = User(full_name=name, email=email, password_hash=hash_password("secret123"),
                         role="mentor", phone=phone, bio=ubio, avatar_url=_av(name))
                db.add(u)
                db.flush()
            if not db.query(MentorProfile).filter(MentorProfile.user_id == u.id).first():
                db.add(MentorProfile(user_id=u.id, title_designation=desig, expertise_domain=domain,
                                     years_experience=yrs, linkedin_url="https://linkedin.com",
                                     hourly_rate=rate, bio=pbio, availability=avail, is_verified=True))
                new_mentors += 1
        db.commit()
        if new_mentors:
            print(f"Marketplace: added {new_mentors} new mentors.")

        # --- products -----------------------------------------------------
        all_biz = db.query(Business).order_by(Business.id).all()

        def find_business(name):
            # exact match first, then prefix (e.g. "Earthy Crafts" -> "Earthy Crafts Heritage")
            for b in all_biz:
                if b.business_name.lower() == name.lower():
                    return b
            for b in all_biz:
                if b.business_name.lower().startswith(name.lower()):
                    return b
            return None

        added = 0
        for biz_name, title, desc, price, cat, img, stock in NEW_PRODUCTS:
            biz = find_business(biz_name)
            if not biz:
                continue
            exists = db.query(Product).filter(Product.business_id == biz.id, Product.title == title).first()
            if exists:
                continue
            db.add(Product(business_id=biz.id, title=title, description=desc, price=price,
                           category=cat, image_url=img, inventory_count=stock, is_active=True))
            added += 1
        if added:
            db.commit()
            print(f"Marketplace: added {added} new products.")

        # --- cross-platform benchmarks for any product lacking them --------
        for p in db.query(Product).all():
            has_any = db.query(PlatformListing).filter(PlatformListing.product_id == p.id).first()
            if not has_any:
                generate_sample_listings(db, p, commit=False)
        db.commit()

        # --- starter notifications so the bell is not empty on first run ---
        for u in db.query(User).all():
            if db.query(Notification).filter(Notification.user_id == u.id).first():
                continue
            notify(db, u.id, "Notifications are now on 🔔",
                   "You'll be alerted here about orders, scheme decisions, mentor bookings and price changes.",
                   "info", "/?view=home", commit=False)
            if u.role in ("entrepreneur", "founder"):
                notify(db, u.id, "New: compare prices across platforms",
                       "Open any marketplace item and tap Compare to see how it stacks up on Amazon, Flipkart and more.",
                       "price", "/?view=marketplace", commit=False)
        db.commit()
    except Exception as exc:
        db.rollback()
        print(f"Marketplace seed note: {exc}")
    finally:
        db.close()
