import os
from google import genai
from dotenv import load_dotenv

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

try:
    print("Testing v1 with system instruction")
    client = genai.Client(api_key=GEMINI_API_KEY, http_options={'api_version': 'v1'})
    res = client.models.generate_content(
        model='gemini-2.0-flash',
        contents='hello',
        config=genai.types.GenerateContentConfig(
            system_instruction='You are a bot',
        )
    )
    print("v1 Success!")
except Exception as e:
    print("v1 Error:", e)

try:
    print("\nTesting v1beta with system instruction")
    client = genai.Client(api_key=GEMINI_API_KEY, http_options={'api_version': 'v1beta'})
    res = client.models.generate_content(
        model='gemini-2.0-flash',
        contents='hello',
        config=genai.types.GenerateContentConfig(
            system_instruction='You are a bot',
        )
    )
    print("v1beta Success!")
except Exception as e:
    print("v1beta Error:", e)
