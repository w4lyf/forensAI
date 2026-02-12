import requests
import base64
from io import BytesIO
from PIL import Image
import win32clipboard
import win32con
import pyautogui
import time
import hashlib

# ---------------- CONFIG ----------------
PAYLOAD_URL = "http://192.168.29.39:8000/gemini/payload"
EDITOR_XY = (80, 675)
POLL_INTERVAL = 2  # seconds
# ----------------------------------------

last_job_hash = None

def clipboard_image_from_b64(image_b64: str):
    img_data = base64.b64decode(image_b64)
    image = Image.open(BytesIO(img_data))

    output = BytesIO()
    image.convert("RGB").save(output, "BMP")
    data = output.getvalue()[14:]  # strip BMP header

    win32clipboard.OpenClipboard()
    win32clipboard.EmptyClipboard()
    win32clipboard.SetClipboardData(win32con.CF_DIB, data)
    win32clipboard.CloseClipboard()

def job_hash(prompt: str, image_b64: str) -> str:
    h = hashlib.sha256()
    h.update(prompt.encode())
    h.update(image_b64.encode())
    return h.hexdigest()

print("🟢 Gemini sandbox worker started")

while True:
    try:
        r = requests.get(PAYLOAD_URL, timeout=5)
        data = r.json()

        # No work
        if "message" in data:
            time.sleep(POLL_INTERVAL)
            continue

        prompt = data["prompt"]
        image_b64 = data["image_base64"]

        current_hash = job_hash(prompt, image_b64)

        # Skip duplicate job
        if current_hash == last_job_hash:
            time.sleep(POLL_INTERVAL)
            continue

        print("🆕 New job received")

        # 1️⃣ Copy image to clipboard
        clipboard_image_from_b64(image_b64)
        print("✅ Image copied to clipboard")

        # 2️⃣ Focus Gemini editor
        pyautogui.click(*EDITOR_XY)
        time.sleep(0.5)

        # 3️⃣ Paste image
        pyautogui.hotkey("ctrl", "v")
        time.sleep(1)
        print("✅ Image pasted")

        # 4️⃣ Type prompt
        pyautogui.typewrite(prompt, interval=0.06)
        print("✍️ Prompt typed")
        time.sleep(0.5)
        pyautogui.press("enter")

        last_job_hash = current_hash

    except Exception as e:
        print("❌ Error:", e)

    time.sleep(POLL_INTERVAL)
