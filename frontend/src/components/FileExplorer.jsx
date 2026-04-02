import React, { useState, useRef, useEffect } from 'react';

const LANG_EXTENSIONS = {
  python: '.py', javascript: '.js', typescript: '.ts', java: '.java',
  c: '.c', cpp: '.cpp', csharp: '.cs', go: '.go', rust: '.rs',
  ruby: '.rb', php: '.php', swift: '.swift', kotlin: '.kt',
  sql: '.sql', bash: '.sh', html: '.html', css: '.css',
};

const LANG_FROM_EXT = Object.fromEntries(
  Object.entries(LANG_EXTENSIONS).map(([lang, ext]) => [ext, lang])
);

function detectLanguage(filename) {
  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx === -1) return 'python';
  const ext = filename.slice(dotIdx);
  return LANG_FROM_EXT[ext] || 'python';
}

const FILE_ICON_COLORS = {
  python: '#3b82f6', javascript: '#f59e0b', typescript: '#6366f1',
  java: '#ef4444', c: '#06b6d4', cpp: '#8b5cf6', csharp: '#7c3aed',
  go: '#10b981', rust: '#f97316', ruby: '#ec4899', php: '#818cf8',
  swift: '#f43f5e', kotlin: '#a855f7', sql: '#14b8a6',
  bash: '#84cc16', html: '#fb923c', css: '#38bdf8',
};

function FileIcon({ language, size = 12 }) {
  const color = FILE_ICON_COLORS[language] || '#89b4fa';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function FolderIcon({ open, size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#f9e2af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      {open
        ? <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="rgba(249,226,175,0.15)" />
        : <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      }
    </svg>
  );
}

function buildTree(files) {
  const byId = {};
  const roots = [];
  files.forEach(f => { byId[f.id] = { ...f, children: [] }; });
  files.forEach(f => {
    if (f.parent_id && byId[f.parent_id]) {
      byId[f.parent_id].children.push(byId[f.id]);
    } else {
      roots.push(byId[f.id]);
    }
  });
  // Sort: folders first, then files
  const sort = arr => {
    arr.sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;
      return a.name.localeCompare(b.name);
    });
    arr.forEach(n => sort(n.children));
    return arr;
  };
  return sort(roots);
}

function TreeNode({
  node, activeFileId, depth, collapsed, onToggle,
  onSwitchFile, onDeleteFile, onRenameFile, onCreateFile, onCreateFolder,
  renamingId, renameValue, setRenamingId, setRenameValue, renameInputRef,
  language,
}) {
  const isFolder = node.type === 'folder';
  const isOpen = !collapsed[node.id];
  const isActive = node.id === activeFileId;

  const handleRename = (e) => {
    e.preventDefault();
    const name = renameValue.trim();
    if (name) onRenameFile(node.id, name);
    setRenamingId(null);
  };

  return (
    <>
      <div
        className={`file-item ${isActive ? 'active' : ''} ${isFolder ? 'is-folder' : ''}`}
        style={{ paddingLeft: 12 + depth * 14 }}
        onClick={() => isFolder ? onToggle(node.id) : (node.id !== activeFileId && onSwitchFile(node.id))}
      >
        {isFolder && (
          <span className="folder-chevron" style={{ marginRight: 2 }}>
            {isOpen ? '▾' : '▸'}
          </span>
        )}
        {isFolder ? <FolderIcon open={isOpen} size={12} /> : <FileIcon language={node.language} size={12} />}

        {renamingId === node.id ? (
          <form onSubmit={handleRename} style={{ flex: 1, display: 'flex' }} onClick={e => e.stopPropagation()}>
            <input
              ref={renameInputRef}
              className="file-rename-input"
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onBlur={handleRename}
              onKeyDown={e => e.key === 'Escape' && setRenamingId(null)}
            />
          </form>
        ) : (
          <span
            className="file-item-name"
            onDoubleClick={(e) => { e.stopPropagation(); setRenamingId(node.id); setRenameValue(node.name); }}
          >
            {node.name}
          </span>
        )}

        <div className="file-item-actions" onClick={e => e.stopPropagation()}>
          {isFolder && (
            <>
              <button className="file-action-btn" title="Новый файл" onClick={() => onCreateFile(null, language, node.id)}>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
                  <line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>
                </svg>
              </button>
              <button className="file-action-btn" title="Новая папка" onClick={() => onCreateFolder(node.id)}>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                  <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
                </svg>
              </button>
            </>
          )}
          <button
            className="file-action-btn"
            title="Переименовать"
            onClick={() => { setRenamingId(node.id); setRenameValue(node.name); }}
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button
            className="file-action-btn file-delete-btn"
            title="Удалить"
            onClick={() => onDeleteFile(node.id)}
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      </div>

      {isFolder && isOpen && node.children.map(child => (
        <TreeNode
          key={child.id}
          node={child}
          activeFileId={activeFileId}
          depth={depth + 1}
          collapsed={collapsed}
          onToggle={onToggle}
          onSwitchFile={onSwitchFile}
          onDeleteFile={onDeleteFile}
          onRenameFile={onRenameFile}
          onCreateFile={onCreateFile}
          onCreateFolder={onCreateFolder}
          renamingId={renamingId}
          renameValue={renameValue}
          setRenamingId={setRenamingId}
          setRenameValue={setRenameValue}
          renameInputRef={renameInputRef}
          language={language}
        />
      ))}
    </>
  );
}

