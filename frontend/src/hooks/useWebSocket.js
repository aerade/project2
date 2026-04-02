import { useEffect, useRef, useState, useCallback } from 'react';
import { WS_BASE_URL } from '../utils/config';

export function useWebSocket(roomId, userName) {
  const wsRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [code, setCode] = useState('');
  const [participants, setParticipants] = useState([]);
  const [events, setEvents] = useState([]);
  const [cursors, setCursors] = useState({});
  const [aiReview, setAiReview] = useState('');
  const [aiConflict, setAiConflict] = useState('');
  const [execResult, setExecResult] = useState(null);
  const [myId, setMyId] = useState('');
  const [myColor, setMyColor] = useState('#89b4fa');
  const [language, setLanguage] = useState('python');
  const [files, setFiles] = useState([]);
  const [activeFileId, setActiveFileId] = useState('');
  const codeRef = useRef('');
  const pendingCallbacks = useRef({});

  useEffect(() => {
    if (!roomId || !userName) return;

    let reconnectTimeout;
    let heartbeatInterval;
    let isManualClose = false;

    const connect = () => {
      try {
        const ws = new WebSocket(
          `${WS_BASE_URL}/ws/${roomId}?user_name=${encodeURIComponent(userName)}`
        );
        wsRef.current = ws;

        ws.onopen = () => {
          setConnected(true);
          console.log('WebSocket connected');
          
          // Heartbeat для поддержания соединения
          heartbeatInterval = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ping' }));
            }
          }, 25000); // Ping каждые 25 секунд
        };

        ws.onerror = (error) => {
          console.log('WebSocket error:', error);
        };

        ws.onclose = () => {
          setConnected(false);
          clearInterval(heartbeatInterval);
          console.log('WebSocket closed');
          
          // Автоматическое переподключение через 3 секунды
          if (!isManualClose) {
            console.log('Reconnecting in 3 seconds...');
            reconnectTimeout = setTimeout(connect, 3000);
          }
        };

        ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      switch (msg.type) {
        case 'init':
          setCode(msg.code);
          codeRef.current = msg.code;
          setParticipants(msg.participants);
          setEvents(msg.events || []);
          setMyId(msg.your_id);
          setMyColor(msg.your_color);
          setLanguage(msg.language);
          if (msg.files) setFiles(msg.files);
          if (msg.active_file_id) setActiveFileId(msg.active_file_id);
          break;

        case 'code_update':
          setCode(msg.code);
          codeRef.current = msg.code;
          if (msg.events) setEvents(msg.events);
          break;

        case 'cursor_update':
          setCursors(prev => ({
            ...prev,
            [msg.user_id]: {
              user: msg.user,
              color: msg.color,
              line: msg.line,
              col: msg.col,
              selection: msg.selection,
            },
          }));
          break;

        case 'user_joined':
          setParticipants(msg.participants);
          break;

        case 'user_left':
          setParticipants(msg.participants);
          break;

        case 'ai_review_result':
          setAiReview(msg.result);
          if (msg.events) setEvents(msg.events);
          break;

        case 'auto_ai_review':
          setAiReview(msg.result);
          if (msg.events) setEvents(msg.events);
          // Show notification badge
          break;

        case 'conflict_detected':
          setAiConflict(msg.message);
          // Could show a toast notification here
          break;

        case 'ai_conflict_result':
          setAiConflict(msg.result);
          break;

        case 'participants_update':
          setParticipants(msg.participants);
          break;

        case 'ai_chat_result':
          if (msg._callback_id && pendingCallbacks.current[msg._callback_id]) {
            pendingCallbacks.current[msg._callback_id](msg.result);
            delete pendingCallbacks.current[msg._callback_id];
          }
          break;

        case 'execution_result':
          setExecResult({ ...msg.result, user: msg.user });
          break;

        case 'file_created':
          if (msg.files !== undefined) setFiles(msg.files);
          if ('active_file_id' in msg) setActiveFileId(msg.active_file_id || '');
          if (msg.code !== undefined) {
            setCode(msg.code);
            codeRef.current = msg.code;
          }
          if (msg.language) setLanguage(msg.language);
          break;

        case 'folder_created':
        case 'file_renamed':
        case 'file_deleted':
          if (msg.files !== undefined) setFiles(msg.files);
          if ('active_file_id' in msg) setActiveFileId(msg.active_file_id || '');
          if (msg.code !== undefined) {
            setCode(msg.code);
            codeRef.current = msg.code;
          }
          if (msg.language) setLanguage(msg.language);
          break;

        case 'file_switched':
          setActiveFileId(msg.file_id);
          setCode(msg.code);
          codeRef.current = msg.code;
          setLanguage(msg.language);
          break;
      }
        };
      } catch (error) {
        console.error('Failed to create WebSocket:', error);
        if (!isManualClose) {
          reconnectTimeout = setTimeout(connect, 3000);
        }
      }
    };

    connect();

    return () => {
      isManualClose = true;
      clearTimeout(reconnectTimeout);
      clearInterval(heartbeatInterval);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomId, userName]);

  const sendCodeUpdate = useCallback((newCode) => {
    codeRef.current = newCode;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'code_update', code: newCode }));
    }
  }, []);

  const sendCursorUpdate = useCallback((line, col, selection) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'cursor_update', line, col, selection }));
    }
  }, []);

  const requestAIReview = useCallback((codeToReview) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'ai_review', code: codeToReview || codeRef.current }));
    }
  }, []);

  const requestConflictResolve = useCallback((original, changeA, changeB) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'ai_conflict',
        original,
        change_a: changeA,
        change_b: changeB,
      }));
    }
  }, []);

  const runCode = useCallback((codeToRun, lang) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'run_code',
        code: codeToRun || codeRef.current,
        language: lang,
      }));
    }
  }, []);

  const undo = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'undo' }));
    }
  }, []);

  const redo = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'redo' }));
    }
  }, []);

  const sendAiChat = useCallback((message, callback) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const callbackId = Date.now().toString();
      pendingCallbacks.current[callbackId] = callback;
      wsRef.current.send(JSON.stringify({
        type: 'ai_chat',
        message,
        code: codeRef.current,
        _callback_id: callbackId,
      }));
    }
  }, []);

  const createFile = useCallback((name, lang, parentId = '') => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'file_create', name, language: lang, parent_id: parentId }));
    }
  }, []);

  const createFolder = useCallback((name, parentId = '') => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'folder_create', name, parent_id: parentId }));
    }
  }, []);

  const deleteFile = useCallback((fileId) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'file_delete', file_id: fileId }));
    }
  }, []);

  const switchFile = useCallback((fileId) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'file_switch', file_id: fileId }));
    }
  }, []);

  const renameFile = useCallback((fileId, newName) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'file_rename', file_id: fileId, name: newName }));
    }
  }, []);

  const undoToIndex = useCallback((historyIndex) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'undo_to_index', history_index: historyIndex }));
    }
  }, []);

  return {
    connected,
    code,
    setCode,
    participants,
    events,
    cursors,
    aiReview,
    setAiReview,
    aiConflict,
    setAiConflict,
    execResult,
    setExecResult,
    myId,
    myColor,
    language,
    files,
    activeFileId,
    sendCodeUpdate,
    sendCursorUpdate,
    requestAIReview,
    requestConflictResolve,
    runCode,
    undo,
    redo,
    sendAiChat,
    createFile,
    createFolder,
    deleteFile,
    switchFile,
    renameFile,
    undoToIndex,
  };
}
