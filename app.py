import os
import re
import requests

from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv

import firebase_admin
from firebase_admin import credentials, firestore

from chatbot_config import SYSTEM_PROMPT


load_dotenv()


app = Flask(__name__)


# =========================================================
# FIREBASE INITIALIZATION
# =========================================================

firebase_initialized = False
db = None

try:
    firebase_config = {
        "type": "service_account",
        "project_id": os.getenv("FIREBASE_PROJECT_ID"),
        "private_key_id": os.getenv("FIREBASE_PRIVATE_KEY_ID"),
        "private_key": os.getenv("FIREBASE_PRIVATE_KEY", "").replace("\\n", "\n"),
        "client_email": os.getenv("FIREBASE_CLIENT_EMAIL"),
        "client_id": os.getenv("FIREBASE_CLIENT_ID"),
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token",
        "auth_provider_x509_cert_url":
            "https://www.googleapis.com/oauth2/v1/certs",
        "client_x509_cert_url": ""
    }

    cred = credentials.Certificate(firebase_config)

    firebase_admin.initialize_app(cred)

    db = firestore.client()

    firebase_initialized = True

except Exception as error:
    print("Firebase initialization warning:", error)


# =========================================================
# GEMINI CONFIGURATION
# =========================================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

GEMINI_MODEL = "gemini-3.6-flash"

GEMINI_URL = (
    f"https://generativelanguage.googleapis.com/v1beta/models/"
    f"{GEMINI_MODEL}:generateContent"
)


# =========================================================
# TEXT CLEANING
# =========================================================

def clean_ai_response(text):
    """
    Removes unwanted markdown formatting and
    produces cleaner chatbot text.
    """

    if not text:
        return "I could not generate an answer."

    text = text.replace("###", "")
    text = text.replace("##", "")
    text = text.replace("#", "")

    text = text.replace("**", "")
    text = text.replace("__", "")

    text = re.sub(r"`+", "", text)

    text = re.sub(r"\n\s*\n\s*\n+", "\n\n", text)

    return text.strip()


# =========================================================
# AI FUNCTION
# =========================================================

def generate_ai_answer(user_message, previous_messages=None):

    if not GEMINI_API_KEY:
        return (
            "The AI service is not configured yet. "
            "Please add your GEMINI_API_KEY to the .env file."
        )

    previous_messages = previous_messages or []

    conversation = ""

    for message in previous_messages[-8:]:
        role = message.get("role", "user")
        content = message.get("content", "")

        conversation += f"{role.upper()}: {content}\n"

    prompt = f"""
{SYSTEM_PROMPT}

Previous conversation:
{conversation}

Current user question:
{user_message}

Answer only the current question.

Give one complete, properly structured response.
Do not generate several independent answers.
"""

    payload = {
        "contents": [
            {
                "parts": [
                    {
                        "text": prompt
                    }
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 1200
        }
    }

    try:

        response = requests.post(
            GEMINI_URL,
            params={
                "key": GEMINI_API_KEY
            },
            json=payload,
            timeout=60
        )

        response.raise_for_status()

        data = response.json()

        answer = (
            data["candidates"][0]["content"]["parts"][0]["text"]
        )

        return clean_ai_response(answer)

    except requests.exceptions.RequestException as error:

        print("AI request error:", error)

        return (
            "I couldn't connect to the AI service right now. "
            "Please check your API configuration and try again."
        )

    except (KeyError, IndexError):

        return (
            "The AI service returned an unexpected response. "
            "Please try asking the question again."
        )


# =========================================================
# HOME PAGE
# =========================================================

@app.route("/")
def home():

    return render_template("index.html")


# =========================================================
# CHAT API
# =========================================================

@app.route("/api/chat", methods=["POST"])
def chat():

    data = request.get_json(silent=True) or {}

    user_message = data.get("message", "").strip()

    user_id = data.get("user_id", "anonymous")

    previous_messages = data.get("history", [])

    if not user_message:

        return jsonify({
            "success": False,
            "error": "Please enter a question."
        }), 400

    # -----------------------------------------------------
    # Generate ONE answer
    # -----------------------------------------------------

    answer = generate_ai_answer(
        user_message,
        previous_messages
    )

    # -----------------------------------------------------
    # Save conversation to Firestore
    # -----------------------------------------------------

    if firebase_initialized and db:

        try:

            db.collection("car_chat_history").add({
                "user_id": user_id,
                "question": user_message,
                "answer": answer,
                "created_at": firestore.SERVER_TIMESTAMP
            })

        except Exception as error:

            print("Firestore save error:", error)

    return jsonify({
        "success": True,
        "question": user_message,
        "answer": answer
    })


# =========================================================
# HEALTH CHECK
# =========================================================

@app.route("/health")
def health():

    return jsonify({
        "status": "running",
        "firebase": firebase_initialized,
        "ai": bool(GEMINI_API_KEY)
    })


# =========================================================
# RUN APPLICATION
# =========================================================

if __name__ == "__main__":

    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )