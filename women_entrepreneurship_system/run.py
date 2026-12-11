#!/usr/bin/env python
"""
Women Entrepreneurship System (WE-Empower)
Quick-Launch Runner Script
"""
import sys
import os

# Add backend directory to sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(CURRENT_DIR, "backend")
sys.path.insert(0, BACKEND_DIR)


def main():
    try:
        import uvicorn
        from app.main import app
    except ImportError as e:
        print("\n" + "=" * 60)
        print("❌ Missing required dependencies!")
        print(f"Details: {e}")
        print("\nPlease run the following command to install required packages:")
        print("    py -m pip install -r backend/requirements.txt")
        print("=" * 60 + "\n")
        sys.exit(1)

    print("\n" + "🌸" * 30)
    print("   🌸 WE-Empower: Women Entrepreneurship System 🌸   ")
    print("🌸" * 30)
    print("\n🚀 Starting server...")
    print("👉 Frontend Application:  http://127.0.0.1:8000")
    print("👉 Interactive API Docs:  http://127.0.0.1:8000/docs")
    print("👉 Alternative ReDoc:     http://127.0.0.1:8000/redoc")
    print("\n🔑 Demo Credentials:")
    print("   • Entrepreneur: ananya@earthycrafts.com | secret123")
    print("   • Mentor:       sunita@finmentor.com   | secret123")
    print("   • Admin:        admin@shakti.org       | admin123")
    print("=" * 60)

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True, app_dir=BACKEND_DIR)


if __name__ == "__main__":
    main()
