import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
import pickle
import os

MODEL_PATH = "model.pkl"

def generate_synthetic_data(n_samples=500):
    np.random.seed(42)
    
    # Generate random features
    cgpa = np.random.uniform(5.0, 9.5, n_samples)
    study_hours = np.random.uniform(1.0, 10.0, n_samples)
    attendance = np.random.uniform(50.0, 100.0, n_samples)
    backlogs = np.random.randint(0, 5, n_samples)
    consistency = np.random.choice([1, 2, 3], n_samples) # 1: Low, 2: Medium, 3: High
    internal_marks = np.random.uniform(10.0, 30.0, n_samples) # Out of 30
    
    # Calculate future CGPA with a somewhat realistic formula
    future_cgpa = (
        cgpa * 0.5 + 
        (study_hours / 10) * 1.5 + 
        (attendance / 100) * 1.0 - 
        (backlogs * 0.3) + 
        (consistency * 0.2) + 
        (internal_marks / 30) * 1.0
    )
    
    # Add some noise
    noise = np.random.normal(0, 0.2, n_samples)
    future_cgpa += noise
    
    # Clip between 0 and 10
    future_cgpa = np.clip(future_cgpa, 0.0, 10.0)
    
    data = pd.DataFrame({
        'cgpa': cgpa,
        'study_hours': study_hours,
        'attendance': attendance,
        'backlogs': backlogs,
        'consistency': consistency,
        'internal_marks': internal_marks,
        'future_cgpa': future_cgpa
    })
    
    return data

def train_and_save_model():
    data = generate_synthetic_data()
    X = data[['cgpa', 'study_hours', 'attendance', 'backlogs', 'consistency', 'internal_marks']]
    y = data['future_cgpa']
    
    model = LinearRegression()
    model.fit(X, y)
    
    with open(MODEL_PATH, 'wb') as f:
        pickle.dump(model, f)
        
    return model

def load_model():
    if not os.path.exists(MODEL_PATH):
        return train_and_save_model()
    with open(MODEL_PATH, 'rb') as f:
        return pickle.load(f)

def predict_cgpa(features):
    # features: dict with the 6 keys
    model = load_model()
    df = pd.DataFrame([features])
    prediction = model.predict(df)[0]
    return round(prediction, 2)
