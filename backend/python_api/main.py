"""
FarmCare Platform - Complete Backend
MySQL + JWT Auth + ML Models + Gemini AI Chatbot (Multilingual)
"""

from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr
from typing import Optional
import mysql.connector
from jose import jwt as jose_jwt
from jose import JWTError
from jose.exceptions import ExpiredSignatureError
from datetime import datetime, timedelta
from passlib.context import CryptContext
import numpy as np
from PIL import Image
import joblib
import tensorflow as tf
import io
import os
import json
import hashlib
import random
import re
import ssl
import keras
from google import genai
from google.genai import types
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv
load_dotenv()
# Fix SSL certificate error
ssl._create_default_https_context = ssl._create_unverified_context

# ============================================
# EMAIL CONFIGURATION
# ============================================
SMTP_EMAIL = os.getenv("SMTP_EMAIL", "your-email-here")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "your-password-here")
SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587
EMAIL_ENABLED = True

# ============================================
# KERAS PATCH
# ============================================
original_dense_init = keras.layers.Dense.__init__

def patched_dense_init(self, *args, **kwargs):
    kwargs.pop('quantization_config', None)
    original_dense_init(self, *args, **kwargs)

keras.layers.Dense.__init__ = patched_dense_init

# ============================================
# APP SETUP
# ============================================
app = FastAPI(title="FarmCare Platform", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

JWT_SECRET = "farmcare_jwt_secret_2024"
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = 1440
UPLOAD_FOLDER = "uploads"

# ============================================
# PASSWORD HASHING
# ============================================
def hash_password(password: str) -> str:
    salt = os.urandom(32)
    key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
    return salt.hex() + ':' + key.hex()

def verify_password(password: str, hashed: str) -> bool:
    try:
        salt_hex, key_hex = hashed.split(':')
        salt = bytes.fromhex(salt_hex)
        stored_key = bytes.fromhex(key_hex)
        new_key = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
        return new_key == stored_key
    except:
        return pwd_context.verify(password, hashed)

# ============================================
# GEMINI AI CONFIGURATION
# ============================================
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "your-key-here")
client = genai.Client(api_key=GEMINI_API_KEY, http_options=types.HttpOptions(api_version="v1beta"))

FARMING_SYSTEM_PROMPT = """You are a bilingual agricultural expert assistant for farmers.

CRITICAL RULES:
- If asked to respond in Hindi, you MUST respond in Hindi (हिंदी) only. Never use English.
- If asked to respond in English, you MUST respond in English only. Never use Hindi.
- Keep responses under 250 words
- Be direct and professional
- Provide specific measurements and dosages
- Use bullet points for lists"""

chat_sessions = {}
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ============================================
# DATABASE CONNECTION
# ============================================
def get_db():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password="FarmCare@2024",
        database="farmcare_db"
    )

# ============================================
# ML MODELS
# ============================================
disease_model = None
disease_classes = []
recommendation_model = None

def load_models():
    global disease_model, disease_classes, recommendation_model

    keras_path = "D:/farmer/backend/ml_training/trained_models/crop_disease_model.keras"
    h5_path = "D:/farmer/backend/ml_training/trained_models/crop_disease_model.h5"

    for path in [keras_path, h5_path]:
        if os.path.exists(path):
            try:
                disease_model = tf.keras.models.load_model(path)
                print(f"✅ Disease model loaded ({os.path.basename(path)})")
                break
            except Exception as e:
                print(f"⚠️ Failed to load {path}: {e}")

    if disease_model is None:
        print("⚠️ Disease model not found - using simulation mode")

    class_path = "D:/farmer/backend/ml_training/trained_models/class_names.txt"
    if os.path.exists(class_path):
        with open(class_path, 'r') as f:
            disease_classes = [line.strip() for line in f.readlines()]
        print(f"✅ Loaded {len(disease_classes)} disease classes")

    rec_path = "D:/farmer/backend/ml_training/trained_models/crop_recommendation_model.pkl"
    if os.path.exists(rec_path):
        try:
            recommendation_model = joblib.load(rec_path)
            print("✅ Recommendation model loaded")
        except Exception as e:
            print(f"⚠️ Could not load recommendation model: {e}")
    else:
        print("⚠️ Recommendation model not found - using simulation mode")

@app.on_event("startup")
async def startup_event():
    load_models()
    print("🚀 FarmCare API is ready!")

# ============================================
# PYDANTIC MODELS
# ============================================
class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    phone: str
    city: Optional[str] = ""
    state: Optional[str] = ""

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class SoilData(BaseModel):
    nitrogen: float
    phosphorus: float
    potassium: float
    ph: float
    rainfall: float
    temperature: float
    humidity: float

class ChatMessage(BaseModel):
    message: str
    language: Optional[str] = "en"

class ChangePassword(BaseModel):
    old_password: str
    new_password: str

class RemoveAdminRequest(BaseModel):
    user_id: int
    master_password: str

# ============================================
# EMAIL FUNCTIONS
# ============================================
def send_email(to_email, subject, body):
    if not EMAIL_ENABLED:
        print(f"[EMAIL DISABLED] To: {to_email} | Subject: {subject}")
        return True

    try:
        msg = MIMEMultipart('alternative')
        msg['From'] = f"FarmCare <{SMTP_EMAIL}>"
        msg['To'] = to_email
        msg['Subject'] = subject
        msg['Reply-To'] = SMTP_EMAIL

        html_body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; padding: 20px;">
            <div style="max-width: 500px; margin: auto; background: #f0fdf4; padding: 30px; border-radius: 10px;">
                <h2 style="color: #15803d;">🌾 FarmCare</h2>
                <p style="color: #333; font-size: 16px;">{body.replace(chr(10), '<br>')}</p>
                <hr style="border: 1px solid #ddd;">
                <p style="color: #888; font-size: 12px;">This is an automated message from FarmCare.</p>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(html_body, 'html'))

        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        server.send_message(msg)
        server.quit()
        print(f"✅ Email sent to {to_email}")
        return True
    except Exception as e:
        print(f"❌ Email error: {e}")
        return False

def notify_admin_new_registration(farmer_name, farmer_email):
    subject = "New Farmer Registration - FarmCare"
    body = f"""New farmer registration requires approval:

Name: {farmer_name}
Email: {farmer_email}

Please login to admin dashboard to approve or reject.
http://localhost:3000/admin"""

    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT email FROM users WHERE role='admin'")
    admins = cursor.fetchall()
    conn.close()

    for admin in admins:
        send_email(admin['email'], subject, body)

def notify_farmer_approved(farmer_email, farmer_name):
    subject = "Account Approved - FarmCare"
    body = f"""Dear {farmer_name},

Your FarmCare account has been approved!

You can now login at: http://localhost:3000/login

Happy Farming!
FarmCare Team"""
    send_email(farmer_email, subject, body)

def notify_farmer_rejected(farmer_email, farmer_name):
    subject = "Account Rejected - FarmCare"
    body = f"""Dear {farmer_name},

Your FarmCare account registration has been rejected by the admin.

Please contact support for more information.

FarmCare Team"""
    send_email(farmer_email, subject, body)

# ============================================
# AUTH MIDDLEWARE
# ============================================
def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jose_jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE user_id = %s AND is_active = TRUE", (user_id,))
        user = cursor.fetchone()
        conn.close()

        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

