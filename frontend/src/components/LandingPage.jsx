import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EtheralShadow } from './ui/EtheralShadow';
import { API_BASE_URL } from '../utils/config';
import '../styles/landing.css';

/* ── SVG Icons ── */
const IconLogout = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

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

const IconGenerate = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
);

/* ── SVG-аватарки в едином стиле ── */
function Avatar({ variant, size = 22 }) {
  const uid = React.useId().replace(/:/g, '');
  const configs = {
    blue:   { bg: '#2563EB', hair: '#1E3A8A', skin: '#FDDCB4', shirt: '#60A5FA' },
    teal:   { bg: '#0D9488', hair: '#134E4A', skin: '#FDE8C8', shirt: '#5EEAD4' },
    green:  { bg: '#16A34A', hair: '#14532D', skin: '#FDDCB4', shirt: '#86EFAC' },
    purple: { bg: '#7C3AED', hair: '#3B0764', skin: '#FDE8C8', shirt: '#C4B5FD' },
    orange: { bg: '#EA580C', hair: '#431407', skin: '#FDDCB4', shirt: '#FCA34D' },
    gray:   { bg: '#6B7280', hair: '#374151', skin: '#D1D5DB', shirt: '#9CA3AF' },
  };
  const c = configs[variant] || configs.gray;
  const clipId = `ac-${uid}-${variant}`;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id={clipId}>
          <circle cx="14" cy="14" r="14" />
        </clipPath>
      </defs>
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

/* ── Toast ── */
function Toast({ message, type = 'error' }) {
  return (
    <div className={`toast-notification toast-${type}`}>
      {type === 'error' && (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      )}
      {type === 'success' && (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      )}
      <span>{message}</span>
    </div>
  );
}

/* ── Password Strength Indicator ── */
function PasswordStrength({ password }) {
  const getStrength = (pwd) => {
    if (!pwd) return { score: 0, label: '', color: '' };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;
    
    if (score <= 1) return { score: 20, label: 'Слабый', color: '#f38ba8' };
    if (score === 2) return { score: 40, label: 'Средний', color: '#fab387' };
    if (score === 3) return { score: 60, label: 'Хороший', color: '#f9e2af' };
    if (score === 4) return { score: 80, label: 'Сильный', color: '#a6e3a1' };
    return { score: 100, label: 'Очень сильный', color: '#a6e3a1' };
  };

  const strength = getStrength(password);
  if (!password) return null;

  return (
    <div className="password-strength">
      <div className="password-strength-bar">
        <div className="password-strength-fill" style={{ width: `${strength.score}%`, background: strength.color }} />
      </div>
      <div className="password-feedback" style={{ color: strength.color }}>
        {strength.label}
        {password.length < 6 && ' • Минимум 6 символов'}
        {password.length >= 6 && !/[A-Z]/.test(password) && ' • Добавьте заглавные буквы'}
        {password.length >= 6 && !/\d/.test(password) && ' • Добавьте цифры'}
        {password.length >= 6 && !/[^a-zA-Z0-9]/.test(password) && ' • Добавьте спецсимволы'}
      </div>
    </div>
  );
}

/* ── Auth Modal ── */
function AuthModal({ mode, onClose, onSwitch, onToast }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const overlayRef = useRef(null);
  const mouseDownTarget = useRef(null);

  const isLogin = mode === 'login';

  const generatePassword = () => {
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const digits = '0123456789';
    const special = '!@#$%^&*_-+=';
    const all = lower + upper + digits + special;
    let pwd = [
      lower[Math.floor(Math.random() * lower.length)],
      upper[Math.floor(Math.random() * upper.length)],
      digits[Math.floor(Math.random() * digits.length)],
      special[Math.floor(Math.random() * special.length)],
    ];
    for (let i = 4; i < 14; i++) {
      pwd.push(all[Math.floor(Math.random() * all.length)]);
    }
    const result = pwd.sort(() => Math.random() - 0.5).join('');
    setForm(f => ({ ...f, password: result, confirmPassword: result }));
    setShowPwd(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.email.trim() || !form.password.trim()) {
      onToast('Заполните все поля'); return;
    }
    if (!isLogin && !form.name.trim()) {
      onToast('Введите логин'); return;
    }
    if (!isLogin && form.password !== form.confirmPassword) {
      onToast('Пароли не совпадают'); return;
    }
    if (!isLogin && form.password.length < 6) {
      onToast('Пароль должен быть не менее 6 символов'); return;
    }
    if (isLogin && form.password.length < 6) {
      onToast('Неверный пароль'); return;
    }

    setLoading(true);
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const body = isLogin
        ? { email: form.email, password: form.password }
        : { name: form.name, email: form.email, password: form.password };

      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) { onToast(data.detail || 'Ошибка'); return; }

      localStorage.setItem('collabcode_token', data.token);
      localStorage.setItem('collabcode_user', data.user.name);
      localStorage.setItem('collabcode_user_id', data.user.id);
      onClose(data.user);
    } catch {
      onToast('Сервер недоступен');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="auth-overlay"
      ref={overlayRef}
      onMouseDown={(e) => { mouseDownTarget.current = e.target; }}
      onMouseUp={(e) => {
        if (mouseDownTarget.current === overlayRef.current && e.target === overlayRef.current) {
          // both down and up on overlay — do nothing, only X closes
        }
      }}
    >
      <div className="auth-modal">
        <button className="auth-modal-close" onClick={() => onClose(null)}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <h2>{isLogin ? 'Вход' : 'Регистрация'}</h2>
        <p className="auth-subtitle">
          {isLogin ? 'Войдите в свой аккаунт CollabCode' : 'Создайте аккаунт CollabCode'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="auth-field">
              <label>Логин</label>
              <input type="text" placeholder="Ваш логин" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="username" />
            </div>
          )}
          <div className="auth-field">
            <label>Email</label>
            <input type="email" placeholder="почта@пример.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
          </div>

          <div className="auth-field">
            <label>Пароль</label>
            <div className="pwd-input-wrap">
              <input
                type={showPwd ? 'text' : 'password'}
                placeholder={isLogin ? 'Введите пароль' : 'Минимум 6 символов'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
              <button type="button" className="pwd-icon-btn" onClick={() => setShowPwd(v => !v)} title={showPwd ? 'Скрыть' : 'Показать'}>
                {showPwd ? <IconEyeOff /> : <IconEye />}
              </button>
              {!isLogin && (
                <button type="button" className="pwd-icon-btn pwd-gen-btn" onClick={generatePassword} title="Сгенерировать пароль">
                  <IconGenerate />
                </button>
              )}
            </div>
          </div>

          {!isLogin && (
            <>
              <div className="auth-field">
                <label>Повторите пароль</label>
                <div className="pwd-input-wrap">
                  <input
                    type={showConfirmPwd ? 'text' : 'password'}
                    placeholder="Повторите пароль"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    autoComplete="new-password"
                  />
                  <button type="button" className="pwd-icon-btn" onClick={() => setShowConfirmPwd(v => !v)} title={showConfirmPwd ? 'Скрыть' : 'Показать'}>
                    {showConfirmPwd ? <IconEyeOff /> : <IconEye />}
                  </button>
                </div>
              </div>
              <PasswordStrength password={form.password} />
            </>
          )}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? 'Загрузка...' : isLogin ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </form>

        <div className="auth-switch">
          {isLogin ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}
          <button onClick={onSwitch}>{isLogin ? 'Зарегистрироваться' : 'Войти'}</button>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: '⟨/⟩', title: 'Monaco Editor', desc: 'Тот же движок, что в VS Code. Подсветка синтаксиса, автодополнение и многострочное редактирование.' },
  { icon: '⚡', title: 'Real-time синхронизация', desc: 'WebSocket + серверная CRDT-логика. Изменения любого участника мгновенно видны всем остальным.' },
  { icon: '🤖', title: 'AI Code Reviewer', desc: 'Встроенный AI-ревьюер находит антипаттерны, уязвимости и конфликты редактирования в реальном времени.' },
  { icon: '▶', title: 'Запуск кода', desc: 'Выполняйте Python и JavaScript прямо в браузере. Результат виден всем участникам сессии.' },
  { icon: '👥', title: 'Курсоры участников', desc: 'Видьте, где работает каждый: цветные курсоры и имена участников прямо в редакторе.' },
  { icon: '📋', title: 'Лента событий', desc: 'Полная история сессии: кто вошёл, что изменил, когда прошло ревью — всё в одном месте.' },
];

const STEPS = [
  { num: '01', title: 'Создайте комнату', desc: 'Выберите язык и назовите сессию. Займёт 5 секунд.' },
  { num: '02', title: 'Пригласите коллег', desc: 'Поделитесь ссылкой. Участники без регистрации.' },
  { num: '03', title: 'Пишите вместе', desc: 'Редактируйте один файл одновременно. Всё синхронизируется мгновенно.' },
  { num: '04', title: 'Получите AI-ревью', desc: 'AI проанализирует код и предложит улучшения в боковой панели.' },
];

const STACK = [
  { name: 'React', color: '#61dafb' },
  { name: 'Monaco Editor', color: '#0078d4' },
  { name: 'FastAPI', color: '#009688' },
  { name: 'WebSocket', color: '#f7931e' },
  { name: 'SQLite', color: '#6495ed' },
  { name: 'Claude AI', color: '#cc785c' },
];

/* ── Profile Modal ── */
function ProfileModal({ onClose, user, onSuccess }) {
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(() => localStorage.getItem('collabcode_avatar_url') || null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const fileInputRef = useRef(null);
  const overlayRef = useRef(null);
  const mouseDownTarget = useRef(null);

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
      setError('Поддерживаются только JPG и PNG'); return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Размер файла не должен превышать 2MB'); return;
    }
    setAvatar(file);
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
      const res = await fetch(`${API_BASE_URL}/api/auth/profile/avatar?token=${token}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Ошибка'); return; }
      setAvatarPreview(null);
      setAvatar(null);
      localStorage.removeItem('collabcode_avatar_url');
      onSuccess?.('Аватар сброшен!');
      onClose();
    } catch { setError('Сервер недоступен'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      setError('Новые пароли не совпадают'); return;
    }
    setLoading(true);
    try {
      const token = localStorage.getItem('collabcode_token');
      const formData = new FormData();
      if (form.name !== user.name) formData.append('name', form.name);
      if (form.email !== user.email) formData.append('email', form.email);
      if (form.newPassword) {
        formData.append('current_password', form.currentPassword);
        formData.append('new_password', form.newPassword);
      }
      if (avatar) formData.append('avatar', avatar);

      formData.append('token', token || '');
      const res = await fetch(`${API_BASE_URL}/api/auth/profile/update`, {
        method: 'PUT',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) { setError(data.detail || 'Ошибка обновления'); return; }
      if (data.user?.name) localStorage.setItem('collabcode_user', data.user.name);
      if (data.user?.avatar_url) {
        localStorage.setItem('collabcode_avatar_url', `${API_BASE_URL}${data.user.avatar_url}`);
      } else if (avatarPreview && avatarPreview.startsWith('data:')) {
        localStorage.setItem('collabcode_avatar_url', avatarPreview);
      }
      onSuccess?.('Профиль успешно обновлён!');
      onClose();
    } catch {
      setError('Сервер недоступен');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="auth-overlay"
      ref={overlayRef}
      onMouseDown={(e) => { mouseDownTarget.current = e.target; }}
      onMouseUp={() => { /* закрывается только через крестик */ }}
    >
      <div className="auth-modal profile-modal">
        <button className="auth-modal-close" onClick={onClose}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <h2>Профиль</h2>
        <p className="auth-subtitle">Управление вашим аккаунтом</p>

        {error && <div className="auth-error">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="avatar-upload-section">
            <div className="avatar-preview">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar" />
              ) : (
                <Avatar variant="gray" size={80} />
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/jpg"
              onChange={handleAvatarChange} style={{ display: 'none' }} />
            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
              <button type="button" className="upload-avatar-btn" onClick={() => fileInputRef.current?.click()} style={{ flex: 1 }}>
                Загрузить аватар
              </button>
              {avatarPreview && (
                <button type="button" className="upload-avatar-btn" onClick={handleResetAvatar} style={{ flex: 1, background: 'rgba(243, 139, 168, 0.15)', color: '#f38ba8', border: '1px solid rgba(243, 139, 168, 0.3)' }} disabled={loading}>
                  Сбросить
                </button>
              )}
            </div>
            <div className="avatar-requirements">JPG/PNG, 100-2000px, макс 2MB</div>
          </div>

          <div className="auth-field">
            <label>Логин</label>
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="auth-field">
            <label>Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>

          <div className="profile-divider">Изменить пароль (необязательно)</div>

          <div className="auth-field">
            <label>Текущий пароль</label>
            <input type="password" placeholder="Введите текущий пароль" value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
          </div>
          <div className="auth-field">
            <label>Новый пароль</label>
            <div className="pwd-input-wrap">
              <input type={showNewPwd ? 'text' : 'password'} placeholder="Минимум 8 символов"
                value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
              <button type="button" className="pwd-icon-btn" onClick={() => setShowNewPwd(v => !v)}>
                {showNewPwd ? <IconEyeOff /> : <IconEye />}
              </button>
            </div>
          </div>
          <div className="auth-field">
            <label>Повторите новый пароль</label>
            <input type="password" placeholder="Повторите новый пароль" value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? 'Сохранение...' : 'Сохранить изменения'}
          </button>
        </form>

        <div className="auth-switch">
          <button style={{ color: '#f38ba8', textDecoration: 'none' }} onClick={() => {
            localStorage.removeItem('collabcode_token');
            localStorage.removeItem('collabcode_user');
            localStorage.removeItem('collabcode_user_id');
            localStorage.removeItem('collabcode_email');
            window.location.reload();
          }}>Выйти из аккаунта</button>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const landingRef = useRef(null);

  const [authModal, setAuthModal] = useState(null);
  const [profileModal, setProfileModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [toast, setToast] = useState(null);
  const [flashRed, setFlashRed] = useState(false);
  const [flashGreen, setFlashGreen] = useState(false);
  const toastTimer = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('collabcode_token');
    const userName = localStorage.getItem('collabcode_user');
    const userEmail = localStorage.getItem('collabcode_email');
    if (token && userName) setCurrentUser({ name: userName, email: userEmail });
  }, []);

  const showToast = (message, type = 'error') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, type });
    if (type === 'error') { setFlashRed(true); setFlashGreen(false); }
    else { setFlashGreen(true); setFlashRed(false); }
    toastTimer.current = setTimeout(() => {
      setToast(null);
      setFlashRed(false);
      setFlashGreen(false);
    }, 3000);
  };

  const handleOpenPlatform = () => {
    const token = localStorage.getItem('collabcode_token');
    if (token) navigate('/rooms');
    else setAuthModal('login');
  };

  const handleAuthClose = (user) => {
    setAuthModal(null);
    if (user) {
      setCurrentUser(user);
      localStorage.setItem('collabcode_email', user.email);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('collabcode_token');
    localStorage.removeItem('collabcode_user');
    localStorage.removeItem('collabcode_user_id');
    localStorage.removeItem('collabcode_email');
    setCurrentUser(null);
    setProfileModal(false);
  };

  return (
    <div className="landing" ref={landingRef}>
      {/* ─── FLASHES ─── */}
      {flashRed && <div className="error-flash" />}
      {flashGreen && <div className="success-flash" />}

      {/* ─── TOAST ─── */}
      {toast && <Toast message={toast.message} type={toast.type} />}

      {/* ─── ETHERAL SHADOW BACKGROUND ─── */}
      <div className="etheral-bg">
        <EtheralShadow
          color="rgba(128, 128, 128, 1)"
          animation={{ scale: 100, speed: 90 }}
          noise={{ opacity: 1, scale: 1.2 }}
          sizing="fill"
        />
      </div>

      {/* ─── FIXED NAV ISLAND ─── */}
      <div className="nav-fixed">
        <div className="nav-island">
          <div className="nav-logo">⟨/⟩ CollabCode ✦ ✧</div>
          <div className="nav-actions">
            {currentUser ? (
              <>
                <button className="btn-ghost-nav logout-icon-btn" onClick={handleLogout} title="Выйти">
                  <IconLogout />
                </button>
                <div className="user-avatar-wrapper" onClick={() => setProfileModal(true)}>
                  {(() => {
                    const av = localStorage.getItem('collabcode_avatar_url');
                    return av
                      ? <img src={av} alt="avatar" style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
                      : <Avatar variant="gray" size={32} />;
                  })()}
                  <span className="user-name">{currentUser.name}</span>
                </div>
              </>
            ) : (
              <>
                <button className="btn-ghost-nav" onClick={() => setAuthModal('register')}>
                  Зарегистрироваться
                </button>
                <button className="btn-login-nav" onClick={() => setAuthModal('login')}>
                  Вход
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ─── HERO ─── */}
      <section className="hero">
        <div className="hero-glow" />

        <div className="hero-content">
          <div className="hero-top-logo">⟨/⟩ CollabCode</div>
          <h1 className="hero-title">
            Пишите код вместе.
            <br />
            <span className="gradient-text">В реальном времени.</span>
          </h1>
          <p className="hero-subtitle">
            Браузерная IDE с CRDT-синхронизацией, курсорами участников
            и встроенным AI-ревьюером на базе Claude.
          </p>
          <div className="hero-cta">
            <button className="btn-hero-primary" onClick={handleOpenPlatform}>
              Начать бесплатно
            </button>
            <button
              className="btn-hero-secondary"
              onClick={() => document.getElementById('features').scrollIntoView({ behavior: 'smooth' })}
            >
              Узнать больше ↓
            </button>
          </div>

          <div className="hero-stats">
            <div className="stat"><span className="stat-num">∞</span><span className="stat-label">УЧАСТНИКОВ</span></div>
            <div className="stat-divider" />
            <div className="stat"><span className="stat-num">0ms</span><span className="stat-label">ЗАДЕРЖКА</span></div>
            <div className="stat-divider" />
            <div className="stat"><span className="stat-num">AI</span><span className="stat-label">РЕВЬЮЕР</span></div>
          </div>
        </div>

        <div className="hero-cards-container">
          <div className="hero-code-card card-in-row">
            <div className="code-card-header">
              <span className="dot red" /><span className="dot yellow" /><span className="dot green" />
              <span className="code-card-title">auth.py</span>
              <span className="code-card-users"><Avatar variant="purple" /><Avatar variant="orange" /></span>
            </div>
            <pre className="code-card-body"><code><span className="ck-kw">SECRET</span> <span className="ck-op">=</span> <span className="ck-str">"admin123"</span>

<span className="ck-kw">def</span> <span className="ck-fn">login</span>(user, pwd):
  <span className="ck-kw">if</span> pwd <span className="ck-op">==</span> <span className="ck-kw">SECRET</span>:
    <span className="ck-kw">return</span> <span className="ck-num">True</span>

<span className="ck-comment"># AI: хардкод пароля!</span>
<span className="ck-cursor">|</span></code></pre>
          </div>

          <div className="hero-code-card card-in-row">
            <div className="code-card-header">
              <span className="dot red" /><span className="dot yellow" /><span className="dot green" />
              <span className="code-card-title">fibonacci.py</span>
              <span className="code-card-users"><Avatar variant="blue" /><Avatar variant="teal" /></span>
            </div>
            <pre className="code-card-body"><code><span className="ck-kw">def</span> <span className="ck-fn">fibonacci</span>(n):
  <span className="ck-kw">if</span> n &lt; <span className="ck-num">1</span>:
    <span className="ck-kw">return</span> n
  <span className="ck-kw">return</span> fibonacci(n<span className="ck-op">-</span><span className="ck-num">1</span>) <span className="ck-op">+</span> fibonacci(n<span className="ck-op">-</span><span className="ck-num">2</span>)

<span className="ck-comment"># AI: используйте memo</span>
<span className="ck-cursor">|</span></code></pre>
          </div>

          <div className="hero-code-card card-in-row">
            <div className="code-card-header">
              <span className="dot red" /><span className="dot yellow" /><span className="dot green" />
              <span className="code-card-title">api.js</span>
              <span className="code-card-users"><Avatar variant="green" /></span>
            </div>
            <pre className="code-card-body"><code><span className="ck-kw">async function</span> <span className="ck-fn">fetchUser</span>(id) {'{'}
  <span className="ck-kw">const</span> res <span className="ck-op">=</span> <span className="ck-kw">await</span> fetch(
    <span className="ck-str">`/api/users/${'{'}id{'}'}`</span>
  );
  <span className="ck-kw">return</span> res.<span className="ck-fn">json</span>();
{'}'}
<span className="ck-cursor">|</span></code></pre>
          </div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section className="features-section" id="features">
        <div className="section-label">Возможности</div>
        <h2 className="section-title">Всё что нужно для<br />совместной разработки</h2>
        <div className="features-grid">
          {FEATURES.map((f, i) => (
            <div className="feature-card" key={i}>
              <div className="feature-icon-wrap">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── HOW IT WORKS ─── */}
      <section className="steps-section">
        <div className="section-label">Как это работает</div>
        <h2 className="section-title">Четыре шага до<br />продуктивной сессии</h2>
        <div className="steps-grid">
          {STEPS.map((s, i) => (
            <div className="step-card" key={i}>
              <div className="step-num">{s.num}</div>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
              {i < STEPS.length - 1 && <div className="step-arrow">→</div>}
            </div>
          ))}
        </div>
      </section>

      {/* ─── TECH STACK ─── */}
      <section className="stack-section">
        <div className="section-label">Технологии</div>
        <h2 className="section-title">Современный стек</h2>
        <div className="stack-pills">
          {STACK.map((s, i) => (
            <div className="stack-pill" key={i} style={{ '--pill-color': s.color }}>{s.name}</div>
          ))}
        </div>
      </section>

      {/* ─── CTA BOTTOM ─── */}
      <section className="cta-section">
        <div className="hero-glow cta-glow" />
        <h2 className="cta-title">Готовы начать?</h2>
        <p className="cta-sub">Создайте комнату и пригласите коллег — это займёт меньше минуты.</p>
        <button className="btn-hero-primary" onClick={handleOpenPlatform}>
          Открыть платформу →
        </button>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="landing-footer">
        <span>⟨/⟩ CollabCode</span>
        <span>Совместное программирование с AI-ревьюером</span>
      </footer>

      {/* ─── AUTH MODALS ─── */}
      {authModal && (
        <AuthModal
          mode={authModal}
          onClose={handleAuthClose}
          onSwitch={() => setAuthModal(authModal === 'login' ? 'register' : 'login')}
          onToast={showToast}
        />
      )}

      {/* ─── PROFILE MODAL ─── */}
      {profileModal && currentUser && (
        <ProfileModal
          onClose={() => setProfileModal(false)}
          user={currentUser}
          onSuccess={(msg) => {
            setProfileModal(false);
            showToast(msg, 'success');
          }}
        />
      )}
    </div>
  );
}
