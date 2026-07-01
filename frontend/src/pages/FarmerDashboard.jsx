import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function FarmerDashboard() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('disease');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Disease Detection State
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [detecting, setDetecting] = useState(false);

  // Recommendation State
  const [soil, setSoil] = useState({
    nitrogen: 90, phosphorus: 42, potassium: 43,
    ph: 6.5, rainfall: 200, temperature: 28, humidity: 82
  });
  const [crops, setCrops] = useState(null);
  const [recommending, setRecommending] = useState(false);

  // Chatbot State
  const [chatMsg, setChatMsg] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);

  // History State
  const [scanHistory, setScanHistory] = useState([]);

  // Settings State
  const [passwordData, setPasswordData] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [showPassword, setShowPassword] = useState({ old: false, new: false, confirm: false });
  const [changingPassword, setChangingPassword] = useState(false);

  // Load scan history when history tab is active
  useEffect(() => {
    if (activeTab === 'history') loadHistory();
  }, [activeTab]);

  const loadHistory = async () => {
    try {
      const res = await API.get('/scan-history');
      setScanHistory(res.data.scans || []);
    } catch (err) {
      console.log('Failed to load history');
    }
  };

  // ============ FILE HANDLING ============
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      reader.readAsDataURL(file);
    }
  };

  // ============ DISEASE DETECTION ============
  const detectDisease = async () => {
    if (!selectedFile) {
      toast.error('Please select an image first');
      return;
    }
    setDetecting(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('language', i18n.language);
    try {
      const res = await API.post('/detect-disease', formData);
      setResult(res.data);
      toast.success('Disease detected successfully!');
    } catch (err) {
      toast.error('Detection failed. Please try again.');
    }
    setDetecting(false);
  };

  // ============ CROP RECOMMENDATION ============
  const getRecommendations = async () => {
    setRecommending(true);
    try {
      const res = await API.post('/recommend-crops', soil);
      setCrops(res.data.recommendations);
      toast.success('Recommendations ready!');
    } catch (err) {
      toast.error('Failed to get recommendations');
    }
    setRecommending(false);
  };

  const handleSoilChange = (e) => {
    setSoil({ ...soil, [e.target.name]: parseFloat(e.target.value) || 0 });
  };

  // ============ CHATBOT ============
  const sendChat = async () => {
    if (!chatMsg.trim()) return;
    
    const userMessage = chatMsg;
    setChatHistory([...chatHistory, { sender: 'user', message: userMessage }]);
    setChatMsg('');
    setChatLoading(true);
    
    try {
      const res = await API.post('/chatbot', { 
        message: userMessage, 
        language: i18n.language 
      });
      setChatHistory(prev => [...prev, { sender: 'bot', message: res.data.reply }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { sender: 'bot', message: 'Sorry, I am having trouble connecting. Please try again.' }]);
    }
    setChatLoading(false);
  };

  // ============ CHANGE PASSWORD ============
  const validatePassword = (password) => {
    const errors = [];
    if (password.length < 8) errors.push('At least 8 characters');
    if (!/[A-Z]/.test(password)) errors.push('One uppercase letter');
    if (!/[a-z]/.test(password)) errors.push('One lowercase letter');
    if (!/[0-9]/.test(password)) errors.push('One number');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push('One special character');
    return errors;
  };

  const changePassword = async () => {
    if (!passwordData.old_password || !passwordData.new_password || !passwordData.confirm_password) {
      toast.error('Please fill all fields');
      return;
    }
    
    const errors = validatePassword(passwordData.new_password);
    if (errors.length > 0) {
      toast.error(`Password requirements:\n${errors.join('\n')}`);
      return;
    }
    
    if (passwordData.new_password !== passwordData.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }
    
    setChangingPassword(true);
    try {
      await API.put('/change-password', {
        old_password: passwordData.old_password,
        new_password: passwordData.new_password
      });
      toast.success('Password changed successfully!');
      setPasswordData({ old_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to change password');
    }
    setChangingPassword(false);
  };

  // ============ TABS ============
  const tabs = [
    { key: 'disease', icon: '🔍', label: t('dashboard.diseaseDetection') },
    { key: 'recommend', icon: '🌍', label: t('dashboard.cropRecommendation') },
    { key: 'chatbot', icon: '💬', label: t('dashboard.aiAssistant') },
    { key: 'history', icon: '📋', label: t('dashboard.scanHistory') },
    { key: 'settings', icon: '⚙️', label: t('dashboard.settings') },
  ];

  const quickQuestions = t('dashboard.quickQuestions', { returnObjects: true }) || [];

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ============ SIDEBAR ============ */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-white shadow-xl transition-all duration-300 p-4 flex flex-col`}>
        <div className="text-center mb-8 cursor-pointer" onClick={() => setSidebarOpen(!sidebarOpen)}>
          <h1 className={`font-bold text-primary ${sidebarOpen ? 'text-2xl' : 'text-lg'}`}>🌾</h1>
          {sidebarOpen && <p className="text-sm text-gray-500 mt-1">{t('app.name')}</p>}
        </div>

        <nav className="flex-1 space-y-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                activeTab === tab.key ? 'bg-primary text-white shadow-lg' : 'hover:bg-gray-100 text-gray-600'
              }`}
            >
              <span className="text-xl">{tab.icon}</span>
              {sidebarOpen && <span className="font-medium text-sm">{tab.label}</span>}
            </button>
          ))}
        </nav>

        <div className="border-t pt-4">
          <div className="flex items-center gap-3 p-2 mb-2">
            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-lg">👨‍🌾</div>
            {sidebarOpen && (
              <div>
                <p className="text-sm font-semibold">{user?.full_name}</p>
                <p className="text-xs text-gray-500">{t('auth.farmer')}</p>
              </div>
            )}
          </div>
          <LanguageSwitcher />
          <button onClick={logout} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-red-50 text-red-600 transition-all mt-2">
            <span>🚪</span>
            {sidebarOpen && <span className="text-sm">{t('dashboard.logout')}</span>}
          </button>
        </div>
      </div>

      {/* ============ MAIN CONTENT ============ */}
      <div className="flex-1 p-6 overflow-auto">
        {/* ============ DISEASE DETECTION TAB ============ */}
        {activeTab === 'disease' && (
          <div className="animate-fadeIn">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">🔍 {t('dashboard.diseaseDetection')}</h2>
            <p className="text-gray-500 mb-6">{t('dashboard.uploadLeaf')}</p>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Upload Section */}
              <div className="card">
                <div
                  className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-primary transition-all cursor-pointer"
                  onClick={() => document.getElementById('fileInput').click()}
                >
                  {preview ? (
                    <img src={preview} alt="Preview" className="max-h-48 mx-auto rounded-lg" />
                  ) : (
                    <div>
                      <p className="text-5xl mb-4">📸</p>
                      <p className="text-gray-500">{t('dashboard.uploadImage')}</p>
                      <p className="text-xs text-gray-400 mt-2">{t('dashboard.imageHint')}</p>
                    </div>
                  )}
                  <input id="fileInput" type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </div>
                <button
                  onClick={detectDisease}
                  disabled={detecting || !selectedFile}
                  className="btn btn-primary w-full mt-4 py-3"
                >
                  {detecting ? t('dashboard.analyzing') : t('dashboard.detectBtn')}
                </button>
              </div>

              {/* Results Section */}
              <div className="card">
                <h3 className="text-lg font-bold text-gray-700 mb-4">{t('dashboard.results')}</h3>
                {result ? (
                  <div className="space-y-3 animate-slideIn">
                    <div className="flex justify-between items-center">
                      <span className="text-xl font-bold text-primary">{result.disease}</span>
                      <span className="badge badge-success">{result.confidence}%</span>
                    </div>
                    <div className="bg-red-50 p-3 rounded-lg">
                      <p className="font-semibold text-red-800">🦠 {t('dashboard.cause')}</p>
                      <p className="text-sm text-red-700">{result.cause}</p>
                    </div>
                    <div className="bg-green-50 p-3 rounded-lg">
                      <p className="font-semibold text-green-800">💊 {t('dashboard.remedy')}</p>
                      <p className="text-sm text-green-700 whitespace-pre-line">{result.remedy}</p>
                    </div>
                    {result.symptoms?.length > 0 && (
                      <div className="bg-yellow-50 p-3 rounded-lg">
                        <p className="font-semibold text-yellow-800">⚠️ {t('dashboard.symptoms')}</p>
                        <ul className="list-disc list-inside text-sm text-yellow-700">
                          {result.symptoms.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-400">
                    <p className="text-5xl mb-4">🔬</p>
                    <p>{t('dashboard.noImage')}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============ CROP RECOMMENDATION TAB ============ */}
        {activeTab === 'recommend' && (
          <div className="animate-fadeIn">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">🌍 {t('dashboard.cropRecommendation')}</h2>
            <p className="text-gray-500 mb-6">{t('dashboard.enterSoilData')}</p>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Soil Parameters */}
              <div className="card">
                <h3 className="text-lg font-bold mb-4">{t('dashboard.soilParams')}</h3>
                <div className="grid grid-cols-2 gap-3">
                  {Object.keys(soil).map((key) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-gray-600 capitalize mb-1">{key}</label>
                      <input
                        type="number"
                        name={key}
                        value={soil[key]}
                        onChange={handleSoilChange}
                        className="input text-sm"
                        step="0.1"
                      />
                    </div>
                  ))}
                </div>
                <button
                  onClick={getRecommendations}
                  disabled={recommending}
                  className="btn btn-primary w-full mt-4 py-3"
                >
                  {recommending ? t('dashboard.analyzingSoil') : t('dashboard.getRecommendations')}
                </button>
              </div>

              {/* Results */}
              <div className="card">
                <h3 className="text-lg font-bold mb-4">{t('dashboard.topCrops')}</h3>
                {crops ? (
                  <div className="space-y-3">
                    {crops.map((crop, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-xl animate-slideIn"
                        style={{ animationDelay: `${i * 0.1}s` }}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl font-bold text-primary">#{i + 1}</span>
                          <span className="font-semibold">{crop.crop}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-24 bg-gray-200 rounded-full h-2">
                            <div className="bg-primary h-2 rounded-full" style={{ width: `${crop.score}%` }}></div>
                          </div>
                          <span className="font-bold text-primary text-sm">{crop.score}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-400">
                    <p className="text-5xl mb-4">🌱</p>
                    <p>{t('dashboard.noCrops')}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============ CHATBOT TAB ============ */}
        {activeTab === 'chatbot' && (
          <div className="animate-fadeIn">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">💬 {t('dashboard.aiAssistant')}</h2>
            <p className="text-gray-500 mb-6">{t('dashboard.getFarmingAdvice')}</p>

            <div className="card">
              <div className="h-[500px] overflow-y-auto mb-4 p-4 bg-gray-50 rounded-xl">
                {chatHistory.length === 0 ? (
                  <div className="text-center mt-32">
                    <p className="text-6xl mb-4">🤖</p>
                    <p className="text-xl font-semibold text-gray-700">{t('dashboard.chatPlaceholder')}</p>
                    <p className="text-gray-500 mt-2">{t('dashboard.chatSubtitle')}</p>
                    <div className="flex flex-wrap gap-2 justify-center mt-4">
                      {quickQuestions.map((q) => (
                        <button
                          key={q}
                          onClick={() => { setChatMsg(q); setTimeout(() => sendChat(), 100); }}
                          className="text-xs bg-white px-3 py-2 rounded-full border hover:border-primary hover:text-primary transition-all"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  chatHistory.map((chat, i) => (
                    <div key={i} className={`mb-4 flex ${chat.sender === 'user' ? 'justify-end' : 'justify-start'} animate-slideIn`}>
                      <div className={chat.sender === 'user' ? 'chat-bubble-user' : 'chat-bubble-bot'}>
                        <p className="text-sm whitespace-pre-wrap">{chat.message}</p>
                      </div>
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="flex justify-start mb-4">
                    <div className="chat-bubble-bot">
                      <div className="flex gap-1">
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatMsg}
                  onChange={(e) => setChatMsg(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && sendChat()}
                  placeholder={t('dashboard.askAI')}
                  className="input flex-1"
                />
                <button onClick={sendChat} className="btn btn-primary px-8">{t('dashboard.send')}</button>
              </div>
            </div>
          </div>
        )}

        {/* ============ SCAN HISTORY TAB ============ */}
        {activeTab === 'history' && (
          <div className="animate-fadeIn">
            <h2 className="text-3xl font-bold text-gray-800 mb-2">📋 {t('dashboard.scanHistory')}</h2>
            <p className="text-gray-500 mb-6">{t('dashboard.pastRecords')}</p>

            {scanHistory.length === 0 ? (
              <div className="card text-center py-16">
                <p className="text-6xl mb-4">📭</p>
                <p className="text-xl text-gray-500">{t('dashboard.noScans')}</p>
                <p className="text-gray-400 mt-2">{t('dashboard.startScanning')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {scanHistory.map((scan, i) => (
                  <div key={i} className="card animate-slideIn" style={{ animationDelay: `${i * 0.05}s` }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-lg text-gray-800">{scan.disease_name}</p>
                        <p className="text-sm text-gray-500">
                          {scan.crop_type} • {new Date(scan.created_at).toLocaleDateString()}
                        </p>
                        <p className="text-sm text-gray-600 mt-2">{scan.remedy?.substring(0, 150)}...</p>
                      </div>
                      <span className="badge badge-success">{scan.confidence}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============ SETTINGS TAB ============ */}
        {activeTab === 'settings' && (
          <div className="animate-fadeIn">
            <h2 className="text-3xl font-bold text-gray-800 mb-6">⚙️ {t('dashboard.settings')}</h2>

            {/* Change Password */}
            <div className="card max-w-lg mb-6">
              <h3 className="text-xl font-bold mb-4">{t('dashboard.changePassword')}</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('dashboard.currentPassword')}</label>
                  <div className="relative">
                    <input
                      type={showPassword.old ? "text" : "password"}
                      value={passwordData.old_password}
                      onChange={(e) => setPasswordData({ ...passwordData, old_password: e.target.value })}
                      className="input pr-10"
                    />
                    <button type="button" onClick={() => setShowPassword({ ...showPassword, old: !showPassword.old })}
                      className="absolute right-3 top-3 text-gray-400">
                      {showPassword.old ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('dashboard.newPassword')}</label>
                  <div className="relative">
                    <input
                      type={showPassword.new ? "text" : "password"}
                      value={passwordData.new_password}
                      onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })}
                      className="input pr-10"
                    />
                    <button type="button" onClick={() => setShowPassword({ ...showPassword, new: !showPassword.new })}
                      className="absolute right-3 top-3 text-gray-400">
                      {showPassword.new ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {passwordData.new_password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {[
                        { check: passwordData.new_password.length >= 8, text: t('auth.minChars') },
                        { check: /[A-Z]/.test(passwordData.new_password), text: t('auth.uppercase') },
                        { check: /[a-z]/.test(passwordData.new_password), text: t('auth.lowercase') },
                        { check: /[0-9]/.test(passwordData.new_password), text: t('auth.number') },
                        { check: /[!@#$%^&*(),.?":{}|<>]/.test(passwordData.new_password), text: t('auth.special') },
                      ].map((req, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className={req.check ? 'text-green-500' : 'text-gray-300'}>
                            {req.check ? '✅' : '⬜'}
                          </span>
                          <span className={`text-xs ${req.check ? 'text-green-600' : 'text-gray-400'}`}>{req.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('dashboard.confirmPassword')}</label>
                  <div className="relative">
                    <input
                      type={showPassword.confirm ? "text" : "password"}
                      value={passwordData.confirm_password}
                      onChange={(e) => setPasswordData({ ...passwordData, confirm_password: e.target.value })}
                      className="input pr-10"
                    />
                    <button type="button" onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })}
                      className="absolute right-3 top-3 text-gray-400">
                      {showPassword.confirm ? '🙈' : '👁️'}
                    </button>
                  </div>
                  {passwordData.confirm_password && passwordData.new_password !== passwordData.confirm_password && (
                    <p className="text-red-500 text-xs mt-1">Passwords do not match</p>
                  )}
                </div>
                <button onClick={changePassword} disabled={changingPassword} className="btn btn-primary w-full py-3">
                  {changingPassword ? t('auth.updating') : t('dashboard.updatePassword')}
                </button>
              </div>
            </div>

            {/* Profile Info */}
            <div className="card max-w-lg">
              <h3 className="text-xl font-bold mb-4">{t('dashboard.profileInfo')}</h3>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">{t('dashboard.name')}</span>
                  <span className="font-semibold">{user?.full_name}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">{t('auth.email')}</span>
                  <span className="font-semibold">{user?.email}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">{t('auth.phone')}</span>
                  <span className="font-semibold">{user?.phone}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">{t('auth.city')}</span>
                  <span className="font-semibold">{user?.city || '-'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-gray-600">{t('dashboard.role')}</span>
                  <span className="badge badge-success capitalize">{user?.role}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}