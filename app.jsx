const { useState, useEffect, useRef } = React;

function App() {
    const [appState, setAppState] = useState('welcome'); // 'welcome' | 'chat'
    const [messages, setMessages] = useState([]);
    const [inputValue, setInputValue] = useState("");
    const [isTyping, setIsTyping] = useState(false);
    const [step, setStep] = useState(0);
    const [userAnswers, setUserAnswers] = useState({});
    const [currentQuestionId, setCurrentQuestionId] = useState("");
    const [predictionData, setPredictionData] = useState(null);
    const messagesEndRef = useRef(null);
    const answersRef = useRef({});

    // Auto-scroll when messages update
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);

    useEffect(() => {
        if (predictionData) {
            renderChart(predictionData);
        }
    }, [predictionData]);

    const fetchNextQuestion = async (currentStep) => {
        setIsTyping(true);
        try {
            const res = await fetch("http://127.0.0.1:5000/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ step: currentStep })
            });
            const data = await res.json();
            
            setTimeout(() => {
                setIsTyping(false);
                if (!data.is_complete) {
                    setMessages(prev => [...prev, { text: data.question, sender: "bot", id: Date.now() }]);
                    setStep(data.step);
                    setCurrentQuestionId(data.id);
                } else {
                    setMessages(prev => [...prev, { text: data.message, sender: "bot", id: Date.now() }]);
                    fetchPrediction();
                }
            }, 600); // Artificial delay for realism
        } catch (error) {
            console.error(error);
            setIsTyping(false);
            setMessages(prev => [...prev, { text: "Error connecting to server. Please ensure backend is running.", sender: "bot", id: Date.now() }]);
        }
    };

    const handleSend = () => {
        if (!inputValue.trim()) return;
        
        const val = inputValue.trim();
        setMessages(prev => [...prev, { text: val, sender: "user", id: Date.now() }]);
        setInputValue("");
        
        if (predictionData && !predictionData.error) {
            // Continuous chat mode
            fetchAsk(val);
        } else {
            // Questionnaire mode
            const newAnswers = { ...userAnswers, [currentQuestionId]: val };
            setUserAnswers(newAnswers);
            answersRef.current = newAnswers;
            
            fetchNextQuestion(step + 1);
        }
    };

    const fetchAsk = async (questionText) => {
        setIsTyping(true);
        try {
            const context = {
                cgpa: answersRef.current.cgpa,
                study_hours: answersRef.current.study_hours,
                attendance: answersRef.current.attendance,
                future_cgpa: predictionData.future_cgpa
            };
            
            const res = await fetch("http://127.0.0.1:5000/ask", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question: questionText, context: context })
            });
            const data = await res.json();
            
            setMessages(prev => [...prev, { text: data.answer || data.error, sender: "bot", id: Date.now() }]);
            setIsTyping(false);
        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, { text: "Failed to connect to AI API.", sender: "bot", id: Date.now() }]);
            setIsTyping(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') handleSend();
    };

    const fetchPrediction = async () => {
        setIsTyping(true);
        try {
            const res = await fetch("http://127.0.0.1:5000/predict", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(answersRef.current)
            });
            const data = await res.json();
            setTimeout(() => {
                if (data.error) {
                    setMessages(prev => [...prev, { text: "Error generating forecast: " + data.error, sender: "bot", id: Date.now() }]);
                } else {
                    setPredictionData(data);
                }
                setIsTyping(false);
            }, 1000);
        } catch (error) {
            console.error(error);
            setIsTyping(false);
        }
    };

    const renderChart = (data) => {
        const ctx = document.getElementById('cgpaChart');
        if (!ctx) return;
        
        // Destroy existing chart if any
        if (window.myChart) window.myChart.destroy();
        
        const currentCgpa = parseFloat(userAnswers.cgpa || 0);
        const predictedCgpa = data.future_cgpa;
        
        window.myChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Current CGPA', 'Predicted CGPA'],
                datasets: [{
                    label: 'CGPA Comparison',
                    data: [currentCgpa, predictedCgpa],
                    backgroundColor: [
                        'rgba(139, 92, 246, 0.7)',
                        predictedCgpa >= currentCgpa ? 'rgba(16, 185, 129, 0.7)' : 'rgba(239, 68, 68, 0.7)'
                    ],
                    borderColor: [
                        'rgb(139, 92, 246)',
                        predictedCgpa >= currentCgpa ? 'rgb(16, 185, 129)' : 'rgb(239, 68, 68)'
                    ],
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, max: 10, ticks: { color: 'rgba(255,255,255,0.7)' } },
                    x: { ticks: { color: 'rgba(255,255,255,0.7)' } }
                },
                plugins: {
                    legend: { display: false }
                },
                animation: { duration: 2000, easing: 'easeOutQuart' }
            }
        });
    };

    const downloadPDF = () => {
        const dashboard = document.getElementById('dashboard-content');
        html2canvas(dashboard, {
            backgroundColor: '#0f172a',
            scale: 2
        }).then(canvas => {
            const imgData = canvas.toDataURL('image/png');
            const pdf = new window.jspdf.jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save('Mentorix-Study-Plan.pdf');
        });
    };

    // UI Helpers
    const getRiskColor = (colorStr) => {
        if (colorStr === 'red') return 'from-red-500 to-rose-600 shadow-red-500/50';
        if (colorStr === 'yellow') return 'from-yellow-400 to-amber-500 shadow-yellow-500/50';
        return 'from-emerald-400 to-green-500 shadow-emerald-500/50';
    };

    const startChat = () => {
        // Play synthesized welcome sound
        const msg = new SpeechSynthesisUtterance("Welcome to Mentorix. Let's analyze your academic profile.");
        msg.rate = 1.0;
        msg.pitch = 1.1;
        window.speechSynthesis.speak(msg);
        
        setAppState('chat');
        fetchNextQuestion(0);
    };

    if (appState === 'welcome') {
        return (
            <div className="flex h-full w-full items-center justify-center p-4 animate-fade-in">
                <div className="glass-panel p-10 rounded-3xl shadow-[0_0_40px_rgba(14,165,233,0.15)] flex flex-col items-center max-w-md w-full text-center animate-slide-up border border-slate-700/50">
                    {/* The logo image. If logo1.png is not found, it falls back gracefully */}
                    <img src="logo1.png" alt="Mentorix Logo" className="w-64 h-auto mb-6 drop-shadow-[0_0_15px_rgba(14,165,233,0.4)] hover:scale-105 transition-transform duration-500" onError={(e) => { e.target.style.display = 'none'; }} />
                    <h1 className="text-4xl font-extrabold mb-2 bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">Mentorix</h1>
                    <p className="text-cyan-400 mb-8 font-medium tracking-wide">Predict. Improve. Succeed.</p>
                    
                    <button 
                        onClick={startChat}
                        className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-700 text-white font-bold text-lg hover:from-cyan-500 hover:to-blue-600 transform hover:-translate-y-1 transition-all shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-3 border border-cyan-400/30"
                    >
                        <span>Start Session</span>
                        <svg className="w-5 h-5 animate-bounce-slight" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
                    </button>
                    <p className="mt-6 text-xs text-slate-500 flex items-center justify-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path></svg>
                        Turn on sound for the best experience
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full w-full p-4 md:p-6 gap-6 animate-fade-in">
            {/* Chat Section */}
            <div className={`flex flex-col h-full transition-all duration-700 ease-in-out ${predictionData ? 'w-full md:w-1/3' : 'w-full md:w-1/2 mx-auto'} glass-panel rounded-2xl overflow-hidden shadow-2xl`}>
                <div className="bg-slate-800/80 p-4 border-b border-slate-700/50 flex items-center justify-between z-10">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30 animate-bounce-slight">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                        </div>
                        <div>
                            <h1 className="font-bold text-lg glow-text text-white">Mentorix-A</h1>
                            <p className="text-xs text-cyan-300">AI Academic Advisor</p>
                        </div>
                    </div>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.map((msg) => (
                        <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-slide-up`}>
                            <div className={`max-w-[80%] p-3 px-5 text-sm ${msg.sender === 'user' ? 'chat-bubble-user text-white' : 'chat-bubble-bot text-white'}`}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                    {isTyping && (
                        <div className="flex justify-start animate-slide-up">
                            <div className="chat-bubble-bot max-w-[80%] p-3 px-4 flex items-center">
                                <div className="typing-indicator">
                                    <span></span><span></span><span></span>
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>
                
                <div className="p-4 bg-slate-800/50 border-t border-slate-700/50">
                    <div className="relative flex items-center">
                        <input 
                            type="text" 
                            className="w-full bg-slate-900/80 border border-slate-600 text-white rounded-full pl-5 pr-12 py-3 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition-all"
                            placeholder="Type your answer here..."
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyPress={handleKeyPress}
                            disabled={isTyping}
                        />
                        <button 
                            className="absolute right-2 p-2 bg-cyan-500 hover:bg-cyan-400 text-white rounded-full transition-colors disabled:opacity-50"
                            onClick={handleSend}
                            disabled={!inputValue.trim() || isTyping}
                        >
                            <svg className="w-5 h-5 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>
                        </button>
                    </div>
                </div>
            </div>

            {/* Dashboard Section (Hidden until prediction is ready) */}
            {predictionData && (
                <div className="hidden md:flex flex-col w-2/3 h-full glass-panel rounded-2xl overflow-y-auto shadow-2xl animate-fade-in p-6" id="dashboard-content">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h2 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-500">Academic Forecast</h2>
                            <p className="text-slate-400 mt-1">Based on our personalized AI analysis</p>
                        </div>
                        <button onClick={downloadPDF} className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg transition-colors border border-slate-600">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                            Download Plan
                        </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                        {/* Prediction Card */}
                        <div className={`p-6 rounded-xl bg-gradient-to-br ${getRiskColor(predictionData.risk_analysis.color)} shadow-lg relative overflow-hidden`}>
                            <div className="absolute top-0 right-0 p-4 opacity-30">
                                <svg className="w-24 h-24" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"></path></svg>
                            </div>
                            <h3 className="text-white/80 font-medium text-lg uppercase tracking-wider mb-2">Predicted CGPA</h3>
                            <div className="text-5xl font-extrabold text-white mb-2">{predictionData.future_cgpa}</div>
                            <div className="inline-block bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full text-white text-sm font-semibold mt-2 border border-white/30">
                                Status: {predictionData.risk_analysis.risk}
                            </div>
                            <p className="text-white/90 mt-4 text-sm font-medium bg-black/10 p-3 rounded-lg border border-white/10">
                                "{predictionData.risk_analysis.message}"
                            </p>
                        </div>

                        {/* Chart Card */}
                        <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700/50 shadow-lg">
                            <h3 className="text-slate-300 font-medium mb-4">Performance Comparison</h3>
                            <div className="h-48 w-full relative">
                                <canvas id="cgpaChart"></canvas>
                            </div>
                        </div>
                    </div>

                    {/* Study Plan Section */}
                    <div className="mt-6">
                        <h3 className="text-2xl font-bold text-white mb-4 flex items-center gap-3">
                            <span className="p-2 bg-purple-500/20 text-purple-400 rounded-lg"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path></svg></span>
                            Your Personalized Action Plan
                        </h3>
                        <div className="grid grid-cols-1 gap-3">
                            {predictionData.risk_analysis.plan.map((item, idx) => (
                                <div key={idx} className="flex items-start gap-4 p-4 bg-slate-800/60 border border-slate-700/50 rounded-xl hover:bg-slate-700/60 transition-colors animate-slide-up" style={{animationDelay: `${idx * 0.1}s`}}>
                                    <div className="flex-shrink-0 w-8 h-8 bg-cyan-500/20 text-cyan-400 rounded-full flex items-center justify-center font-bold border border-cyan-500/30">
                                        {idx + 1}
                                    </div>
                                    <p className="text-slate-200 mt-1">{item}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

ReactDOM.render(<App />, document.getElementById('root'));
