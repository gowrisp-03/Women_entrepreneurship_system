"""Outbound delivery of notifications by email (SMTP) and SMS (Twilio, MSG91 or Fast2SMS).

Configuration comes from environment variables or a `backend/.env` file (see `.env.example`).
Nothing is sent unless a channel is configured AND the user has opted in on that channel.
If a channel is not configured, messages are logged to the console ("dry run") so the flow can be demoed.
All sending runs in a background thread and never raises into the request that triggered it.
"""
import base64
import json
import os
import re
import smtplib
import ssl
import threading
import urllib.parse
import urllib.request
from email.message import EmailMessage
from email.utils import formataddr

_ENV_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")


def _load_dotenv():
    if not os.path.exists(_ENV_PATH):
        return
    with open(_ENV_PATH, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_dotenv()


def _env(name, default=""):
    return os.environ.get(name, default).strip()


def email_configured() -> bool:
    return bool(_env("SMTP_HOST") and _env("SMTP_FROM"))


def sms_provider() -> str:
    return _env("SMS_PROVIDER").lower()


def sms_configured() -> bool:
    p = sms_provider()
    if p == "twilio":
        return all(_env(k) for k in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM"))
    if p == "msg91":
        return all(_env(k) for k in ("MSG91_AUTH_KEY", "MSG91_TEMPLATE_ID"))
    if p == "fast2sms":
        return bool(_env("FAST2SMS_API_KEY"))
    return False


def status() -> dict:
    return {"email_configured": email_configured(), "sms_configured": sms_configured(), "sms_provider": sms_provider() or None}


def normalize_phone(raw):
    """Return E.164 (+91XXXXXXXXXX default country) or None if it does not look like a phone number."""
    if not raw:
        return None
    digits = re.sub(r"[^\d+]", "", raw)
    if digits.startswith("+"):
        digits = "+" + re.sub(r"\D", "", digits)
    elif digits.startswith("00"):
        digits = "+" + digits[2:]
    else:
        d = re.sub(r"\D", "", digits)
        if len(d) == 10:
            digits = "+" + (_env("SMS_DEFAULT_COUNTRY_CODE", "91")) + d
        elif len(d) == 12 and d.startswith("91"):
            digits = "+" + d
        else:
            return None
    return digits if 11 <= len(digits) <= 16 else None


# ------------------------------------------------------------------ email
def send_email(to_email: str, subject: str, body: str) -> bool:
    if not email_configured():
        print(f"[delivery dry-run] EMAIL to {to_email}: {subject}")
        return False
    host, port = _env("SMTP_HOST"), int(_env("SMTP_PORT", "587"))
    user, pwd = _env("SMTP_USER"), _env("SMTP_PASSWORD")
    sender = _env("SMTP_FROM")
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((_env("SMTP_FROM_NAME", "WE-Empower"), sender))
    msg["To"] = to_email
    msg.set_content(f"{body}\n\n-- \nWE-Empower: Women Entrepreneurship System\n"
                    f"You can change these alerts any time from the bell icon > Settings.")
    msg.add_alternative(
        f"""<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #fecdd3;border-radius:14px;overflow:hidden">
        <div style="background:#be123c;color:#fff;padding:14px 20px;font-weight:bold">WE-Empower</div>
        <div style="padding:20px"><h3 style="margin:0 0 8px;color:#0f172a">{_html(subject)}</h3>
        <p style="color:#334155;line-height:1.5;margin:0">{_html(body)}</p></div>
        <div style="background:#f8fafc;color:#94a3b8;font-size:11px;padding:10px 20px">Manage alerts from the bell icon &gt; Settings in the app.</div></div>""",
        subtype="html")
    if _env("SMTP_SSL").lower() in ("1", "true", "yes") or port == 465:
        with smtplib.SMTP_SSL(host, port, context=ssl.create_default_context(), timeout=20) as s:
            if user:
                s.login(user, pwd)
            s.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=20) as s:
            if _env("SMTP_STARTTLS", "true").lower() not in ("0", "false", "no"):
                s.starttls(context=ssl.create_default_context())
            if user:
                s.login(user, pwd)
            s.send_message(msg)
    return True


def _html(t):
    return (t or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# -------------------------------------------------------------------- sms
def _post(url, data=None, headers=None, as_json=False):
    payload = json.dumps(data).encode() if as_json else urllib.parse.urlencode(data or {}).encode()
    h = dict(headers or {})
    if as_json:
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=payload, headers=h, method="POST")
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status


def send_sms(to_phone: str, text: str) -> bool:
    if not sms_configured():
        print(f"[delivery dry-run] SMS to {to_phone}: {text}")
        return False
    p = sms_provider()
    text = text[:300]
    if p == "twilio":
        sid, tok = _env("TWILIO_ACCOUNT_SID"), _env("TWILIO_AUTH_TOKEN")
        auth = base64.b64encode(f"{sid}:{tok}".encode()).decode()
        _post(f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
              {"To": to_phone, "From": _env("TWILIO_FROM"), "Body": text}, {"Authorization": f"Basic {auth}"})
    elif p == "msg91":
        # MSG91 Flow API: template should contain a single variable ##message##
        _post("https://control.msg91.com/api/v5/flow/",
              {"template_id": _env("MSG91_TEMPLATE_ID"), "short_url": "0",
               "recipients": [{"mobiles": to_phone.lstrip("+"), "message": text}]},
              {"authkey": _env("MSG91_AUTH_KEY")}, as_json=True)
    elif p == "fast2sms":
        _post("https://www.fast2sms.com/dev/bulkV2",
              {"route": _env("FAST2SMS_ROUTE", "q"), "message": text, "numbers": to_phone[-10:]},
              {"authorization": _env("FAST2SMS_API_KEY")})
    return True


# --------------------------------------------------------------- dispatch
# types that are worth an SMS (SMS costs money; keep it to the important ones)
SMS_TYPES = {"order", "scheme", "mentor", "price", "warning", "success"}


def dispatch(email, phone, want_email, want_sms, title, message, ntype="info"):
    """Fire-and-forget delivery in a background thread."""
    def run():
        if want_email and email:
            try:
                send_email(email, title, message)
            except Exception as exc:
                print(f"Email delivery failed: {exc}")
        if want_sms and phone and ntype in SMS_TYPES:
            try:
                send_sms(phone, f"WE-Empower: {title}. {message}")
            except Exception as exc:
                print(f"SMS delivery failed: {exc}")
    threading.Thread(target=run, daemon=True).start()
