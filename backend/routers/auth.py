import os
import sqlite3
import random
import smtplib
import uuid
import requests
import datetime
from email.mime.text import MIMEText
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

router = APIRouter()

SENDER_EMAIL = os.getenv("SENDER_EMAIL")
APP_PASSWORD = os.getenv("APP_PASSWORD")
DB_PATH = "database.db"

# --- IN-MEMORY OTP STORE ---
OTP_STORE = {}

# --- MODELS ---
class EmailRequest(BaseModel):
    email: str

class VerifyRequest(BaseModel):
    email: str
    otp: str

# --- HELPERS ---
def get_system_mac():
    mac = uuid.getnode()
    return ':'.join(('%012X' % mac)[i:i+2] for i in range(0, 12, 2))

def get_public_ip():
    try:
        return requests.get("https://api.ipify.org", timeout=2).text
    except:
        return "Unknown"

def init_auth_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    # Users Table
    c.execute("CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY)")
    # Allowed Devices
    c.execute("""
    CREATE TABLE IF NOT EXISTS allowed_devices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mac_address TEXT,
        ip_address TEXT
    )
    """)
    # Logs
    c.execute("""
    CREATE TABLE IF NOT EXISTS login_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT,
        mac_address TEXT,
        ip_address TEXT,
        login_time TEXT
    )
    """)
    conn.commit()
    conn.close()

# Run DB Init immediately
init_auth_db()

# --- ENDPOINTS ---

@router.get("/system-info")
async def system_info():
    return {
        "mac": get_system_mac(),
        "ip": get_public_ip()
    }

@router.post("/send-otp")
async def send_otp(req: EmailRequest):
    email = req.email
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    # 1. Check User (Auto-create for demo/first-run prevention)
    c.execute("SELECT * FROM users WHERE email=?", (email,))
    if not c.fetchone():
        print(f"[Auth] ⚠️ User not found. Auto-registering {email} for demo.")
        c.execute("INSERT INTO users (email) VALUES (?)", (email,))
        conn.commit()

    # 2. Check Device (Auto-register for demo)
    current_mac = get_system_mac()
    current_ip = get_public_ip()
    
    c.execute("SELECT * FROM allowed_devices WHERE mac_address=?", (current_mac,))
    if not c.fetchone():
        print(f"[Auth] ⚠️ New Device {current_mac}. Auto-authorizing for demo.")
        c.execute("INSERT INTO allowed_devices (mac_address, ip_address) VALUES (?, ?)", (current_mac, current_ip))
        conn.commit()
    
    conn.close()

    # 3. Generate OTP
    otp = str(random.randint(100000, 999999))
    OTP_STORE[email] = otp
    
    # DEV LOG (So you can login without email configured)
    print(f"\n[🔑 OTP] CODE FOR {email}: {otp}\n")

    # 4. Send Email (if configured)
    if SENDER_EMAIL and APP_PASSWORD:
        try:
            msg = MIMEText(f"Your ForensAI Access Code: {otp}")
            msg["Subject"] = "Forensic Access Verification"
            msg["From"] = SENDER_EMAIL
            msg["To"] = email
            
            server = smtplib.SMTP("smtp.gmail.com", 587)
            server.starttls()
            server.login(SENDER_EMAIL, APP_PASSWORD)
            server.send_message(msg)
            server.quit()
        except Exception as e:
            print(f"[Auth] Email failed: {e}")
    
    return {"status": "OTP sent"}

@router.post("/verify-otp")
async def verify_otp(req: VerifyRequest):
    if OTP_STORE.get(req.email) == req.otp:
        # Log success
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        login_time = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        c.execute("INSERT INTO login_logs (email, mac_address, ip_address, login_time) VALUES (?, ?, ?, ?)", 
                  (req.email, get_system_mac(), get_public_ip(), login_time))
        conn.commit()
        conn.close()
        
        # Clear OTP
        del OTP_STORE[req.email]
        return {"status": "Login success"}
    
    return {"status": "Invalid OTP"}