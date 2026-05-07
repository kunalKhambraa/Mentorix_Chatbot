from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import ml_model
import study_plan
import os
from dotenv import load_dotenv

load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

app = Flask(__name__, static_folder='../frontend', static_url_path='/')
CORS(app)

@app.route('/')
def index():
    return app.send_static_file('index.html')


QUESTIONS = [
    {"id": "cgpa", "text": "Hello! I am Mentorix-A. Let's analyze your academic profile. What is your current CGPA?"},
    {"id": "backlogs", "text": "Do you have any backlogs or reappear exams? (Enter a number, e.g., 0, 1, 2)"},
    {"id": "study_hours", "text": "How many hours do you study daily on average?"},
    {"id": "attendance", "text": "What is your approximate attendance percentage?"},
    {"id": "consistency", "text": "How consistent are you with your studies? (Low / Medium / High)"},
    {"id": "schedule", "text": "Do you follow a strict study schedule? (Yes/No)"},
    {"id": "exams_in", "text": "In how many days are your upcoming exams?"}
]

@app.route('/train-model', methods=['POST'])
def train():
    try:
        model = ml_model.train_and_save_model()
        return jsonify({"message": "Model trained successfully on synthetic data."}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/chat', methods=['POST'])
def chat():
    data = request.json
    step = data.get('step', 0)
    
    if step < len(QUESTIONS):
        return jsonify({
            "question": QUESTIONS[step]["text"],
            "step": step,
            "id": QUESTIONS[step]["id"],
            "is_complete": False
        })
    else:
        return jsonify({
            "message": "Thank you! I have all the information needed. Generating your academic forecast...",
            "is_complete": True
        })

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.json
        
        import re
        def safe_float(val, default):
            try:
                nums = re.findall(r"[-+]?\d*\.\d+|\d+", str(val))
                if nums:
                    return float(nums[0])
                return default
            except:
                return default
                
        def safe_int(val, default):
            try:
                nums = re.findall(r"[-+]?\d+", str(val))
                if nums:
                    return int(nums[0])
                return default
            except:
                return default
                
        cgpa = safe_float(data.get('cgpa'), 7.0)
        study_hours = safe_float(data.get('study_hours'), 3.0)
        attendance = safe_float(data.get('attendance'), 75.0)
        backlogs = safe_int(data.get('backlogs'), 0)
        consistency_str = str(data.get('consistency', 'Medium')).lower()

        
        consistency_map = {'low': 1, 'medium': 2, 'high': 3}
        consistency = consistency_map.get(consistency_str, 2)
        
        internal_marks = float(data.get('internal_marks', (cgpa / 10.0) * 30))
        
        features = {
            'cgpa': cgpa,
            'study_hours': study_hours,
            'attendance': attendance,
            'backlogs': backlogs,
            'consistency': consistency,
            'internal_marks': internal_marks
        }
        
        future_cgpa = ml_model.predict_cgpa(features)
        
        plan = study_plan.generate_study_plan(cgpa, future_cgpa)
        
        return jsonify({
            "future_cgpa": future_cgpa,
            "risk_analysis": plan,
            "features_used": features
        }), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/ask', methods=['POST'])
def ask():
    try:
        data = request.json
        question = data.get('question')
        context = data.get('context', {})
        
        if not GEMINI_API_KEY or GEMINI_API_KEY == 'your_api_key_here':
            return jsonify({"answer": "I am currently running without a Gemini API key! To enable dynamic responses, please open the 'backend/.env' file, paste your real API key, and restart the server."}), 200
            
        from google import genai
        
        # 1. Update API version to v1
        client = genai.Client(api_key=GEMINI_API_KEY, http_options={'api_version': 'v1'})
        
        system_prompt = f"""
        You are Mentorix-A, an academic advisor AI chatbot. 
        The student you are talking to has a current CGPA of {context.get('cgpa')}, studies {context.get('study_hours')} hours a day, 
        and has an attendance of {context.get('attendance')}%. 
        Your prediction model shows their future CGPA will be {context.get('future_cgpa', 'unknown')}.
        Answer their questions directly, providing short, motivating, and highly actionable advice. Keep answers under 4 sentences.
        """
        
        # 2. Add safety check: list available models to dynamically fetch supported ones
        available_models = []
        try:
            for m in client.models.list():
                name = m.name.replace('models/', '') if m.name.startswith('models/') else m.name
                if 'flash' in name or 'pro' in name:
                    available_models.append(name)
        except Exception as e:
            print(f"Warning: Could not list models ({e})")
            
        # 3. Use a working model: prioritize gemini-2.0-flash, fallback to available
        preferred_models = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-pro']
        models_to_try = [m for m in preferred_models if m in available_models]
        
        if not models_to_try and available_models:
            models_to_try = [available_models[0]]
            
        if not models_to_try:
            models_to_try = ['gemini-2.0-flash'] # Hard fallback
            
        response = None
        last_error = None
        
        # Prepare the full prompt to avoid systemInstruction 400 errors in v1
        full_prompt = f"System Instructions: {system_prompt}\n\nStudent's Question: {question}"
        
        for model_name in models_to_try:
            try:
                # 4. Generate content ensuring compatibility
                response = client.models.generate_content(
                    model=model_name,
                    contents=full_prompt,
                    config=genai.types.GenerateContentConfig(
                        temperature=0.7
                    )
                )
                break
            except Exception as e:
                last_error = e
                print(f"Failed to generate content with {model_name}: {e}")
                
        if not response:
            raise last_error or Exception("All available models failed to respond.")
        
        return jsonify({"answer": response.text}), 200
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    # Initialize model if it doesn't exist
    import os
    if not os.path.exists('model.pkl'):
        ml_model.train_and_save_model()
    app.run(debug=True, port=5000)