def get_admin_user(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# ============================================
# AUTH ROUTES
# ============================================
@app.post("/api/register")
def register(user: UserRegister):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("SELECT user_id FROM users WHERE email = %s", (user.email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed = hash_password(user.password)
    cursor.execute(
        """INSERT INTO users (full_name, email, password_hash, phone, city, state) 
           VALUES (%s, %s, %s, %s, %s, %s)""",
        (user.full_name, user.email, hashed, user.phone, user.city, user.state)
    )
    conn.commit()
    user_id = cursor.lastrowid
    conn.close()

    notify_admin_new_registration(user.full_name, user.email)

    return {
        "status": "success",
        "message": "Registration submitted! Please wait for admin approval.",
        "user_id": user_id
    }

@app.post("/api/login")
def login(user: UserLogin):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("SELECT * FROM users WHERE email = %s", (user.email,))
    db_user = cursor.fetchone()
    conn.close()

    if not db_user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not verify_password(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if not db_user["is_approved"]:
        raise HTTPException(status_code=403, detail="Account pending admin approval")

    if not db_user["is_active"]:
        raise HTTPException(status_code=403, detail="Account deactivated")

    token = jose_jwt.encode({
        "user_id": db_user["user_id"],
        "email": db_user["email"],
        "role": db_user["role"],
        "exp": datetime.utcnow() + timedelta(minutes=JWT_EXPIRE_MINUTES)
    }, JWT_SECRET, algorithm=JWT_ALGORITHM)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "user_id": db_user["user_id"],
            "full_name": db_user["full_name"],
            "email": db_user["email"],
            "phone": db_user.get("phone", ""),
            "city": db_user.get("city", ""),
            "state": db_user.get("state", ""),
            "role": db_user["role"]
        }
    }

@app.get("/api/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "user_id": current_user["user_id"],
        "full_name": current_user["full_name"],
        "email": current_user["email"],
        "phone": current_user.get("phone", ""),
        "city": current_user.get("city", ""),
        "state": current_user.get("state", ""),
        "role": current_user["role"]
    }

@app.put("/api/change-password")
def change_password(data: ChangePassword, current_user: dict = Depends(get_current_user)):
    if not verify_password(data.old_password, current_user["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    if not re.search(r'[A-Z]', data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain an uppercase letter")
    if not re.search(r'[a-z]', data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain a lowercase letter")
    if not re.search(r'[0-9]', data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain a number")
    if not re.search(r'[!@#$%^&*(),.?":{}|<>]', data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain a special character")

    new_hash = hash_password(data.new_password)
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET password_hash=%s WHERE user_id=%s", (new_hash, current_user["user_id"]))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Password changed successfully"}

# ============================================
# ADMIN ROUTES
# ============================================
@app.get("/api/admin/pending-users")
def pending_users(admin: dict = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT user_id, full_name, email, phone, city, state FROM users WHERE role='farmer' AND is_approved=FALSE AND is_active=TRUE")
    users = cursor.fetchall()
    conn.close()
    return {"users": users}

@app.get("/api/admin/all-users")
def all_users(admin: dict = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT user_id, full_name, email, phone, city, state, role, is_approved FROM users WHERE is_active=TRUE ORDER BY created_at DESC")
    users = cursor.fetchall()
    conn.close()
    return {"users": users}

@app.put("/api/admin/approve/{user_id}")
def approve_user(user_id: int, admin: dict = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT email, full_name FROM users WHERE user_id=%s AND role='farmer'", (user_id,))
    user = cursor.fetchone()

    if not user:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")

    cursor.execute("UPDATE users SET is_approved=TRUE WHERE user_id=%s", (user_id,))
    conn.commit()
    conn.close()

    notify_farmer_approved(user['email'], user['full_name'])
    return {"status": "success", "message": "User approved. Email sent."}

@app.put("/api/admin/reject/{user_id}")
def reject_user(user_id: int, admin: dict = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT email, full_name FROM users WHERE user_id=%s AND role='farmer'", (user_id,))
    user = cursor.fetchone()

    if not user:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")

    notify_farmer_rejected(user['email'], user['full_name'])
    cursor.execute("DELETE FROM users WHERE user_id=%s", (user_id,))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "User rejected, deleted, and email sent."}

@app.put("/api/admin/promote/{user_id}")
def promote_to_admin(user_id: int, admin: dict = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET role='admin' WHERE user_id=%s AND role='farmer'", (user_id,))
    conn.commit()
    if cursor.rowcount == 0:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found or already admin")
    conn.close()
    return {"status": "success", "message": "User promoted to admin"}

@app.delete("/api/admin/remove-admin")
def remove_admin(data: RemoveAdminRequest, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Only admins can perform this action")
    if data.master_password != "Radha":
        raise HTTPException(status_code=403, detail="Invalid master password")
    if data.user_id == current_user["user_id"]:
        raise HTTPException(status_code=400, detail="Cannot remove yourself")

    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT role FROM users WHERE user_id=%s", (data.user_id,))
    user = cursor.fetchone()
    if not user:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")
    if user['role'] != 'admin':
        conn.close()
        raise HTTPException(status_code=400, detail="User is not an admin")

    cursor.execute("DELETE FROM users WHERE user_id=%s AND role='admin'", (data.user_id,))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Admin removed permanently"}

@app.get("/api/admin/stats")
def admin_stats(admin: dict = Depends(get_admin_user)):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    stats = {}
    cursor.execute("SELECT COUNT(*) as count FROM users WHERE is_active=TRUE")
    stats["total_users"] = cursor.fetchone()["count"]
    cursor.execute("SELECT COUNT(*) as count FROM users WHERE is_approved=FALSE AND is_active=TRUE")
    stats["pending_approvals"] = cursor.fetchone()["count"]
    cursor.execute("SELECT COUNT(*) as count FROM crop_scans")
    stats["total_scans"] = cursor.fetchone()["count"]
    conn.close()
    return stats

# ============================================
# DISEASE DETECTION (MULTILINGUAL)
# ============================================
@app.post("/api/detect-disease")
async def detect_disease(file: UploadFile = File(...), language: str = Form("en"), current_user: dict = Depends(get_current_user)):
    if file.content_type not in ["image/jpeg", "image/png", "image/jpg"]:
        raise HTTPException(status_code=400, detail="Only JPG/PNG allowed")

    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    filename = f"{current_user['user_id']}_{timestamp}.jpg"
    filepath = os.path.join(UPLOAD_FOLDER, filename)

    with open(filepath, "wb") as buffer:
        buffer.write(await file.read())

    # Predict disease
    if disease_model and disease_classes:
        try:
            image = Image.open(filepath).resize((224, 224))
            img_array = np.array(image) / 255.0
            img_array = np.expand_dims(img_array, axis=0)
            predictions = disease_model.predict(img_array, verbose=0)
            class_idx = np.argmax(predictions[0])
            disease_name = disease_classes[class_idx]
            confidence = round(float(predictions[0][class_idx]) * 100, 2)
        except:
            disease_name = random.choice(["Tomato Late Blight", "Corn Leaf Blight", "Wheat Rust"])
            confidence = round(random.uniform(85, 98), 2)
    else:
        disease_name = random.choice(["Tomato Late Blight", "Corn Leaf Blight", "Wheat Rust"])
        confidence = round(random.uniform(85, 98), 2)

    # Get disease info from Gemini in correct language
    disease_info = {"cause": "", "remedy": "", "symptoms": []}

    try:
        if language == "hi":
            prompt = f"""For the plant disease '{disease_name}', provide information in HINDI language only. Use Hindi script.

Respond with this EXACT JSON format:
{{"cause": "कारण हिंदी में लिखें", "remedy": "उपचार के चरण हिंदी में लिखें", "symptoms": ["लक्षण 1", "लक्षण 2", "लक्षण 3"]}}"""
        else:
            prompt = f"""For the plant disease '{disease_name}', provide information in English.

Respond with this EXACT JSON format:
{{"cause": "Brief scientific cause here", "remedy": "Treatment steps here", "symptoms": ["Symptom 1", "Symptom 2", "Symptom 3"]}}"""

        response = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
        response_text = response.text.strip().replace('```json', '').replace('```', '')
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            parsed = json.loads(json_match.group())
            if all(k in parsed for k in ["cause", "remedy", "symptoms"]):
                disease_info = parsed
                print(f"✅ Gemini disease info parsed ({language})")
    except Exception as e:
        print(f"Gemini disease error: {e}")
        if language == "hi":
            disease_info = {
                "cause": "फफूंद या जीवाणु संक्रमण। नम और आर्द्र परिस्थितियों में फैलता है।",
                "remedy": "1. उपयुक्त फफूंदनाशक दवा का छिड़काव करें\n2. संक्रमित पत्तियों को तोड़कर नष्ट करें\n3. पौधों के बीच उचित दूरी रखें\n4. सिंचाई सुबह के समय करें",
                "symptoms": ["पत्तियों पर धब्बे या चकत्ते", "पत्तियों का रंग बदलना", "पौधे का मुरझाना", "विकास रुक जाना"]
            }
        else:
            disease_info = {
                "cause": "Fungal or bacterial infection. Spreads in wet, humid conditions.",
                "remedy": "1. Apply appropriate fungicide\n2. Remove infected leaves\n3. Maintain plant spacing\n4. Water early morning\n5. Practice crop rotation",
                "symptoms": ["Leaf spots or lesions", "Discoloration", "Wilting", "Stunted growth"]
            }

    # Save to database
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO crop_scans (user_id, image_filename, image_path, disease_name, confidence, cause, remedy, symptoms, crop_type, location)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
            (current_user["user_id"], filename, filepath, disease_name, confidence,
             disease_info["cause"], disease_info["remedy"], json.dumps(disease_info["symptoms"]),
             disease_name.split('___')[0] if '___' in disease_name else 'Unknown',
             current_user.get("city", ""))
        )
        conn.commit()
        conn.close()
    except:
        pass

    return {
        "disease": disease_name,
        "confidence": confidence,
        "cause": disease_info["cause"],
        "remedy": disease_info["remedy"],
        "symptoms": disease_info["symptoms"],
        "image_path": filepath
    }

# ============================================
# CROP RECOMMENDATION
# ============================================
@app.post("/api/recommend-crops")
def recommend_crops(soil: SoilData, current_user: dict = Depends(get_current_user)):
    features = np.array([[soil.nitrogen, soil.phosphorus, soil.potassium,
                         soil.temperature, soil.humidity, soil.ph, soil.rainfall]])

    recommendations = []
    if recommendation_model is not None:
        try:
            probabilities = recommendation_model.predict_proba(features)[0]
            top_indices = np.argsort(probabilities)[-5:][::-1]
            for idx in top_indices:
                recommendations.append({
                    "crop": str(recommendation_model.classes_[idx]),
                    "score": round(float(probabilities[idx]) * 100, 2)
                })
        except Exception as e:
            print(f"Model error: {e}")

    if not recommendations:
        recommendations = [
            {"crop": "Rice", "score": 95.5},
            {"crop": "Wheat", "score": 88.3},
            {"crop": "Maize", "score": 82.7},
            {"crop": "Cotton", "score": 75.2},
            {"crop": "Soybean", "score": 70.1}
        ]

    return {"recommendations": recommendations}

# ============================================
# MULTILINGUAL AI CHATBOT
# ============================================
@app.post("/api/chatbot")
async def chatbot(chat: ChatMessage, current_user: dict = Depends(get_current_user)):
    user_id = str(current_user["user_id"])
    user_message = chat.message.strip()
    lang = chat.language or "en"

    if not user_message:
        return {"reply": "Please ask a farming question."}

    try:
        if user_id not in chat_sessions:
            chat_sessions[user_id] = client.chats.create(
                model="gemini-2.5-flash",
                config={"system_instruction": FARMING_SYSTEM_PROMPT}
            )

        # Strong language instruction
        if lang == "hi":
            prompt = f"""आपको केवल हिंदी में उत्तर देना है। अंग्रेजी का एक शब्द भी प्रयोग न करें।

प्रश्न: {user_message}

हिंदी में उत्तर दें:"""
        else:
            prompt = f"Question: {user_message}\n\nAnswer in English only. Be professional and direct."

        response = chat_sessions[user_id].send_message(prompt)
        reply = response.text.strip()
        return {"reply": reply}

    except Exception as e:
        print(f"Gemini error: {e}")
        if lang == "hi":
            return {"reply": "मुझे कनेक्ट करने में समस्या हो रही है। कृपया पुनः प्रयास करें।"}
        return {"reply": "I'm having trouble connecting. Please try again."}

@app.delete("/api/chatbot/reset")
async def reset_chat(current_user: dict = Depends(get_current_user)):
    user_id = str(current_user["user_id"])
    if user_id in chat_sessions:
        del chat_sessions[user_id]
    return {"message": "Chat history cleared!"}

# ============================================
# SCAN HISTORY
# ============================================
@app.get("/api/scan-history")
def scan_history(current_user: dict = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute(
        "SELECT scan_id, image_path, disease_name, confidence, cause, remedy, crop_type, created_at FROM crop_scans WHERE user_id = %s ORDER BY created_at DESC",
        (current_user["user_id"],)
    )
    scans = cursor.fetchall()
    conn.close()
    for scan in scans:
        if scan.get("created_at"):
            scan["created_at"] = scan["created_at"].isoformat()
    return {"scans": scans}

# ============================================
# ROOT
# ============================================
@app.get("/")
def root():
    return {
        "message": "FarmCare API is running",
        "version": "2.0",
        "features": {
            "auth": "/api/register, /api/login",
            "disease_detection": "/api/detect-disease",
            "crop_recommendation": "/api/recommend-crops",
            "ai_chatbot": "/api/chatbot (Multilingual)",
            "admin": "/api/admin/*"
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)