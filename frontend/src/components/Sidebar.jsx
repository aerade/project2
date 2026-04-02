import React, { useState, useRef, useEffect } from 'react';

const TABS = [
  { id: 'participants', label: 'Участники' },
  { id: 'events', label: 'События' },
  { id: 'ai', label: 'AI Ревью' },
];

/* Inline SVG Avatar */
function Avatar({ size = 32 }) {
  const id = Math.random().toString(36).slice(2);
  const clipId = `clip-sb-${id}`;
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

function AvatarOrPhoto({ avatarUrl, size = 32 }) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt="avatar"
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block' }}
      />
    );
  }
  return <Avatar size={size} />;
}

export default function Sidebar({ tab, onTabChange, participants, events, aiReview, aiConflict, myColor, userName, onAiChat, onUndoEvent }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-tabs">
        {TABS.map(t => (
          <button
            key={t.id}
            className={`sidebar-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => onTabChange(t.id)}
          >
            {t.label}
            {t.id === 'ai' && aiReview && <span className="tab-badge">!</span>}
          </button>
        ))}
      </div>

      <div className="sidebar-content">
        {tab === 'participants' && (
          <ParticipantsList participants={participants} userName={userName} />
        )}
        {tab === 'events' && (
          <EventsList events={events} onUndoEvent={onUndoEvent} />
        )}
        {tab === 'ai' && (
          <AIPanel review={aiReview} conflict={aiConflict} onAiChat={onAiChat} />
        )}
      </div>
    </aside>
  );
}

function ParticipantsList({ participants, userName }) {
  return (
    <div className="participants-list">
      <h3>Онлайн ({participants.length})</h3>
      {participants.length === 0 ? (
        <p className="sidebar-empty">Нет участников</p>
      ) : (
        <ul>
          {participants.map((p, i) => (
            <li key={i} className="participant-item">
              <div className="avatar-online-wrapper">
                <AvatarOrPhoto avatarUrl={p.avatar_url} size={32} />
                <div className="online-ring" />
              </div>
              <div className="participant-info">
                <span className="participant-name">
                  {p.name}
                  {p.name === userName && <span className="you-badge">(вы)</span>}
                </span>
                <span className="participant-cursor">
                  Строка {p.cursor?.line || 0}, Столбец {p.cursor?.col || 0}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Events are already grouped by backend, just format them */
function formatEvents(events) {
  return events.map(ev => {
    if (ev.type === 'edit') {
      const editCount = ev.edit_count || 1;
      return {
        ...ev,
        displayText: editCount > 1 ? `${editCount} правок` : 'изменил код',
      };
    }
    return ev;
  });
}

function EventsList({ events, onUndoEvent }) {
  const [viewingEvent, setViewingEvent] = useState(null);
  const formattedEvents = formatEvents([...events].reverse());

  const handleViewDetails = (ev) => {
    setViewingEvent(ev);
  };

  const handleUndoEvent = (ev) => {
    if (ev.history_index !== undefined && onUndoEvent) {
      onUndoEvent(ev.history_index);
    }
  };

  return (
    <div className="events-list">
      <h3>Лента событий ({formattedEvents.length})</h3>
      {formattedEvents.length === 0 ? (
        <p className="sidebar-empty">Нет событий</p>
      ) : (
        <ul>
          {formattedEvents.map((ev, i) => {
            if (ev.type === 'edit') {
              return (
                <li key={i} className="event-item event-edit">
                  <span className="event-icon">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                  </span>
                  <div className="event-content">
                    <span className="event-user">{ev.user}</span>
                    <span className="event-detail">{ev.displayText}</span>
                    <div className="event-actions-inline">
                      <button
                        className="event-action-btn-inline"
                        onClick={() => handleViewDetails(ev)}
                        title="Просмотр изменений"
                      >
                        👁
                      </button>
                      <button
                        className="event-action-btn-inline event-undo-btn"
                        onClick={() => handleUndoEvent(ev)}
                        title="Отменить"
                      >
                        ↶
                      </button>
                    </div>
                  </div>
                  <span className="event-time">
                    {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </li>
              );
            }

            return (
              <li key={i} className={`event-item event-${ev.type}`}>
                <span className="event-icon">
                  {ev.type === 'join' && (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>
                    </svg>
                  )}
                  {ev.type === 'leave' && (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                  )}
                  {ev.type === 'ai_review' && (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                    </svg>
                  )}
                </span>
                <div className="event-content">
                  <span className="event-user">{ev.user}</span>
                  <span className="event-detail">
                    {ev.type === 'join' && 'присоединился'}
                    {ev.type === 'leave' && 'вышел'}
                    {ev.type === 'ai_review' && 'провёл ревью'}
                  </span>
                </div>
                <span className="event-time">
                  {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {viewingEvent && (
        <div className="event-detail-modal" onClick={() => setViewingEvent(null)}>
          <div className="event-detail-content" onClick={e => e.stopPropagation()}>
            <div className="event-detail-header">
              <h4>Детали изменения</h4>
              <button className="event-detail-close" onClick={() => setViewingEvent(null)}>×</button>
            </div>
            <div className="event-detail-body">
              <div className="event-detail-info">
                <span><strong>Пользователь:</strong> {viewingEvent.user}</span>
                <span><strong>Время:</strong> {viewingEvent.timestamp 
                  ? new Date(viewingEvent.timestamp).toLocaleString('ru-RU')
                  : 'Неизвестно'}</span>
              </div>
              {viewingEvent.code_before && (
                <div className="event-detail-code">
                  <div className="event-code-label">Код до изменения:</div>
                  <pre className="event-code-preview">{viewingEvent.code_before.substring(0, 500)}{viewingEvent.code_before.length > 500 ? '...' : ''}</pre>
                </div>
              )}
              {viewingEvent.code_after && (
                <div className="event-detail-code">
                  <div className="event-code-label">Код после изменения:</div>
                  <pre className="event-code-preview">{viewingEvent.code_after.substring(0, 500)}{viewingEvent.code_after.length > 500 ? '...' : ''}</pre>
                </div>
              )}
            </div>
            <div className="event-detail-actions">
              <button className="btn-secondary" onClick={() => setViewingEvent(null)}>Закрыть</button>
              {viewingEvent.history_index !== undefined && (
                <button 
                  className="btn-primary"
                  onClick={() => {
                    handleUndoEvent(viewingEvent);
                    setViewingEvent(null);
                  }}
                >
                  Отменить это изменение
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AIPanel({ review, conflict, onAiChat }) {
  const [chatMessages, setChatMessages] = useState(() => {
    // Загрузка истории из localStorage
    const saved = localStorage.getItem('ai_chat_history');
    return saved ? JSON.parse(saved) : [];
  });
  const [chatInput, setChatInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const chatEndRef = useRef(null);

  // Сохранение истории в localStorage
  useEffect(() => {
    if (chatMessages.length > 0) {
      localStorage.setItem('ai_chat_history', JSON.stringify(chatMessages));
    }
  }, [chatMessages]);

  useEffect(() => {
    if (review) {
      setChatMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === 'ai' && last?.text === review) return prev;
        return [...prev, { role: 'ai', text: review, timestamp: Date.now() }];
      });
    }
  }, [review]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleCopy = (text, index) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    });
  };

  const handleClearHistory = () => {
    if (confirm('Очистить всю историю чата?')) {
      setChatMessages([]);
      localStorage.removeItem('ai_chat_history');
    }
  };

  const handleSend = () => {
    if (!chatInput.trim() || loading) return;
    const userMsg = chatInput.trim();
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg, timestamp: Date.now() }]);
    setChatInput('');
    setLoading(true);

    if (onAiChat) {
      onAiChat(userMsg, (response) => {
        setChatMessages(prev => [...prev, { role: 'ai', text: response, timestamp: Date.now() }]);
        setLoading(false);
      });
    } else {
      setChatMessages(prev => [...prev, { role: 'ai', text: 'Установите ANTHROPIC_API_KEY на сервере.', timestamp: Date.now() }]);
      setLoading(false);
    }
  };

  // Извлечение блоков кода из текста
  const extractCodeBlocks = (text) => {
    const codeBlockRegex = /```[\s\S]*?```/g;
    return text.match(codeBlockRegex) || [];
  };

  // Форматирование текста с выделением ошибок
  const formatAIText = (text) => {
    const lines = text.split('\n');
    return lines.map((line, index) => {
      // Проверяем, содержит ли строка критическую ошибку
      if (line.includes('🔴')) {
        return (
          <div key={index} className="ai-review-line ai-review-critical">
            {line}
          </div>
        );
      }
      // Проверяем, содержит ли строка предупреждение
      else if (line.includes('🟡')) {
        return (
          <div key={index} className="ai-review-line ai-review-warning">
            {line}
          </div>
        );
      }
      // Проверяем, содержит ли строка совет
      else if (line.includes('🟢')) {
        return (
          <div key={index} className="ai-review-line ai-review-info">
            {line}
          </div>
        );
      }
      // Обычная строка
      return (
        <div key={index} className="ai-review-line">
          {line}
        </div>
      );
    });
  };

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <h3>AI-ревьюер</h3>
        <div className="ai-status">
          <span className="ai-status-dot"></span>
          <span className="ai-status-text">Автоанализ активен</span>
        </div>
        {chatMessages.length > 0 && (
          <button className="ai-clear-history" onClick={handleClearHistory} title="Очистить историю">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        )}
      </div>
      <div className="ai-chat-area">
        {chatMessages.length === 0 ? (
          <div className="sidebar-empty">
            <p>Нажмите "AI Ревью" для анализа кода</p>
            <p className="hint">Или задайте вопрос ниже</p>
          </div>
        ) : (
          <div className="ai-chat-messages">
            {chatMessages.map((msg, i) => {
              const hasCode = extractCodeBlocks(msg.text).length > 0;
              return (
                <div key={i} className={`ai-chat-msg ai-chat-msg--${msg.role}`}>
                  <div className="ai-chat-msg-header">
                    <div className="ai-chat-msg-label">{msg.role === 'ai' ? 'AI' : 'Вы'}</div>
                    <button 
                      className="ai-copy-btn" 
                      onClick={() => handleCopy(msg.text, i)}
                      title="Копировать"
                    >
                      {copiedIndex === i ? (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                      ) : (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                      )}
                    </button>
                  </div>
                  <div className="ai-chat-msg-text">
                    {msg.role === 'ai' && (msg.text.includes('🔴') || msg.text.includes('🟡') || msg.text.includes('🟢')) 
                      ? formatAIText(msg.text) 
                      : msg.text}
                  </div>
                  {msg.timestamp && (
                    <div className="ai-chat-msg-time">
                      {new Date(msg.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  )}
                </div>
              );
            })}
            {loading && (
              <div className="ai-chat-msg ai-chat-msg--ai">
                <div className="ai-chat-msg-label">AI</div>
                <div className="ai-chat-msg-text ai-typing">Думаю...</div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      <div className="ai-chat-input-area">
        <input
          type="text"
          className="ai-chat-input"
          placeholder="Спросите AI о коде..."
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          disabled={loading}
        />
        <button
          className="ai-chat-send"
          onClick={handleSend}
          disabled={!chatInput.trim() || loading}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>

      {conflict && (
        <div className="ai-conflict-content">
          <h4>Разрешение конфликта</h4>
          <div className="ai-text">{conflict}</div>
        </div>
      )}
    </div>
  );
}
