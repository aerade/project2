import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { getRoom } from '../services/api';
import { useWebSocket } from '../hooks/useWebSocket';
import CodeEditor from './CodeEditor';
import Sidebar from './Sidebar';
import Terminal from './Terminal';
import FileExplorer from './FileExplorer';
import '../styles/room.css';

/* Inline SVG Avatar */
function Avatar({ size = 28 }) {
  const id = Math.random().toString(36).slice(2);
  const clipId = `clip-rp-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id={clipId}><circle cx="14" cy="14" r="14" /></clipPath></defs>
      <g clipPath={`url(#${clipId})`}>
        <circle cx="14" cy="14" r="14" fill="#6B7280" />
        <ellipse cx="14" cy="9.5" rx="6" ry="5.5" fill="#374151" />
        <circle cx="14" cy="12" r="4.5" fill="#D1D5DB" />
        <circle cx="12.2" cy="11.5" r="0.9" fill="#1a1a2e" />
        <circle cx="15.8" cy="11.5" r="0.9" fill="#1a1a2e" />
        <circle cx="12.5" cy="11.2" r="0.3" fill="#fff" />
        <circle cx="16.1" cy="11.2" r="0.3" fill="#fff" />
        <path d="M12.5 13.4 Q14 14.6 15.5 13.4" stroke="#c0856a" strokeWidth="0.7" strokeLinecap="round" fill="none" />
        <path d="M3 30 Q7 21 14 20 Q21 21 25 30 Z" fill="#9CA3AF" />
      </g>
    </svg>
  );
}

export default function RoomPage() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const userName = searchParams.get('user') || localStorage.getItem('collabcode_user') || 'Аноним';
  const [roomInfo, setRoomInfo] = useState(null);
  const [showTerminal, setShowTerminal] = useState(false);
  const [showFiles, setShowFiles] = useState(true);
  const [sidebarTab, setSidebarTab] = useState('participants');
  const [isReviewing, setIsReviewing] = useState(false);
  const [copied, setCopied] = useState(false);

  const ws = useWebSocket(roomId, userName);

  useEffect(() => {
    getRoom(roomId).then(setRoomInfo).catch(() => {});
  }, [roomId]);

  const handleCodeChange = (newCode) => {
    ws.setCode(newCode);
    ws.sendCodeUpdate(newCode);
  };

  const handleRunCode = () => {
    if (ws.files.length === 0) {
      alert('Создайте файл перед запуском кода');
      return;
    }
    setShowTerminal(true);
    ws.setExecResult(null);
    ws.runCode(ws.code, ws.language);
  };

  const handleReview = async () => {
    setIsReviewing(true);
    setSidebarTab('ai');
    ws.requestAIReview(ws.code);
    setTimeout(() => setIsReviewing(false), 1000);
  };

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch((err) => {
      console.error('Failed to copy:', err);
      alert('Не удалось скопировать ссылку');
    });
  };

  const handleAiChat = (message, callback) => {
    ws.sendAiChat(message, callback);
  };

  const handleUndoEvent = (historyIndex) => {
    ws.undoToIndex(historyIndex);
  };

  return (
    <div className="room-page">
      <header className="room-header">
        <div className="room-header-left">
          <button className="btn-secondary back-btn" onClick={() => navigate('/rooms')}>
            ← Назад
          </button>
          <div className="room-title">
            <h2>{roomInfo?.name || `Комната #${roomId}`}</h2>
            <span className="lang-badge">{ws.language}</span>
            <span className={`status-dot ${ws.connected ? 'online' : 'offline'}`} />
            <span className="status-text">
              {ws.connected ? 'Подключено' : 'Отключено'}
            </span>
          </div>
        </div>
        <div className="room-header-right">
          <div className="header-avatars">
            {ws.participants.map((p, i) => (
              <div key={i} className="header-avatar-wrap" title={p.name}>
                <Avatar size={26} />
              </div>
            ))}
          </div>
          <button
            className="btn-secondary"
            onClick={() => setShowFiles(v => !v)}
            title="Файлы"
            style={{ padding: '6px 10px' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
          </button>
          <button className="btn-invite" onClick={handleCopyInvite}>
            {copied ? (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}>
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign:'middle',marginRight:4}}>
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
            )}
            {copied ? 'Скопировано!' : 'Пригласить'}
          </button>
          <button className="btn-primary" onClick={handleReview} disabled={isReviewing}>
            {isReviewing ? 'Анализ...' : 'AI Ревью'}
          </button>
          <button className="btn-success" onClick={handleRunCode}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style={{verticalAlign:'middle',marginRight:4}}>
              <polygon points="5 3 19 12 5 21 5 3"/>
            </svg>
            Запуск
          </button>
          <button className="btn-secondary" onClick={() => setShowTerminal(t => !t)}>
            Терминал
          </button>
        </div>
      </header>

      <div className="room-body">
        {showFiles && (
          <FileExplorer
            files={ws.files}
            activeFileId={ws.activeFileId}
            language={ws.language}
            onSwitchFile={ws.switchFile}
            onCreateFile={ws.createFile}
            onCreateFolder={ws.createFolder}
            onDeleteFile={ws.deleteFile}
            onRenameFile={ws.renameFile}
          />
        )}

        <div className="editor-area">
          {ws.files.length === 0 ? (
            <div className="editor-empty-state">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 16 }}>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <h3>Нет файлов для редактирования</h3>
              <p>Создайте файл в панели слева, чтобы начать писать код</p>
            </div>
          ) : (
            <CodeEditor
              code={ws.code}
              language={ws.language}
              onChange={handleCodeChange}
              cursors={ws.cursors}
              myId={ws.myId}
              onCursorChange={ws.sendCursorUpdate}
              aiReview={ws.aiReview}
            />
          )}
          {showTerminal && (
            <div className="terminal-panel">
              <div className="terminal-header">
                <span>Терминал</span>
                <button className="btn-close" onClick={() => setShowTerminal(false)}>×</button>
              </div>
              <Terminal result={ws.execResult} />
            </div>
          )}
        </div>

        <Sidebar
          tab={sidebarTab}
          onTabChange={setSidebarTab}
          participants={ws.participants}
          events={ws.events}
          aiReview={ws.aiReview}
          aiConflict={ws.aiConflict}
          myColor={ws.myColor}
          userName={userName}
          onAiChat={handleAiChat}
          onUndoEvent={handleUndoEvent}
        />
      </div>
    </div>
  );
}
