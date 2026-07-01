import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import API from '../services/api';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [pendingUsers, setPendingUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [stats, setStats] = useState({ total_users: 0, pending_approvals: 0, total_scans: 0 });
  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(false);
  
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [removeUserId, setRemoveUserId] = useState(null);
  const [removeUserName, setRemoveUserName] = useState('');
  const [masterPassword, setMasterPassword] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, aRes, sRes] = await Promise.all([
        API.get('/admin/pending-users'),
        API.get('/admin/all-users'),
        API.get('/admin/stats'),
      ]);
      setPendingUsers(pRes.data.users || []);
      setAllUsers(aRes.data.users || []);
      setStats(sRes.data || {});
    } catch (err) { toast.error('Failed to load data'); }
    setLoading(false);
  };

  const approveUser = async (userId) => {
    try {
      await API.put(`/admin/approve/${userId}`);
      toast.success('✅ User approved!');
      loadData();
    } catch (err) { toast.error('Approval failed'); }
  };

  const rejectUser = async (userId) => {
    if (!window.confirm('Reject and DELETE this farmer permanently?')) return;
    try {
      await API.put(`/admin/reject/${userId}`);
      toast.success('User rejected and deleted!');
      loadData();
    } catch (err) { toast.error('Failed'); }
  };

  const promoteUser = async (userId) => {
    if (!window.confirm('Promote this farmer to ADMIN role?')) return;
    try {
      await API.put(`/admin/promote/${userId}`);
      toast.success('User promoted to admin!');
      loadData();
    } catch (err) { toast.error('Failed'); }
  };

  const openRemoveAdminModal = (userId, userName) => {
    setRemoveUserId(userId);
    setRemoveUserName(userName);
    setMasterPassword('');
    setShowRemoveModal(true);
  };

  const removeAdmin = async () => {
    if (!masterPassword) { toast.error('Please enter the master password'); return; }
    try {
      await API.delete('/admin/remove-admin', { data: { user_id: removeUserId, master_password: masterPassword } });
      toast.success('Admin removed permanently!');
      setShowRemoveModal(false);
      setMasterPassword('');
      loadData();
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed'); }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="gradient-hero text-white shadow-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🌾</span>
            <div>
              <h1 className="text-2xl font-bold">{t('app.name')} {t('admin.dashboard')}</h1>
              <p className="text-green-200 text-sm">{t('admin.management')}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <div className="text-right">
              <p className="font-semibold">{user?.full_name}</p>
              <p className="text-green-200 text-xs">{t('admin.superAdmin')}</p>
            </div>
            <button onClick={logout} className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold">
              {t('dashboard.logout')}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="stat-card"><div className="flex items-center gap-4"><div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center text-2xl">👥</div><div><p className="text-3xl font-bold text-gray-800">{stats.total_users || 0}</p><p className="text-sm text-gray-500">{t('admin.totalUsers')}</p></div></div></div>
          <div className="stat-card" style={{borderLeftColor:'#f59e0b'}}><div className="flex items-center gap-4"><div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center text-2xl">⏳</div><div><p className="text-3xl font-bold text-yellow-600">{stats.pending_approvals || 0}</p><p className="text-sm text-gray-500">{t('admin.pending')}</p></div></div></div>
          <div className="stat-card" style={{borderLeftColor:'#3b82f6'}}><div className="flex items-center gap-4"><div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center text-2xl">✅</div><div><p className="text-3xl font-bold text-blue-600">{(stats.total_users||0)-(stats.pending_approvals||0)}</p><p className="text-sm text-gray-500">{t('admin.approved')}</p></div></div></div>
          <div className="stat-card" style={{borderLeftColor:'#8b5cf6'}}><div className="flex items-center gap-4"><div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center text-2xl">🔬</div><div><p className="text-3xl font-bold text-purple-600">{stats.total_scans||0}</p><p className="text-sm text-gray-500">{t('admin.totalScans')}</p></div></div></div>
        </div>

        <div className="flex gap-2 mb-6 bg-white rounded-xl p-2 shadow-sm">
          <button onClick={()=>setActiveTab('pending')} className={`flex-1 py-3 rounded-lg font-semibold text-sm transition-all ${activeTab==='pending'?'tab-active':'text-gray-600 hover:bg-gray-50'}`}>⏳ {t('admin.pendingApprovals')} ({pendingUsers.length})</button>
          <button onClick={()=>setActiveTab('all')} className={`flex-1 py-3 rounded-lg font-semibold text-sm transition-all ${activeTab==='all'?'tab-active':'text-gray-600 hover:bg-gray-50'}`}>👥 {t('admin.allUsers')} ({allUsers.length})</button>
        </div>

        {loading ? <div className="flex justify-center py-20"><div className="spinner"></div></div> : activeTab==='pending' ? (
          <div className="space-y-3">
            {pendingUsers.length===0 ? (
              <div className="card text-center py-16"><p className="text-6xl mb-4">✅</p><p className="text-2xl font-bold text-gray-700">{t('admin.allClear')}</p><p className="text-gray-500 mt-2">{t('admin.noPending')}</p></div>
            ) : pendingUsers.map((u,i)=>(
              <div key={u.user_id} className="card flex flex-col md:flex-row justify-between items-start md:items-center gap-4 animate-slideIn" style={{animationDelay:`${i*0.05}s`}}>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center text-xl font-bold text-yellow-700">{u.full_name?.charAt(0)?.toUpperCase()}</div>
                  <div><p className="font-bold text-lg">{u.full_name}</p><p className="text-sm text-gray-500">{u.email} • {u.phone}</p><p className="text-xs text-gray-400">{u.city||'N/A'}, {u.state||'N/A'}</p></div>
                </div>
                <div className="flex gap-2">
                  <button onClick={()=>approveUser(u.user_id)} className="btn btn-primary text-sm py-2 px-4">✅ {t('admin.approve')}</button>
                  <button onClick={()=>rejectUser(u.user_id)} className="btn btn-danger text-sm py-2 px-4">❌ {t('admin.reject')}</button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card overflow-hidden p-0"><div className="overflow-x-auto"><table className="w-full">
            <thead><tr className="bg-gray-50"><th className="text-left p-4 font-semibold text-gray-700 text-sm">#</th><th className="text-left p-4 font-semibold text-gray-700 text-sm">{t('admin.user')}</th><th className="text-left p-4 font-semibold text-gray-700 text-sm">{t('admin.contact')}</th><th className="text-left p-4 font-semibold text-gray-700 text-sm">{t('admin.location')}</th><th className="text-left p-4 font-semibold text-gray-700 text-sm">{t('dashboard.role')}</th><th className="text-left p-4 font-semibold text-gray-700 text-sm">{t('admin.status')}</th><th className="text-left p-4 font-semibold text-gray-700 text-sm">{t('admin.actions')}</th></tr></thead>
            <tbody>
              {allUsers.map((u,i)=>(
                <tr key={u.user_id} className="border-t hover:bg-gray-50">
                  <td className="p-4 text-gray-500 text-sm">{i+1}</td>
                  <td className="p-4"><div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${u.role==='admin'?'bg-purple-100 text-purple-700':'bg-green-100 text-green-700'}`}>{u.full_name?.charAt(0)?.toUpperCase()}</div><p className="font-semibold text-sm">{u.full_name}</p></div></td>
                  <td className="p-4"><p className="text-sm text-gray-600">{u.email}</p><p className="text-xs text-gray-400">{u.phone||'N/A'}</p></td>
                  <td className="p-4 text-sm text-gray-600">{u.city||'-'}, {u.state||'-'}</td>
                  <td className="p-4"><span className={`badge ${u.role==='admin'?'badge-info':'badge-success'}`}>{u.role}</span></td>
                  <td className="p-4"><span className={`badge ${u.is_approved?'badge-success':'badge-warning'}`}>{u.is_approved?t('admin.approved'):t('admin.pending')}</span></td>
                  <td className="p-4"><div className="flex gap-1 flex-wrap">
                    {u.role==='farmer'&&(<>{!u.is_approved&&<button onClick={()=>approveUser(u.user_id)} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded hover:bg-green-200">✅ {t('admin.approve')}</button>}<button onClick={()=>promoteUser(u.user_id)} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200">⬆️ {t('admin.promote')}</button><button onClick={()=>rejectUser(u.user_id)} className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded hover:bg-orange-200">❌ {t('admin.reject')}</button></>)}
                    {u.role==='admin'&&u.user_id!==user?.user_id&&<button onClick={()=>openRemoveAdminModal(u.user_id,u.full_name)} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded hover:bg-red-200">⚠️ {t('admin.removeAdmin')}</button>}
                    {u.user_id===user?.user_id&&<span className="text-xs text-gray-400 italic">{t('admin.you')}</span>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table></div></div>
        )}
      </div>

      {showRemoveModal&&(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full animate-fadeIn shadow-2xl">
            <div className="text-center mb-4"><span className="text-5xl">⚠️</span></div>
            <h3 className="text-xl font-bold text-center text-red-600 mb-2">{t('admin.removeAdminTitle')}</h3>
            <p className="text-center text-gray-600 mb-1">{t('admin.removeAdminConfirm')} <strong>{removeUserName}</strong></p>
            <p className="text-center text-red-500 text-sm mb-4">{t('admin.removeAdminWarning')}</p>
            <div className="mb-4"><label className="block text-sm font-medium text-gray-700 mb-2">{t('admin.enterMasterPassword')}</label><input type="password" value={masterPassword} onChange={(e)=>setMasterPassword(e.target.value)} onKeyPress={(e)=>e.key==='Enter'&&removeAdmin()} className="input text-center text-lg tracking-widest" placeholder="••••••••" autoFocus /></div>
            <div className="flex gap-3"><button onClick={()=>{setShowRemoveModal(false);setMasterPassword('')}} className="btn flex-1 bg-gray-200 text-gray-700 hover:bg-gray-300">{t('admin.cancel')}</button><button onClick={removeAdmin} className="btn btn-danger flex-1" disabled={!masterPassword}>{t('admin.removeAdminBtn')}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}