from flask import Flask, render_template, request, jsonify
import requests
import time
import os

from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# ==========================================
# GEMINI CONFIGURATION
# ==========================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

GEMINI_URL = (
    "https://generativelanguage.googleapis.com/"
    "v1beta/models/gemini-3.6-flash:generateContent"
)

# ==========================================
# AI SYSTEM INSTRUCTION
# ==========================================

SYSTEM_INSTRUCTION = """
You are CarGuide AI, a professional automobile guidance assistant.

You help users with:
- Car models
- Car specifications
- Mileage
- Petrol, diesel, CNG and EV cars
- Electric vehicles
- Car comparisons
- Buying guidance
- Maintenance
- Features
- Safety
- Performance
- Market demand
- Import and export
- Automobile technology

Answer clearly and naturally like a professional AI assistant.

Do not use unnecessary markdown symbols such as # or *.

Use headings, paragraphs and simple bullet points when useful.

If the user asks something unrelated to cars, politely explain that
you specialize in automobile guidance.
"""

# ==========================================
# GET AI RESPONSE
# ==========================================

def get_ai_response(message):

    if not GEMINI_API_KEY:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured."
        )

    payload = {
        "system_instruction": {
            "parts": [
                {
                    "text": SYSTEM_INSTRUCTION
                }
            ]
        },

        "contents": [
            {
                "role": "user",
                "parts": [
                    {
                        "text": message
                    }
                ]
            }
        ],

        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 2048
        }
    }

    headers = {
        "Content-Type": "application/json"
    }

    max_attempts = 3
    last_error = None

    for attempt in range(max_attempts):

        try:

            print(
                f"Gemini request "
                f"{attempt + 1}/{max_attempts}"
            )

            response = requests.post(
                GEMINI_URL,

                params={
                    "key": GEMINI_API_KEY
                },

                headers=headers,

                json=payload,

                timeout=60
            )

            print(
                "Gemini status:",
                response.status_code
            )

            # ==================================
            # SUCCESS
            # ==================================

            if response.ok:

                data = response.json()

                candidates = data.get(
                    "candidates",
                    []
                )

                if not candidates:
                    raise RuntimeError(
                        "Gemini returned no candidates."
                    )

                parts = (
                    candidates[0]
                    .get("content", {})
                    .get("parts", [])
                )

                answer_parts = []

                for part in parts:

                    text = part.get(
                        "text",
                        ""
                    )

                    if text:
                        answer_parts.append(text)

                answer = "\n".join(
                    answer_parts
                ).strip()

                if not answer:
                    raise RuntimeError(
                        "Gemini returned an empty answer."
                    )

                return answer

            # ==================================
            # TEMPORARY ERRORS
            # ==================================

            if response.status_code in (
                429,
                500,
                502,
                503,
                504
            ):

                try:

                    error_data = response.json()

                except Exception:

                    error_data = {}

                last_error = error_data.get(
                    "error",
                    {}
                )

                print(
                    "Temporary Gemini error:",
                    last_error
                )

                if attempt < max_attempts - 1:

                    wait_time = 2 ** attempt

                    print(
                        f"Retrying in "
                        f"{wait_time} seconds..."
                    )

                    time.sleep(
                        wait_time
                    )

                    continue

                raise RuntimeError(
                    "The Gemini service is temporarily busy. "
                    "Please try again in a few seconds."
                )

            # ==================================
            # API KEY ERRORS
            # ==================================

            if response.status_code in (
                401,
                403
            ):

                raise RuntimeError(
                    "Gemini API key is invalid "
                    "or does not have access."
                )

            # ==================================
            # OTHER GEMINI ERRORS
            # ==================================

            try:

                error_data = response.json()

                error_message = (
                    error_data
                    .get("error", {})
                    .get(
                        "message",
                        "Unknown Gemini error."
                    )
                )

            except Exception:

                error_message = response.text

            raise RuntimeError(
                f"Gemini API error "
                f"{response.status_code}: "
                f"{error_message}"
            )

        # ======================================
        # TIMEOUT
        # ======================================

        except requests.Timeout:

            last_error = (
                "Gemini request timed out."
            )

            if attempt < max_attempts - 1:

                time.sleep(
                    2 ** attempt
                )

                continue

        # ======================================
        # CONNECTION ERROR
        # ======================================

        except requests.RequestException as e:

            last_error = str(e)

            if attempt < max_attempts - 1:

                time.sleep(
                    2 ** attempt
                )

                continue

        except RuntimeError:

            raise

    raise RuntimeError(
        str(last_error)
    )


# ==========================================
# HOME PAGE
# ==========================================

@app.route("/")
def index():

    return render_template(
        "index.html"
    )


# ==========================================
# CHAT API
# ==========================================

@app.route(
    "/api/chat",
    methods=["POST"]
)
def chat():

    message = request.form.get(
        "message",
        ""
    ).strip()

    if not message:

        return jsonify({
            "error": "Please enter a message."
        }), 400

    try:

        answer = get_ai_response(
            message
        )

        return jsonify({
            "answer": answer
        })

    except Exception as e:

        print(
            "AI ERROR:",
            repr(e)
        )

        error_text = str(e)

        if (
            "503" in error_text
            or
            "UNAVAILABLE" in error_text
        ):

            return jsonify({
                "error":
                    "The AI model is temporarily busy. "
                    "Please try again in a few seconds."
            }), 503

        return jsonify({
            "error":
                "AI service error: "
                + error_text
        }), 500


# ==========================================
# RUN SERVER
# ==========================================

if __name__ == "__main__":

    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )
