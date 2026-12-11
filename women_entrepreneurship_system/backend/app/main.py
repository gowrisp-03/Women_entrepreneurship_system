import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from .database import engine, Base
from .seed_data import seed_database
from .marketplace_seed import ensure_marketplace_extras
from .routers import (
    auth_routes, business_routes, scheme_routes, 
    mentor_routes, forum_routes, stats_routes,
    notification_routes, comparison_routes, order_routes
)

# Initialize database schema
Base.metadata.create_all(bind=engine)

# Seed realistic demo data
try:
    seed_database()
except Exception as e:
    print(f"Seed note: {e}")

# Add extra marketplace items, platform benchmarks and starter notifications (idempotent)
ensure_marketplace_extras()

app = FastAPI(
    title="🌸 WE-Empower: Women Entrepreneurship System API",
    description="A role-separated platform for women founders, entrepreneurs, mentors, and administrators.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware (permits both standalone frontend and integrated browser client)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(auth_routes.router)
app.include_router(business_routes.router)
app.include_router(scheme_routes.router)
app.include_router(mentor_routes.router)
app.include_router(forum_routes.router)
app.include_router(stats_routes.router)
app.include_router(notification_routes.router)
app.include_router(comparison_routes.router)
app.include_router(order_routes.router)

# Locate Frontend directory
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(os.path.dirname(BASE_DIR), "frontend")


@app.get("/api/health", tags=["Health"])
def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "system": "Women Entrepreneurship System",
        "version": "1.0.0"
    }


# Serve Frontend Static Assets if frontend directory exists
if os.path.exists(FRONTEND_DIR):
    # Route for the Single-Page Application root
    @app.get("/")
    def serve_frontend_index():
        index_file = os.path.join(FRONTEND_DIR, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
        return {"message": "Welcome to Women Entrepreneurship System API. Interactive docs available at /docs"}

    @app.get("/shop")
    def serve_customer_shop():
        """Customer-facing mobile shopping app (cart, UPI QR checkout, order tracking)."""
        return FileResponse(os.path.join(FRONTEND_DIR, "shop.html"))

    @app.get("/product-qr")
    def serve_product_qr_page():
        """Printable QR tags: scanning one opens that product in the shop."""
        return FileResponse(os.path.join(FRONTEND_DIR, "product-qr.html"))

    @app.get("/manifest.webmanifest")
    def serve_manifest():
        return FileResponse(os.path.join(FRONTEND_DIR, "manifest.webmanifest"), media_type="application/manifest+json")

    @app.get("/sw.js")
    def serve_service_worker():
        # served from the root so the worker can control /shop
        return FileResponse(os.path.join(FRONTEND_DIR, "sw.js"), media_type="application/javascript",
                            headers={"Cache-Control": "no-cache"})

    ROLE_DASHBOARD_FILES = {
        "founder": "founder-dashboard.html",
        "entrepreneur": "entrepreneur-dashboard.html",
        "mentor": "mentor-dashboard.html",
        "admin": "admin-dashboard.html",
    }

    @app.get("/dashboard/{role_name}")
    def serve_role_dashboard(role_name: str):
        """Serve dedicated dashboard page for founder, entrepreneur, mentor, or admin."""
        filename = ROLE_DASHBOARD_FILES.get(role_name.lower())
        if not filename:
            raise HTTPException(status_code=404, detail="Dashboard page not found for this role")
        page_file = os.path.join(FRONTEND_DIR, filename)
        if not os.path.exists(page_file):
            raise HTTPException(status_code=404, detail="Dashboard HTML file missing")
        return FileResponse(page_file)

    # Mount remaining static assets (CSS, JS, images)
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")
