import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', phone: '', city: '', state: ''
  });
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const validatePassword = (password) => {
    const errors = [];
    if (password.length < 8) errors.push('At least 8 characters');
    if (!/[A-Z]/.test(password)) errors.push('One uppercase letter');
    if (!/[a-z]/.test(password)) errors.push('One lowercase letter');
    if (!/[0-9]/.test(password)) errors.push('One number');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push('One special character');
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const passwordErrors = validatePassword(form.password);
    if (passwordErrors.length > 0) {
      toast.error(`Password must contain:\n${passwordErrors.join('\n')}`);
      return;
    }
    
    setLoading(true);
    try {
      await register(form);
      setShowModal(true);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Registration failed');
    }
    setLoading(false);
  };

  const passwordStrength = () => {
    const errors = validatePassword(form.password);
    if (form.password.length === 0) return { color: 'gray', text: '' };
    if (errors.length <= 1) return { color: 'green', text: 'Strong' };
    if (errors.length <= 3) return { color: 'orange', text: 'Medium' };
    return { color: 'red', text: 'Weak' };
  };

  const strength = passwordStrength();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-10 bg-gradient-to-br from-green-50 to-emerald-100">
      <div className="w-full max-w-lg animate-fadeIn">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">🌾</div>
          <h1 className="text-3xl font-bold text-gray-800">Join FarmCare</h1>
          <p className="text-gray-500 mt-1">Create your farmer account</p>
        </div>

        {/* Form Card */}
        <div className="glass rounded-2xl p-8 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input name="full_name" value={form.full_name} onChange={handleChange} 
                className="input" placeholder="Rajesh Kumar" required />
            </div>

            {/* Email & Phone */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input name="email" type="email" value={form.email} onChange={handleChange} 
                  className="input" placeholder="rajesh@email.com" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                <input name="phone" type="tel" value={form.phone} onChange={handleChange} 
                  className="input" placeholder="9876543210" required />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
              <div className="relative">
                <input 
                  name="password" 
                  type={showPassword ? "text" : "password"} 
                  value={form.password} 
                  onChange={handleChange} 
                  className="input pr-10" 
                  placeholder="Min 8 characters" 
                  required 
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
              
              {/* Password Strength */}
              {form.password.length > 0 && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    <div className={`h-1 flex-1 rounded ${strength.color === 'red' ? 'bg-red-500' : 'bg-gray-200'}`}></div>
                    <div className={`h-1 flex-1 rounded ${strength.color === 'orange' ? 'bg-orange-500' : strength.color === 'green' ? 'bg-green-500' : 'bg-gray-200'}`}></div>
                    <div className={`h-1 flex-1 rounded ${strength.color === 'green' ? 'bg-green-500' : 'bg-gray-200'}`}></div>
                  </div>
                  <p className={`text-xs font-medium ${
                    strength.color === 'green' ? 'text-green-600' : 
                    strength.color === 'orange' ? 'text-orange-600' : 
                    strength.color === 'red' ? 'text-red-600' : 'text-gray-400'
                  }`}>
                    {strength.text}
                  </p>
                </div>
              )}

              {/* Password Requirements */}
              <div className="mt-2 space-y-1">
                <p className="text-xs text-gray-500 font-medium">Password must contain:</p>
                {[
                  { check: form.password.length >= 8, text: 'At least 8 characters' },
                  { check: /[A-Z]/.test(form.password), text: 'One uppercase letter' },
                  { check: /[a-z]/.test(form.password), text: 'One lowercase letter' },
                  { check: /[0-9]/.test(form.password), text: 'One number' },
                  { check: /[!@#$%^&*(),.?":{}|<>]/.test(form.password), text: 'One special character' },
                ].map((req, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className={req.check ? 'text-green-500' : 'text-gray-300'}>
                      {req.check ? '✅' : '⬜'}
                    </span>
                    <span className={`text-xs ${req.check ? 'text-green-600' : 'text-gray-400'}`}>
                      {req.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* City & State */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                <input name="city" value={form.city} onChange={handleChange} 
                  className="input" placeholder="Lucknow" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
                <input name="state" value={form.state} onChange={handleChange} 
                  className="input" placeholder="Uttar Pradesh" />
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading} 
              className="btn btn-primary w-full py-3 text-base mt-2">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="spinner" style={{width:20, height:20}}></span>
                  Creating Account...
                </span>
              ) : '🌱 Create Account'}
            </button>
          </form>

          <p className="text-center mt-5 text-gray-600">
            Already registered?{' '}
            <Link to="/login" className="text-green-600 font-semibold hover:underline">Login</Link>
          </p>
        </div>
      </div>

      {/* Success Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center animate-fadeIn shadow-2xl">
            <div className="text-6xl mb-4">📩</div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Registration Submitted!</h2>
            <p className="text-gray-600 mb-2">Your request has been sent to admin for approval.</p>
            <p className="text-sm text-gray-500 mb-6">
              You will receive an email notification when your account is approved.
            </p>
            <button 
              onClick={() => navigate('/login')} 
              className="btn btn-primary w-full py-3"
            >
              Go to Login Page
            </button>
          </div>
        </div>
      )}
    </div>
  );
}