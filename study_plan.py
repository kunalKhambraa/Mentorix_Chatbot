def generate_study_plan(cgpa, future_cgpa):
    if future_cgpa < 6.0:
        risk = "High Risk"
        color = "red"
        message = "You are at high academic risk. Immediate improvement is needed."
        plan = [
            "Study 6-8 hours daily.",
            "Focus primarily on weak subjects and backlogs.",
            "Follow a strict daily schedule with 1-hour intervals.",
            "Seek help from professors or tutors for difficult topics.",
            "Solve past 5 years' question papers."
        ]
    elif future_cgpa < 7.5:
        risk = "Medium Risk"
        color = "yellow"
        message = "You are doing okay, but consistency is missing. You need to push harder."
        plan = [
            "Maintain a consistent study schedule of 4-5 hours daily.",
            "Create a weekly revision plan for all subjects.",
            "Take mock tests every weekend.",
            "Ensure 80%+ attendance in classes.",
            "Start participating in group study sessions."
        ]
    else:
        risk = "Safe"
        color = "green"
        message = "Great job! You are in the safe zone. If you follow this plan, you can reach an even higher CGPA."
        plan = [
            "Maintain current performance and consistency.",
            "Dedicate 2-3 hours for regular studies and assignments.",
            "Start preparing for competitive exams or placements.",
            "Work on mini-projects to enhance practical skills.",
            "Read advanced reference books for core subjects."
        ]
        
    return {
        "risk": risk,
        "color": color,
        "message": message,
        "plan": plan
    }
