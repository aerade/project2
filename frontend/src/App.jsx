import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { listRooms, deleteRoom } from './services/api';
import './styles/landing.css';
import './styles/app.css';

const LANGUAGES = [
  { value: 'mixed',      label: 'Мультиязычный' },
  { value: 'python',     label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'java',       label: 'Java' },
  { value: 'c',          label: 'C' },
  { value: 'cpp',        label: 'C++' },
  { value: 'csharp',     label: 'C#' },
  { value: 'go',         label: 'Go' },
  { value: 'rust',       label: 'Rust' },
  { value: 'ruby',       label: 'Ruby' },
  { value: 'php',        label: 'PHP' },
  { value: 'swift',      label: 'Swift' },
  { value: 'kotlin',     label: 'Kotlin' },
  { value: 'sql',        label: 'SQL' },
  { value: 'bash',       label: 'Bash' },
  { value: 'html',       label: 'HTML' },
  { value: 'css',        label: 'CSS' },
];

const LANG_COLORS = {
  python: '#3b82f6', javascript: '#f59e0b', typescript: '#6366f1',
  java: '#ef4444', c: '#06b6d4', cpp: '#8b5cf6', csharp: '#7c3aed',
  go: '#10b981', rust: '#f97316', ruby: '#ec4899', php: '#818cf8',
  swift: '#f43f5e', kotlin: '#a855f7', sql: '#14b8a6',
  bash: '#84cc16', html: '#fb923c', css: '#38bdf8',
};

/* ── SVG Icons ── */
const IconEye = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const IconEyeOff = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

const IconGlobe = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

const IconLock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

/* ── SVG Avatar ── */
function Avatar({ variant = 'gray', size = 36 }) {
  const uid = React.useId().replace(/:/g, '');
  const configs = {
    gray: { bg: '#6B7280', hair: '#374151', skin: '#D1D5DB', shirt: '#9CA3AF' },
  };
  const c = configs[variant] || configs.gray;
  const clipId = `ac-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id={clipId}><circle cx="14" cy="14" r="14" /></clipPath></defs>
      <g clipPath={`url(#${clipId})`}>
        <circle cx="14" cy="14" r="14" fill={c.bg} />
        <ellipse cx="14" cy="9.5" rx="6" ry="5.5" fill={c.hair} />
        <circle cx="14" cy="12" r="4.5" fill={c.skin} />
        <circle cx="12.2" cy="11.5" r="0.9" fill="#1a1a2e" />
        <circle cx="15.8" cy="11.5" r="0.9" fill="#1a1a2e" />
        <circle cx="12.5" cy="11.2" r="0.3" fill="#fff" />
        <circle cx="16.1" cy="11.2" r="0.3" fill="#fff" />
        <path d="M12.5 13.4 Q14 14.6 15.5 13.4" stroke="#c0856a" strokeWidth="0.7" strokeLinecap="round" fill="none" />
        <path d="M3 30 Q7 21 14 20 Q21 21 25 30 Z" fill={c.shirt} />
      </g>
    </svg>
  );
}

/* ── Grid BGPattern ── */
function BGPattern() {
  return (
    <div className="bg-grid-pattern" aria-hidden="true">
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="grid-bg" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid-bg)" />
      </svg>
    </div>
  );
}

/* ── Toast ── */
function Toast({ message, type = 'error' }) {
  return (
    <div className={`toast-notification ${type === 'success' ? 'toast-success' : 'toast-error'}`}>
      {type === 'success' ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      )}
      <span>{message}</span>
    </div>
  );
}

/* ── Profile Modal ── */
function ProfileModal({ onClose, user, onLogout, onSuccess }) {
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', currentPassword: '', newPassword: '', confirmPassword: '' });
  const [avatarPreview, setAvatarPreview] = useState(() => localStorage.getItem('collabcode_avatar_url') || null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const fileInputRef = useRef(null);

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) { setError('Только JPG/PNG'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('Макс 2MB'); return; }
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target.result);
    reader.readAsDataURL(file);
    setError('');
  };

  const handleResetAvatar = async () => {
    setError('');
    setLoading(true);
    try {
      const token = localStorage.getItem('collabcode_token');
      const res = await fetch(`http://localhost:8000/api/auth/profile/avatar?token=${token}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Ошибка'); return; }
      setAvatarPreview(null);
      setAvatarFile(null);
      localStorage.removeItem('collabcode_avatar_url');
      onSuccess?.('Аватар сброшен!');
      onClose();
    } catch { setError('Сервер недоступен'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.newPassword && form.newPassword !== form.confirmPassword) { setError('Пароли не совпадают'); return; }
    setLoading(true);
    try {
      const token = localStorage.getItem('collabcode_token');
      const formData = new FormData();
      formData.append('token', token || '');
      if (form.name !== user.name) formData.append('name', form.name);
      if (form.email !== user.email) formData.append('email', form.email);
      if (form.newPassword) {
        formData.append('current_password', form.currentPassword);
        formData.append('new_password', form.newPassword);
      }
      if (avatarFile) formData.append('avatar', avatarFile);

      const res = await fetch('http://localhost:8000/api/auth/profile/update', { method: 'PUT', body: formData });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Ошибка'); return; }
      if (data.user?.name) localStorage.setItem('collabcode_user', data.user.name);
      if (data.user?.avatar_url) {
        localStorage.setItem('collabcode_avatar_url', `http://localhost:8000${data.user.avatar_url}`);
      } else if (avatarPreview && avatarPreview.startsWith('data:')) {
        localStorage.setItem('collabcode_avatar_url', avatarPreview);
      }
      onSuccess?.('Профиль обновлён!');
      onClose();
    } catch { setError('Сервер недоступен'); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-overlay" onMouseDown={() => {}}>
      <div className="auth-modal profile-modal">
        <button className="auth-modal-close" onClick={onClose}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <h2>Профиль</h2>
        <p className="auth-subtitle">Управление аккаунтом</p>
        {error && <div className="auth-error">{error}</div>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="avatar-upload-section">
            <div className="avatar-preview">
              {avatarPreview ? <img src={avatarPreview} alt="avatar" /> : <Avatar variant="gray" size={80} />}
            </div>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png" onChange={handleAvatarChange} style={{ display: 'none' }} />
            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
              <button type="button" className="upload-avatar-btn" onClick={() => fileInputRef.current?.click()} style={{ flex: 1 }}>Загрузить аватар</button>
              {avatarPreview && (
                <button type="button" className="upload-avatar-btn" onClick={handleResetAvatar} style={{ flex: 1, background: 'rgba(243, 139, 168, 0.15)', color: '#f38ba8', border: '1px solid rgba(243, 139, 168, 0.3)' }} disabled={loading}>
                  Сбросить
                </button>
              )}
            </div>
            <div className="avatar-requirements">JPG/PNG, макс 2MB</div>
          </div>
          <div className="auth-field"><label>Логин</label>
            <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div className="auth-field"><label>Email</label>
            <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
          <div className="profile-divider">Изменить пароль (необязательно)</div>
          <div className="auth-field"><label>Текущий пароль</label>
            <input type="password" placeholder="Текущий пароль" value={form.currentPassword} onChange={e => setForm({ ...form, currentPassword: e.target.value })} /></div>
          <div className="auth-field"><label>Новый пароль</label>
            <div className="pwd-input-wrap">
              <input type={showNewPwd ? 'text' : 'password'} placeholder="Мин. 6 символов" value={form.newPassword} onChange={e => setForm({ ...form, newPassword: e.target.value })} />
              <button type="button" className="pwd-icon-btn" onClick={() => setShowNewPwd(v => !v)}>{showNewPwd ? <IconEyeOff /> : <IconEye />}</button>
            </div></div>
          <div className="auth-field"><label>Повторите пароль</label>
            <input type="password" placeholder="Повторите пароль" value={form.confirmPassword} onChange={e => setForm({ ...form, confirmPassword: e.target.value })} /></div>
          <button type="submit" className="auth-submit" disabled={loading}>{loading ? 'Сохранение...' : 'Сохранить'}</button>
        </form>
        <div className="auth-switch">
          <button style={{ color: '#f38ba8' }} onClick={onLogout}>Выйти из аккаунта</button>
        </div>
      </div>
    </div>
  );
}

/* ── Room Password Dialog ── */
function RoomPasswordDialog({ room, onConfirm, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const res = await fetch(`/api/rooms/${room.id}/check-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) { setError('Неверный пароль'); setLoading(false); return; }
      onConfirm(password);
    } catch { setError('Ошибка соединения'); setLoading(false); }
  };

  return (
    <div className="room-password-overlay">
      <div className="room-password-modal">
        <h3>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#89b4fa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:6}}>
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
          Приватная комната
        </h3>
        <p>«{room.name}» защищена паролем</p>
        {error && <div className="pwd-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="pwd-input-wrap" style={{ marginBottom: 12 }}>
            <input
              type={show ? 'text' : 'password'}
              placeholder="Введите пароль"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoFocus
              autoComplete="off"
            />
            <button type="button" className="pwd-icon-btn" onClick={() => setShow(v => !v)}>
              {show ? <IconEyeOff /> : <IconEye />}
            </button>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onCancel}>Отмена</button>
            <button type="submit" className="btn-primary" disabled={loading || !password}>
              {loading ? 'Проверка...' : 'Войти'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Confirm Delete Modal ── */
function ConfirmDeleteModal({ roomName, onConfirm, onCancel }) {
  return (
    <div className="auth-overlay">
      <div className="auth-modal" style={{ maxWidth: 400 }}>
        <h2>Удалить комнату?</h2>
        <p className="auth-subtitle" style={{ marginBottom: 24 }}>
          Комната «{roomName}» будет удалена безвозвратно. Все участники будут отключены.
        </p>
        <div style={{ display: 'flex', gap: 10 }}>
          <button 
            onClick={onCancel}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.18)',
              color: '#fff',
              padding: '12px',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Отмена
          </button>
          <button 
            onClick={onConfirm}
            style={{
              flex: 1,
              background: 'linear-gradient(135deg, #f38ba8, #f5c2e7)',
              border: 'none',
              color: '#0a0a12',
              padding: '12px',
              borderRadius: '10px',
              fontSize: '14px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Удалить
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Room Card ── */
function RoomCard({ room, onJoin, onDelete, userId }) {
  const accentColor = LANG_COLORS[room.language] || '#89b4fa';
  const isOwner = room.owner_id && room.owner_id === userId;

  return (
    <div className="room-card" onClick={() => onJoin(room)}>
      <div className="room-card-accent" style={{ background: accentColor }} />
      <div className="room-card-inner">
        <div className="room-card-top">
          <div className="room-card-name">
            {room.is_private && (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            )}
            <span>{room.name}</span>
          </div>
          <div className="room-card-badges">
            <span className="lang-badge" style={{ background: `${accentColor}18`, color: accentColor, borderColor: `${accentColor}30` }}>
              {room.language}
            </span>
            {isOwner && (
              <button
                className="btn-delete-room"
                onClick={(e) => { e.stopPropagation(); onDelete(e, room); }}
                title="Удалить комнату"
              >
                ×
              </button>
            )}
          </div>
        </div>

        <div className="room-card-participants">
          <div className="room-card-dot-row">
            {room.participants.slice(0, 6).map((p, i) => (
              <div
                key={i}
                className="room-participant-dot"
                title={p.name}
                style={{ background: p.color || '#89b4fa', zIndex: 6 - i }}
              >
                {p.name[0]?.toUpperCase()}
              </div>
            ))}
            {room.participants.length > 6 && (
              <div className="room-participant-dot room-participant-more">+{room.participants.length - 6}</div>
            )}
          </div>
          <span className="room-card-count">
            {room.participants.length === 0
              ? 'Нет участников'
              : `${room.participants.length} онлайн`}
          </span>
        </div>

        <div className="room-card-footer">
          <span className="room-card-id">#{room.id}</span>
          <div className={`room-card-status ${room.participants.length > 0 ? 'active' : 'empty'}`}>
            <span className="room-status-dot" />
            {room.participants.length > 0 ? 'Активна' : 'Пустая'}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [rooms, setRooms] = useState([]);
  const [roomName, setRoomName] = useState('');
  const [language, setLanguage] = useState('python');
  const [isPrivate, setIsPrivate] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [showRoomPwd, setShowRoomPwd] = useState(false);
  const [userName, setUserName] = useState(() => localStorage.getItem('collabcode_user') || '');
  const [showProfile, setShowProfile] = useState(false);
  const [passwordDialog, setPasswordDialog] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [toast, setToast] = useState(null);
  const [toastType, setToastType] = useState('error');
  const [flashRed, setFlashRed] = useState(false);
  const [flashGreen, setFlashGreen] = useState(false);
  const toastTimer = useRef(null);
  const navigate = useNavigate();
  const isLoggedIn = !!localStorage.getItem('collabcode_token');

  useEffect(() => {
    loadRooms();
    const interval = setInterval(loadRooms, 5000);
    return () => clearInterval(interval);
  }, []);

  async function loadRooms() {
    try {
      const data = await listRooms();
      setRooms(Array.isArray(data) ? data : []);
    } catch {}
  }

  const showToast = (message, type = 'error') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    setToastType(type);
    if (type === 'error') { setFlashRed(true); setFlashGreen(false); }
    else { setFlashGreen(true); setFlashRed(false); }
    toastTimer.current = setTimeout(() => {
      setToast(null);
      setFlashRed(false);
      setFlashGreen(false);
    }, 3000);
  };

  async function handleCreate(e) {
    e.preventDefault();
    if (!roomName.trim() || !userName.trim()) { showToast('Заполните все поля'); return; }
    localStorage.setItem('collabcode_user', userName);
    try {
      const res = await fetch('/api/rooms/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roomName, language, is_private: isPrivate,
          owner_id: localStorage.getItem('collabcode_user_id') || '',
          room_password: isPrivate ? roomPassword : '',
        }),
      });
      const room = await res.json();
      if (!res.ok) { showToast(room.detail || 'Не удалось создать'); return; }
      navigate(`/room/${room.id}?user=${encodeURIComponent(userName)}`);
    } catch { showToast('Сервер недоступен'); }
  }

  function handleJoin(room) {
    if (!userName.trim()) { showToast('Введите ваше имя'); return; }
    localStorage.setItem('collabcode_user', userName);
    if (room.has_password) {
      setPasswordDialog(room);
    } else {
      navigate(`/room/${room.id}?user=${encodeURIComponent(userName)}`);
    }
  }

  function handlePasswordConfirm() {
    const room = passwordDialog;
    setPasswordDialog(null);
    navigate(`/room/${room.id}?user=${encodeURIComponent(userName)}`);
  }

  function handleDelete(e, room) {
    e.stopPropagation();
    setDeleteDialog(room);
  }

  async function confirmDelete() {
    if (!deleteDialog) return;
    try {
      await deleteRoom(deleteDialog.id);
      loadRooms();
      showToast('Комната удалена', 'success');
    } catch {
      showToast('Ошибка удаления');
    }
    setDeleteDialog(null);
  }

  function handleLogout() {
    localStorage.removeItem('collabcode_token');
    localStorage.removeItem('collabcode_user');
    localStorage.removeItem('collabcode_user_id');
    localStorage.removeItem('collabcode_email');
    setShowProfile(false);
    navigate('/');
  }

  const [avatarUrl, setAvatarUrl] = useState(() => localStorage.getItem('collabcode_avatar_url') || '');
  const currentUser = { name: userName, email: localStorage.getItem('collabcode_email') || '' };
  const userId = localStorage.getItem('collabcode_user_id') || '';

  return (
    <div className="platform">
      <BGPattern />
      {flashRed && <div className="error-flash" />}
      {flashGreen && <div className="success-flash" />}
      {toast && <Toast message={toast} type={toastType} />}

      <header className="platform-header">
        <div className="platform-header-left">
          <button className="btn-back-landing" onClick={() => navigate('/')}>← На главную</button>
          <div className="platform-logo">⟨/⟩ CollabCode</div>
        </div>
        <div className="platform-header-right">
          <div className="platform-user">
            <div className="platform-avatar-wrap" onClick={() => setShowProfile(true)} title="Профиль">
              {avatarUrl
                ? <img src={avatarUrl} alt="avatar" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', display: 'block', flexShrink: 0 }} />
                : <Avatar variant="gray" size={34} />
              }
              {userName && <span className="platform-user-name">{userName}</span>}
            </div>
          </div>
        </div>
      </header>

      <main className="platform-main">
        <section className="create-section">
          <h2>Создать комнату</h2>
          <form onSubmit={handleCreate} className="create-form">
            <input
              type="text" placeholder="Ваше имя" value={userName}
              onChange={e => setUserName(e.target.value)}
              readOnly={isLoggedIn}
              style={isLoggedIn ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
              required
            />
            <input type="text" placeholder="Название комнаты" value={roomName} onChange={e => setRoomName(e.target.value)} required />
            <select value={language} onChange={e => setLanguage(e.target.value)}>
              {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>

            <div className="visibility-toggle">
              <button
                type="button"
                className={`visibility-btn ${!isPrivate ? 'active' : ''}`}
                onClick={() => setIsPrivate(false)}
                title="Публичная"
              >
                <IconGlobe />
              </button>
              <button
                type="button"
                className={`visibility-btn ${isPrivate ? 'active' : ''}`}
                onClick={() => setIsPrivate(true)}
                title="Приватная"
              >
                <IconLock />
              </button>
            </div>

            {isPrivate && (
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: 1, minWidth: 150 }}>
                <input
                  type={showRoomPwd ? 'text' : 'password'}
                  placeholder="Пароль комнаты"
                  value={roomPassword}
                  onChange={e => setRoomPassword(e.target.value)}
                  style={{ width: '100%', paddingRight: 36 }}
                />
                <button type="button" onClick={() => setShowRoomPwd(v => !v)}
                  style={{ position: 'absolute', right: 8, background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0 }}>
                  {showRoomPwd ? <IconEyeOff /> : <IconEye />}
                </button>
              </div>
            )}

            <button type="submit" className="btn-primary">Создать</button>
          </form>
        </section>

        <section className="rooms-section">
          <h2>Активные комнаты</h2>
          {rooms.length === 0 ? (
            <p className="empty">Пока нет активных комнат. Создайте первую!</p>
          ) : (
            <div className="rooms-grid">
              {rooms.map(room => (
                <RoomCard
                  key={room.id}
                  room={room}
                  onJoin={handleJoin}
                  onDelete={handleDelete}
                  userId={userId}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {showProfile && (
        <ProfileModal
          onClose={() => setShowProfile(false)}
          user={currentUser}
          onLogout={handleLogout}
          onSuccess={(msg) => {
            setShowProfile(false);
            showToast(msg, 'success');
            setAvatarUrl(localStorage.getItem('collabcode_avatar_url') || '');
            setUserName(localStorage.getItem('collabcode_user') || userName);
          }}
        />
      )}

      {passwordDialog && (
        <RoomPasswordDialog
          room={passwordDialog}
          onConfirm={handlePasswordConfirm}
          onCancel={() => setPasswordDialog(null)}
        />
      )}

      {deleteDialog && (
        <ConfirmDeleteModal
          roomName={deleteDialog.name}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteDialog(null)}
        />
      )}
    </div>
  );
}