export default function FileExplorer({
  files,
  activeFileId,
  onSwitchFile,
  onCreateFile,
  onCreateFolder,
  onDeleteFile,
  onRenameFile,
  language,
}) {
  const [collapsed, setCollapsed] = useState({});
  const [creating, setCreating] = useState(null); // { type: 'file'|'folder', parentId: '' }
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const createInputRef = useRef(null);
  const renameInputRef = useRef(null);

  useEffect(() => {
    if (creating) createInputRef.current?.focus();
  }, [creating]);

  useEffect(() => {
    if (renamingId) renameInputRef.current?.focus();
  }, [renamingId]);

  const toggleFolder = (id) => {
    setCollapsed(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreate = (e) => {
    e?.preventDefault();
    const name = newName.trim();
    if (!name) { setCreating(null); return; }
    if (creating.type === 'file') {
      const finalName = name.includes('.') ? name : name + (LANG_EXTENSIONS[language] || '.py');
      const lang = detectLanguage(finalName);
      onCreateFile(finalName, lang, creating.parentId || '');
    } else {
      onCreateFolder(name, creating.parentId || '');
    }
    setNewName('');
    setCreating(null);
  };

  const startCreateFile = (name, lang, parentId) => {
    if (name !== null) {
      // Called from folder button with fixed parentId
      setCreating({ type: 'file', parentId });
      setNewName('');
    } else {
      setCreating({ type: 'file', parentId: parentId || '' });
      setNewName('');
    }
  };

  const startCreateFolder = (parentId = '') => {
    setCreating({ type: 'folder', parentId });
    setNewName('');
  };

  const tree = buildTree(files);
  const placeholder = creating?.type === 'file'
    ? `file${LANG_EXTENSIONS[language] || '.py'}`
    : 'folder';

  return (
    <div className="file-explorer">
      <div className="file-explorer-header">
        <span className="file-explorer-title">Файлы</span>
        <div className="file-explorer-actions">
          <button className="file-add-btn" title="Новый файл" onClick={() => startCreateFile(null, language, '')}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>
            </svg>
          </button>
          <button className="file-add-btn" title="Новая папка" onClick={() => startCreateFolder('')}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="file-list">
        {tree.length === 0 && !creating && (
          <div className="file-empty-state">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 6 }}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
            <span>Нет файлов</span>
            <button className="file-empty-create" onClick={() => startCreateFile(null, language, '')}>+ Создать файл</button>
          </div>
        )}
        {tree.map(node => (
          <TreeNode
            key={node.id}
            node={node}
            activeFileId={activeFileId}
            depth={0}
            collapsed={collapsed}
            onToggle={toggleFolder}
            onSwitchFile={onSwitchFile}
            onDeleteFile={onDeleteFile}
            onRenameFile={onRenameFile}
            onCreateFile={startCreateFile}
            onCreateFolder={startCreateFolder}
            renamingId={renamingId}
            renameValue={renameValue}
            setRenamingId={setRenamingId}
            setRenameValue={setRenameValue}
            renameInputRef={renameInputRef}
            language={language}
          />
        ))}

        {creating && (
          <form onSubmit={handleCreate} className="file-create-form" style={{ paddingLeft: 12 + (creating.parentId ? 14 : 0) }}>
            {creating.type === 'folder'
              ? <FolderIcon open={false} size={12} />
              : <FileIcon language={language} size={12} />
            }
            <input
              ref={createInputRef}
              className="file-create-input"
              placeholder={placeholder}
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onBlur={handleCreate}
              onKeyDown={e => e.key === 'Escape' && setCreating(null)}
            />
          </form>
        )}
      </div>
    </div>
  );
}
