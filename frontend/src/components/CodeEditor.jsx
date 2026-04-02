import React, { useRef, useEffect, useCallback } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';

// Настройка для использования локальной версии Monaco Editor
loader.config({ monaco });

// Настройка web workers для Monaco Editor
window.MonacoEnvironment = {
  getWorker(_, label) {
    if (label === 'json') {
      return new Worker(new URL('monaco-editor/esm/vs/language/json/json.worker', import.meta.url), { type: 'module' });
    }
    if (label === 'css' || label === 'scss' || label === 'less') {
      return new Worker(new URL('monaco-editor/esm/vs/language/css/css.worker', import.meta.url), { type: 'module' });
    }
    if (label === 'html' || label === 'handlebars' || label === 'razor') {
      return new Worker(new URL('monaco-editor/esm/vs/language/html/html.worker', import.meta.url), { type: 'module' });
    }
    if (label === 'typescript' || label === 'javascript') {
      return new Worker(new URL('monaco-editor/esm/vs/language/typescript/ts.worker', import.meta.url), { type: 'module' });
    }
    return new Worker(new URL('monaco-editor/esm/vs/editor/editor.worker', import.meta.url), { type: 'module' });
  }
};

const LANGUAGE_MAP = {
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  csharp: 'csharp',
  go: 'go',
  rust: 'rust',
  ruby: 'ruby',
  php: 'php',
  swift: 'swift',
  kotlin: 'kotlin',
  sql: 'sql',
  bash: 'shell',
  html: 'html',
  css: 'css',
  mixed: 'plaintext',
};

export default function CodeEditor({ code, language, onChange, cursors, myId, onCursorChange, aiReview }) {
  const editorRef = useRef(null);
  const decorationsRef = useRef([]);
  const errorDecorationsRef = useRef([]);
  const isRemoteUpdate = useRef(false);

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;

    editor.onDidChangeCursorPosition((e) => {
      const pos = e.position;
      const selection = editor.getSelection();
      onCursorChange(pos.lineNumber, pos.column, {
        startLine: selection.startLineNumber,
        startCol: selection.startColumn,
        endLine: selection.endLineNumber,
        endCol: selection.endColumn,
      });
    });

    // Register completions for every supported language at once
    Object.entries(LANGUAGE_MAP).forEach(([, monacoLang]) => {
      if (monacoLang && monacoLang !== 'plaintext') {
        registerCompletions(monaco, monacoLang);
      }
    });
  };

  const handleChange = useCallback((value) => {
    if (isRemoteUpdate.current) return;
    onChange(value || '');
  }, [onChange]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const currentValue = editor.getValue();
    if (currentValue !== code) {
      isRemoteUpdate.current = true;
      const pos = editor.getPosition();
      editor.setValue(code);
      if (pos) editor.setPosition(pos);
      isRemoteUpdate.current = false;
    }
  }, [code]);

  // Parse line numbers from AI review and highlight errors
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !aiReview) return;

    const errorLines = [];
    const warningLines = [];
    
    // Parse line numbers from AI review text
    // Looking for patterns like "строка 5" or "line 5" or "(строка 5)"
    const lineRegex = /(?:строка|line)\s+(\d+)|(?:\(строка\s+(\d+)\))/gi;
    let match;
    
    while ((match = lineRegex.exec(aiReview)) !== null) {
      const lineNum = parseInt(match[1] || match[2]);
      if (lineNum > 0) {
        // Check if it's a critical error or warning
        const contextStart = Math.max(0, match.index - 50);
        const contextEnd = Math.min(aiReview.length, match.index + 100);
        const context = aiReview.substring(contextStart, contextEnd);
        
        if (context.includes('🔴')) {
          errorLines.push(lineNum);
        } else if (context.includes('🟡')) {
          warningLines.push(lineNum);
        }
      }
    }

    const errorDecorations = [];
    
    // Add error decorations
    errorLines.forEach(lineNum => {
      errorDecorations.push({
        range: {
          startLineNumber: lineNum,
          startColumn: 1,
          endLineNumber: lineNum,
          endColumn: 1000,
        },
        options: {
          isWholeLine: true,
          className: 'ai-error-line',
          glyphMarginClassName: 'ai-error-glyph',
          hoverMessage: { value: '🔴 Критическая ошибка - см. AI Ревью' },
        },
      });
    });
    
    // Add warning decorations
    warningLines.forEach(lineNum => {
      errorDecorations.push({
        range: {
          startLineNumber: lineNum,
          startColumn: 1,
          endLineNumber: lineNum,
          endColumn: 1000,
        },
        options: {
          isWholeLine: true,
          className: 'ai-warning-line',
          glyphMarginClassName: 'ai-warning-glyph',
          hoverMessage: { value: '🟡 Предупреждение - см. AI Ревью' },
        },
      });
    });

    errorDecorationsRef.current = editor.deltaDecorations(errorDecorationsRef.current, errorDecorations);
  }, [aiReview]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const newDecorations = [];

    Object.entries(cursors).forEach(([userId, cursor]) => {
      if (userId === myId) return;

      newDecorations.push({
        range: {
          startLineNumber: cursor.line,
          startColumn: cursor.col,
          endLineNumber: cursor.line,
          endColumn: cursor.col + 1,
        },
        options: {
          className: `remote-cursor`,
          beforeContentClassName: `remote-cursor-before`,
          hoverMessage: { value: cursor.user },
          stickiness: 1,
        },
      });

      if (cursor.selection && (
        cursor.selection.startLine !== cursor.selection.endLine ||
        cursor.selection.startCol !== cursor.selection.endCol
      )) {
        newDecorations.push({
          range: {
            startLineNumber: cursor.selection.startLine,
            startColumn: cursor.selection.startCol,
            endLineNumber: cursor.selection.endLine,
            endColumn: cursor.selection.endCol,
          },
          options: {
            className: 'remote-selection',
            stickiness: 1,
          },
        });
      }

      newDecorations.push({
        range: {
          startLineNumber: Math.max(1, cursor.line - 1),
          startColumn: 1,
          endLineNumber: Math.max(1, cursor.line - 1),
          endColumn: 1,
        },
        options: {
          after: {
            content: ` ${cursor.user}`,
            inlineClassName: 'remote-cursor-label',
          },
          stickiness: 1,
        },
      });
    });

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, newDecorations);
  }, [cursors, myId]);

  return (
    <div className="code-editor">
      <Editor
        height="100%"
        language={LANGUAGE_MAP[language] || 'python'}
        value={code}
        onChange={handleChange}
        onMount={handleMount}
        theme="vs-dark"
        options={{
          fontSize: 14,
          fontFamily: "'Cascadia Code', 'Fira Code', 'Consolas', monospace",
          fontLigatures: true,
          minimap: { enabled: true },
          lineNumbers: 'on',
          roundedSelection: true,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          wordWrap: 'on',
          padding: { top: 12 },
          cursorBlinking: 'smooth',
          smoothScrolling: true,
          bracketPairColorization: { enabled: true },
          // Autocomplete / IntelliSense
          quickSuggestions: {
            other: true,
            comments: true,
            strings: true,
          },
          quickSuggestionsDelay: 0,
          suggestOnTriggerCharacters: true,
          acceptSuggestionOnCommitCharacter: true,
          acceptSuggestionOnEnter: 'on',
          tabCompletion: 'on',
          wordBasedSuggestions: 'currentDocument',
          snippetSuggestions: 'top',
          suggest: {
            insertMode: 'replace',
            showKeywords: true,
            showSnippets: true,
            showClasses: true,
            showFunctions: true,
            showVariables: true,
            showModules: true,
            showWords: true,
            showValues: true,
            showConstants: true,
            showEnums: true,
            showEnumMembers: true,
            showEvents: true,
            showFields: true,
            showInterfaces: true,
            showMethods: true,
            showOperators: true,
            showProperties: true,
            showReferences: true,
            showStructs: true,
            showTypeParameters: true,
            preview: true,
            filterGraceful: true,
            localityBonus: true,
            shareSuggestSelections: true,
          },
          parameterHints: { enabled: true },
          inlineSuggest: { enabled: true },
        }}
      />
      <style>{`
        .remote-cursor {
          background: rgba(137, 180, 250, 0.25);
          border-left: 2px solid #89b4fa;
        }
        .remote-cursor-before {
          border-left: 2px solid #89b4fa;
        }
        .remote-selection {
          background: rgba(137, 180, 250, 0.12);
        }
        .remote-cursor-label {
          color: #89b4fa;
          font-size: 11px;
          font-weight: 600;
          background: rgba(137, 180, 250, 0.15);
          padding: 1px 6px;
          border-radius: 3px;
          margin-left: 4px;
        }
        
        /* AI Error Highlighting */
        .ai-error-line {
          background: rgba(243, 139, 168, 0.15) !important;
          border-left: 3px solid #f38ba8 !important;
        }
        .ai-error-glyph {
          background: #f38ba8;
          width: 4px !important;
          margin-left: 3px;
        }
        .ai-warning-line {
          background: rgba(249, 226, 175, 0.12) !important;
          border-left: 3px solid #f9e2af !important;
        }
        .ai-warning-glyph {
          background: #f9e2af;
          width: 4px !important;
          margin-left: 3px;
        }
      `}</style>
    </div>
  );
}

const LANG_KEYWORDS = {
  python: [
    'def', 'class', 'import', 'from', 'return', 'if', 'elif', 'else',
    'for', 'while', 'in', 'not', 'and', 'or', 'True', 'False', 'None',
    'try', 'except', 'finally', 'raise', 'with', 'as', 'pass', 'break',
    'continue', 'lambda', 'yield', 'async', 'await', 'global', 'nonlocal',
    'del', 'assert', 'is',
    // builtins
    'print', 'len', 'range', 'list', 'dict', 'set', 'tuple', 'str', 'int',
    'float', 'bool', 'type', 'isinstance', 'issubclass', 'enumerate', 'zip',
    'map', 'filter', 'open', 'input', 'super', 'self', 'property',
    'staticmethod', 'classmethod', 'abs', 'all', 'any', 'ascii', 'bin',
    'bytearray', 'bytes', 'callable', 'chr', 'compile', 'complex',
    'delattr', 'dir', 'divmod', 'eval', 'exec', 'format', 'frozenset',
    'getattr', 'globals', 'hasattr', 'hash', 'help', 'hex', 'id', 'iter',
    'max', 'min', 'next', 'object', 'oct', 'ord', 'pow', 'repr', 'reversed',
    'round', 'setattr', 'slice', 'sorted', 'sum', 'vars',
    // common methods
    'append', 'extend', 'insert', 'remove', 'pop', 'clear', 'index', 'count',
    'sort', 'reverse', 'copy', 'update', 'keys', 'values', 'items', 'get',
    'join', 'split', 'strip', 'lstrip', 'rstrip', 'replace', 'find', 'rfind',
    'startswith', 'endswith', 'upper', 'lower', 'capitalize', 'title', 'isdigit',
    'isalpha', 'isalnum', 'isspace', 'isupper', 'islower', 'encode', 'decode',
    'format_map', 'center', 'ljust', 'rjust', 'zfill', 'expandtabs',
    // stdlib modules
    'os', 'sys', 'json', 'math', 'random', 'datetime', 'time', 'collections',
    'itertools', 'functools', 'pathlib', 'typing', 'dataclasses', 'abc',
    're', 'io', 'logging', 'unittest', 'argparse', 'subprocess', 'threading',
    'multiprocessing', 'asyncio', 'socket', 'http', 'urllib', 'csv', 'sqlite3',
    'hashlib', 'secrets', 'pickle', 'copy', 'pprint', 'textwrap', 'enum',
    'contextlib', 'traceback', 'inspect', 'importlib', 'shutil', 'glob',
    'tempfile', 'struct', 'heapq', 'bisect', 'array', 'queue', 'weakref',
    // common patterns
    'os.path', 'os.path.join', 'os.path.exists', 'os.listdir', 'os.makedirs',
    'os.environ', 'sys.argv', 'sys.exit', 'sys.path', 'sys.stdin', 'sys.stdout',
    'json.dumps', 'json.loads', 'json.load', 'json.dump',
    'math.sqrt', 'math.ceil', 'math.floor', 'math.pi', 'math.log',
    'random.randint', 'random.choice', 'random.shuffle', 'random.random',
    'datetime.datetime', 'datetime.date', 'datetime.timedelta',
    'collections.defaultdict', 'collections.Counter', 'collections.OrderedDict',
    'collections.namedtuple', 'collections.deque',
    'itertools.chain', 'itertools.product', 'itertools.combinations',
    'itertools.permutations', 'itertools.groupby',
    'functools.reduce', 'functools.partial', 'functools.lru_cache', 'functools.wraps',
    'pathlib.Path', 'typing.List', 'typing.Dict', 'typing.Tuple', 'typing.Optional',
    'typing.Union', 'typing.Any', 'typing.Set', 'typing.Callable',
    'dataclasses.dataclass', 'dataclasses.field',
    'abc.ABC', 'abc.abstractmethod',
    // decorators
    'property', 'staticmethod', 'classmethod', 'dataclass', 'abstractmethod',
    'lru_cache', 'wraps', 'contextmanager',
    // exceptions
    'Exception', 'ValueError', 'TypeError', 'KeyError', 'IndexError',
    'AttributeError', 'RuntimeError', 'StopIteration', 'FileNotFoundError',
    'ImportError', 'NameError', 'OSError', 'IOError', 'ZeroDivisionError',
    'NotImplementedError', 'PermissionError', 'TimeoutError',
    // dunder methods
    '__init__', '__str__', '__repr__', '__len__', '__getitem__', '__setitem__',
    '__delitem__', '__iter__', '__next__', '__call__', '__enter__', '__exit__',
    '__eq__', '__ne__', '__lt__', '__gt__', '__le__', '__ge__', '__hash__',
    '__add__', '__sub__', '__mul__', '__truediv__', '__floordiv__', '__mod__',
    '__pow__', '__contains__', '__bool__', '__name__', '__main__', '__file__',
    '__doc__', '__dict__', '__class__', '__all__',
  ],
  javascript: [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for',
    'while', 'do', 'switch', 'case', 'break', 'continue', 'class', 'new',
    'import', 'export', 'default', 'from', 'async', 'await', 'try', 'catch',
    'finally', 'throw', 'typeof', 'instanceof', 'null', 'undefined', 'true',
    'false', 'this', 'super', 'extends', 'of', 'in', 'yield', 'void', 'delete',
    // globals
    'console', 'document', 'window', 'navigator', 'location', 'history',
    'localStorage', 'sessionStorage', 'performance', 'crypto',
    'Promise', 'Proxy', 'Reflect', 'Symbol', 'WeakMap', 'WeakSet', 'WeakRef',
    'globalThis', 'queueMicrotask', 'structuredClone',
    // constructors & objects
    'Array', 'Object', 'String', 'Number', 'Boolean', 'BigInt', 'Math',
    'Date', 'RegExp', 'Error', 'Map', 'Set', 'JSON', 'Intl', 'URL',
    'URLSearchParams', 'FormData', 'Headers', 'Request', 'Response',
    'ReadableStream', 'WritableStream', 'TextEncoder', 'TextDecoder',
    'AbortController', 'AbortSignal', 'Blob', 'File', 'FileReader',
    'ImageData', 'IntersectionObserver', 'MutationObserver', 'ResizeObserver',
    // timers
    'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval',
    'requestAnimationFrame', 'cancelAnimationFrame',
    // fetch & network
    'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource',
    // Array methods
    'push', 'pop', 'shift', 'unshift', 'splice', 'slice', 'concat',
    'join', 'reverse', 'sort', 'map', 'filter', 'reduce', 'reduceRight',
    'forEach', 'find', 'findIndex', 'findLast', 'findLastIndex',
    'every', 'some', 'includes', 'indexOf', 'lastIndexOf', 'flat', 'flatMap',
    'fill', 'copyWithin', 'entries', 'keys', 'values', 'at', 'with',
    'Array.from', 'Array.isArray', 'Array.of',
    // Object methods
    'Object.keys', 'Object.values', 'Object.entries', 'Object.assign',
    'Object.create', 'Object.defineProperty', 'Object.freeze',
    'Object.fromEntries', 'Object.getPrototypeOf', 'Object.hasOwn',
    // String methods
    'charAt', 'charCodeAt', 'codePointAt', 'split', 'trim', 'trimStart',
    'trimEnd', 'padStart', 'padEnd', 'repeat', 'replace', 'replaceAll',
    'startsWith', 'endsWith', 'includes', 'match', 'matchAll', 'search',
    'toLowerCase', 'toUpperCase', 'localeCompare', 'normalize',
    'substring', 'slice',
    // Number / Math
    'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'Number.isInteger',
    'Number.isNaN', 'Number.parseFloat', 'Number.parseInt',
    'Math.abs', 'Math.ceil', 'Math.floor', 'Math.round', 'Math.max',
    'Math.min', 'Math.pow', 'Math.sqrt', 'Math.random', 'Math.PI',
    'Math.log', 'Math.log2', 'Math.log10', 'Math.sign', 'Math.trunc',
    // JSON
    'JSON.parse', 'JSON.stringify',
    // Promise methods
    'Promise.all', 'Promise.allSettled', 'Promise.any', 'Promise.race',
    'Promise.resolve', 'Promise.reject',
    // console methods
    'console.log', 'console.error', 'console.warn', 'console.info',
    'console.debug', 'console.table', 'console.dir', 'console.time',
    'console.timeEnd', 'console.group', 'console.groupEnd', 'console.trace',
    // DOM
    'document.getElementById', 'document.querySelector', 'document.querySelectorAll',
    'document.createElement', 'document.createTextNode',
    'addEventListener', 'removeEventListener', 'dispatchEvent',
    'getAttribute', 'setAttribute', 'removeAttribute',
    'appendChild', 'removeChild', 'insertBefore', 'replaceChild', 'cloneNode',
    'classList', 'className', 'innerHTML', 'textContent', 'innerText',
    'style', 'dataset', 'parentNode', 'childNodes', 'children',
    'nextSibling', 'previousSibling', 'firstChild', 'lastChild',
    'getBoundingClientRect', 'scrollIntoView', 'focus', 'blur',
    // Events
    'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'TouchEvent',
    'FocusEvent', 'InputEvent', 'SubmitEvent',
    'preventDefault', 'stopPropagation', 'target', 'currentTarget',
  ],
  typescript: [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for',
    'while', 'async', 'await', 'class', 'interface', 'type', 'enum',
    'extends', 'implements', 'import', 'export', 'default', 'from',
    'try', 'catch', 'finally', 'throw', 'new', 'this', 'super',
    'string', 'number', 'boolean', 'void', 'null', 'undefined', 'never',
    'any', 'unknown', 'object', 'readonly', 'public', 'private', 'protected',
    'static', 'abstract', 'override', 'keyof', 'typeof', 'instanceof',
    'as', 'is', 'in', 'infer', 'declare', 'module', 'namespace', 'satisfies',
    // utility types
    'Promise', 'Array', 'Record', 'Partial', 'Required', 'Pick', 'Omit',
    'Readonly', 'NonNullable', 'ReturnType', 'Parameters', 'Awaited',
    'Exclude', 'Extract', 'InstanceType', 'ConstructorParameters',
    'ThisParameterType', 'OmitThisParameter', 'ThisType',
    'Uppercase', 'Lowercase', 'Capitalize', 'Uncapitalize',
    'Map', 'Set', 'WeakMap', 'WeakSet', 'ReadonlyArray', 'ReadonlyMap',
    // generics patterns
    'Iterable', 'Iterator', 'AsyncIterable', 'AsyncIterator',
    'PromiseLike', 'ArrayLike', 'PropertyKey',
  ],
  java: [
    'public', 'private', 'protected', 'class', 'interface', 'extends',
    'implements', 'new', 'return', 'if', 'else', 'for', 'while', 'do',
    'switch', 'case', 'break', 'continue', 'default', 'void', 'int',
    'String', 'boolean', 'long', 'double', 'float', 'char', 'byte', 'short',
    'static', 'final', 'abstract', 'try', 'catch', 'finally', 'throw',
    'throws', 'import', 'package', 'this', 'super', 'null', 'true', 'false',
    'instanceof', 'synchronized', 'volatile', 'transient', 'native',
    'enum', 'record', 'sealed', 'permits', 'var',
    // common classes
    'System', 'String', 'Integer', 'Long', 'Double', 'Float', 'Boolean',
    'Character', 'Byte', 'Short', 'Object', 'Class', 'Math', 'Thread',
    'Runnable', 'Callable', 'Future', 'Optional', 'Stream',
    // collections
    'ArrayList', 'LinkedList', 'HashMap', 'TreeMap', 'LinkedHashMap',
    'HashSet', 'TreeSet', 'LinkedHashSet', 'PriorityQueue', 'ArrayDeque',
    'Stack', 'Vector', 'Hashtable', 'Collections', 'Arrays',
    'List', 'Map', 'Set', 'Queue', 'Deque', 'Iterator', 'Iterable',
    // io
    'File', 'InputStream', 'OutputStream', 'Reader', 'Writer',
    'BufferedReader', 'BufferedWriter', 'FileReader', 'FileWriter',
    'PrintWriter', 'Scanner', 'StringBuilder', 'StringBuffer',
    // annotations
    'Override', 'Deprecated', 'SuppressWarnings', 'FunctionalInterface',
    'SafeVarargs', 'Nullable', 'NotNull',
    // common methods
    'System.out.println', 'System.out.print', 'System.err.println',
    'System.exit', 'System.currentTimeMillis', 'System.nanoTime',
    'toString', 'equals', 'hashCode', 'compareTo', 'clone',
    'length', 'size', 'isEmpty', 'contains', 'containsKey', 'containsValue',
    'add', 'remove', 'get', 'put', 'set', 'clear', 'toArray',
    'stream', 'collect', 'filter', 'map', 'reduce', 'forEach',
    'sorted', 'distinct', 'limit', 'skip', 'flatMap', 'peek',
    'Collectors.toList', 'Collectors.toMap', 'Collectors.toSet',
    'Collectors.groupingBy', 'Collectors.joining',
  ],
  c: [
    'int', 'char', 'float', 'double', 'long', 'short', 'unsigned', 'signed',
    'void', 'struct', 'union', 'enum', 'typedef', 'const', 'static', 'extern',
    'auto', 'register', 'volatile', 'return', 'if', 'else', 'for', 'while',
    'do', 'switch', 'case', 'break', 'continue', 'default', 'goto', 'sizeof',
    'restrict', 'inline', '_Bool', '_Complex', '_Imaginary',
    // stdio
    'printf', 'fprintf', 'sprintf', 'snprintf', 'scanf', 'fscanf', 'sscanf',
    'puts', 'fputs', 'gets', 'fgets', 'getchar', 'putchar', 'getc', 'putc',
    'fopen', 'fclose', 'fread', 'fwrite', 'fseek', 'ftell', 'rewind', 'feof',
    'fflush', 'ferror', 'perror', 'remove', 'rename', 'tmpfile', 'tmpnam',
    // stdlib
    'malloc', 'calloc', 'realloc', 'free', 'exit', 'abort', 'atexit',
    'atoi', 'atol', 'atof', 'strtol', 'strtod', 'strtoul',
    'rand', 'srand', 'abs', 'labs', 'div', 'ldiv',
    'qsort', 'bsearch', 'system', 'getenv',
    // string.h
    'strlen', 'strcpy', 'strncpy', 'strcat', 'strncat', 'strcmp', 'strncmp',
    'strchr', 'strrchr', 'strstr', 'strtok', 'strdup', 'strerror',
    'memcpy', 'memmove', 'memset', 'memcmp', 'memchr',
    // math.h
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2',
    'exp', 'log', 'log10', 'pow', 'sqrt', 'ceil', 'floor', 'fabs', 'fmod',
    // constants
    'NULL', 'EOF', 'stdin', 'stdout', 'stderr', 'BUFSIZ', 'FILENAME_MAX',
    'EXIT_SUCCESS', 'EXIT_FAILURE', 'RAND_MAX', 'INT_MAX', 'INT_MIN',
    'UINT_MAX', 'LONG_MAX', 'LONG_MIN', 'SIZE_MAX',
    // preprocessor
    'include', 'define', 'undef', 'ifdef', 'ifndef', 'endif', 'pragma',
    'error', 'warning', 'line', 'if', 'elif', 'else', 'defined',
    // types
    'size_t', 'ptrdiff_t', 'intptr_t', 'uintptr_t', 'wchar_t',
    'int8_t', 'int16_t', 'int32_t', 'int64_t',
    'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t',
    'bool', 'true', 'false',
  ],
  cpp: [
    'int', 'char', 'float', 'double', 'long', 'short', 'unsigned', 'bool',
    'void', 'struct', 'class', 'namespace', 'template', 'typename', 'auto',
    'const', 'constexpr', 'consteval', 'constinit', 'static', 'virtual',
    'override', 'final', 'explicit', 'inline', 'noexcept', 'decltype',
    'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break',
    'continue', 'new', 'delete', 'nullptr', 'true', 'false', 'this', 'using',
    'public', 'private', 'protected', 'friend', 'operator', 'sizeof',
    'alignof', 'alignas', 'static_assert', 'concept', 'requires',
    'try', 'catch', 'throw', 'co_await', 'co_yield', 'co_return',
    'mutable', 'volatile', 'extern', 'thread_local', 'register',
    // STL containers
    'vector', 'string', 'map', 'unordered_map', 'set', 'unordered_set',
    'multimap', 'multiset', 'list', 'forward_list', 'deque', 'stack',
    'queue', 'priority_queue', 'array', 'bitset', 'tuple', 'pair',
    'optional', 'variant', 'any', 'span',
    // STL algorithms
    'sort', 'find', 'count', 'accumulate', 'transform', 'copy', 'move',
    'remove', 'unique', 'reverse', 'rotate', 'shuffle', 'lower_bound',
    'upper_bound', 'binary_search', 'merge', 'min_element', 'max_element',
    'for_each', 'all_of', 'any_of', 'none_of', 'fill', 'generate',
    // IO
    'cout', 'cin', 'cerr', 'clog', 'endl', 'flush', 'getline',
    'ifstream', 'ofstream', 'fstream', 'stringstream', 'istringstream',
    // Smart pointers
    'shared_ptr', 'unique_ptr', 'weak_ptr', 'make_shared', 'make_unique',
    // Other
    'std', 'begin', 'end', 'size', 'empty', 'push_back', 'pop_back',
    'push_front', 'pop_front', 'emplace_back', 'emplace', 'insert',
    'erase', 'clear', 'resize', 'reserve', 'capacity', 'at', 'front', 'back',
    'data', 'substr', 'find', 'rfind', 'npos', 'to_string', 'stoi', 'stod',
    'swap', 'min', 'max', 'abs', 'pow', 'sqrt', 'ceil', 'floor',
    'chrono', 'thread', 'mutex', 'lock_guard', 'unique_lock',
    'condition_variable', 'atomic', 'future', 'promise', 'async',
    'function', 'bind', 'placeholders', 'ref', 'cref',
    'regex', 'smatch', 'regex_match', 'regex_search', 'regex_replace',
    'filesystem', 'path', 'exists', 'is_directory', 'create_directory',
  ],
  csharp: [
    'public', 'private', 'protected', 'internal', 'class', 'interface', 'struct',
    'enum', 'namespace', 'using', 'new', 'return', 'if', 'else', 'for', 'foreach',
    'while', 'do', 'switch', 'case', 'break', 'continue', 'default', 'void',
    'int', 'string', 'bool', 'long', 'double', 'float', 'char', 'byte', 'decimal',
    'static', 'readonly', 'const', 'abstract', 'virtual', 'override', 'sealed',
    'async', 'await', 'try', 'catch', 'finally', 'throw', 'var', 'dynamic',
    'null', 'true', 'false', 'this', 'base', 'typeof', 'is', 'as', 'in',
    'out', 'ref', 'params', 'object', 'event', 'delegate', 'where', 'yield',
    'partial', 'record', 'init', 'required', 'global', 'nameof', 'sizeof',
    // common types
    'List', 'Dictionary', 'HashSet', 'Queue', 'Stack', 'LinkedList',
    'SortedList', 'SortedDictionary', 'SortedSet', 'ConcurrentDictionary',
    'Task', 'ValueTask', 'Func', 'Action', 'Predicate',
    'IEnumerable', 'IList', 'IDictionary', 'ICollection', 'IDisposable',
    'IComparable', 'IEquatable', 'IAsyncDisposable',
    'Nullable', 'Tuple', 'KeyValuePair', 'Span', 'Memory', 'ReadOnlySpan',
    // common methods
    'Console.WriteLine', 'Console.ReadLine', 'Console.Write',
    'ToString', 'Equals', 'GetHashCode', 'GetType', 'CompareTo',
    'Add', 'Remove', 'Contains', 'Clear', 'Count', 'ToList', 'ToArray',
    'ToDictionary', 'Where', 'Select', 'SelectMany', 'OrderBy',
    'OrderByDescending', 'GroupBy', 'Any', 'All', 'First', 'FirstOrDefault',
    'Last', 'LastOrDefault', 'Single', 'SingleOrDefault', 'Skip', 'Take',
    'Distinct', 'Aggregate', 'Sum', 'Average', 'Min', 'Max',
    // String methods
    'String.IsNullOrEmpty', 'String.IsNullOrWhiteSpace', 'String.Format',
    'String.Join', 'String.Concat', 'String.Compare',
    'Substring', 'Contains', 'StartsWith', 'EndsWith', 'Replace',
    'Split', 'Trim', 'TrimStart', 'TrimEnd', 'ToUpper', 'ToLower',
    'IndexOf', 'LastIndexOf', 'Insert', 'Remove', 'PadLeft', 'PadRight',
    // LINQ
    'System.Linq', 'System.Collections.Generic', 'System.Threading.Tasks',
    'System.IO', 'System.Text', 'System.Net.Http',
    // async patterns
    'Task.Run', 'Task.WhenAll', 'Task.WhenAny', 'Task.Delay',
    'Task.FromResult', 'Task.CompletedTask', 'ConfigureAwait',
    // File IO
    'File.ReadAllText', 'File.WriteAllText', 'File.ReadAllLines',
    'File.Exists', 'Directory.Exists', 'Directory.CreateDirectory',
    'Path.Combine', 'Path.GetFileName', 'Path.GetExtension',
  ],
  go: [
    'func', 'package', 'import', 'return', 'if', 'else', 'for', 'range',
    'switch', 'case', 'break', 'continue', 'default', 'go', 'defer', 'select',
    'chan', 'map', 'struct', 'interface', 'type', 'var', 'const', 'fallthrough',
    'goto', 'iota',
    // builtins
    'make', 'new', 'append', 'len', 'cap', 'copy', 'delete', 'close',
    'panic', 'recover', 'print', 'println', 'complex', 'real', 'imag',
    // types
    'nil', 'true', 'false', 'int', 'int8', 'int16', 'int32', 'int64',
    'uint', 'uint8', 'uint16', 'uint32', 'uint64', 'uintptr',
    'float32', 'float64', 'complex64', 'complex128',
    'string', 'bool', 'byte', 'rune', 'error', 'any', 'comparable',
    // fmt
    'fmt.Println', 'fmt.Printf', 'fmt.Sprintf', 'fmt.Fprintf',
    'fmt.Errorf', 'fmt.Scan', 'fmt.Scanf', 'fmt.Sscanf',
    // errors
    'errors.New', 'errors.Is', 'errors.As', 'errors.Unwrap', 'errors.Join',
    // strings
    'strings.Contains', 'strings.HasPrefix', 'strings.HasSuffix',
    'strings.Join', 'strings.Split', 'strings.Replace', 'strings.Trim',
    'strings.ToUpper', 'strings.ToLower', 'strings.Index', 'strings.Count',
    'strings.Builder', 'strings.Reader', 'strings.NewReader',
    'strings.Map', 'strings.Repeat', 'strings.Fields', 'strings.TrimSpace',
    // strconv
    'strconv.Itoa', 'strconv.Atoi', 'strconv.FormatFloat', 'strconv.ParseFloat',
    'strconv.FormatInt', 'strconv.ParseInt', 'strconv.FormatBool',
    // sync
    'sync.WaitGroup', 'sync.Mutex', 'sync.RWMutex', 'sync.Once',
    'sync.Map', 'sync.Pool', 'sync.Cond',
    // io/os/context
    'os.Open', 'os.Create', 'os.ReadFile', 'os.WriteFile', 'os.Mkdir',
    'os.Remove', 'os.Exit', 'os.Args', 'os.Getenv', 'os.Setenv',
    'io.Reader', 'io.Writer', 'io.ReadAll', 'io.Copy',
    'bufio.Scanner', 'bufio.Reader', 'bufio.Writer',
    'context.Background', 'context.TODO', 'context.WithCancel',
    'context.WithTimeout', 'context.WithDeadline', 'context.WithValue',
    // time
    'time.Now', 'time.Sleep', 'time.Duration', 'time.Second', 'time.Minute',
    'time.Hour', 'time.After', 'time.Tick', 'time.NewTimer', 'time.NewTicker',
    // json
    'json.Marshal', 'json.Unmarshal', 'json.NewEncoder', 'json.NewDecoder',
    // http
    'http.Get', 'http.Post', 'http.ListenAndServe', 'http.HandleFunc',
    'http.NewRequest', 'http.Client', 'http.Server', 'http.Handler',
    'http.ResponseWriter', 'http.Request', 'http.StatusOK',
    // log
    'log.Println', 'log.Printf', 'log.Fatal', 'log.Fatalf',
    // sort/math
    'sort.Slice', 'sort.Ints', 'sort.Strings', 'sort.Sort',
    'math.Max', 'math.Min', 'math.Abs', 'math.Sqrt', 'math.Pow',
    'math.Floor', 'math.Ceil', 'math.Round',
    // testing
    'testing.T', 'testing.B', 't.Run', 't.Error', 't.Errorf', 't.Fatal',
  ],
  rust: [
    'fn', 'let', 'mut', 'const', 'static', 'struct', 'enum', 'impl', 'trait',
    'use', 'mod', 'pub', 'return', 'if', 'else', 'match', 'for', 'while',
    'loop', 'break', 'continue', 'in', 'where', 'self', 'Self', 'super',
    'crate', 'extern', 'unsafe', 'async', 'await', 'move', 'ref', 'type',
    'dyn', 'as', 'macro_rules',
    // values
    'true', 'false', 'None', 'Some', 'Ok', 'Err',
    // types
    'Box', 'Vec', 'String', 'str', 'i8', 'i16', 'i32', 'i64', 'i128', 'isize',
    'u8', 'u16', 'u32', 'u64', 'u128', 'usize', 'f32', 'f64', 'bool', 'char',
    'Option', 'Result', 'Rc', 'Arc', 'Cell', 'RefCell', 'Mutex', 'RwLock',
    'HashMap', 'HashSet', 'BTreeMap', 'BTreeSet', 'VecDeque', 'LinkedList',
    'BinaryHeap', 'Cow', 'Pin', 'PhantomData',
    // traits
    'Clone', 'Copy', 'Debug', 'Display', 'Default', 'PartialEq', 'Eq',
    'PartialOrd', 'Ord', 'Hash', 'Send', 'Sync', 'Sized', 'Drop',
    'Fn', 'FnMut', 'FnOnce', 'From', 'Into', 'TryFrom', 'TryInto',
    'Iterator', 'IntoIterator', 'AsRef', 'AsMut', 'Deref', 'DerefMut',
    'Add', 'Sub', 'Mul', 'Div', 'Rem', 'Neg', 'Index', 'IndexMut',
    'Serialize', 'Deserialize',
    // macros
    'println!', 'print!', 'eprintln!', 'eprint!', 'format!', 'write!',
    'writeln!', 'panic!', 'assert!', 'assert_eq!', 'assert_ne!',
    'debug_assert!', 'todo!', 'unimplemented!', 'unreachable!',
    'vec!', 'include_str!', 'include_bytes!', 'cfg!', 'env!',
    'dbg!', 'matches!',
    // derive
    'derive',
    // common methods
    'unwrap', 'expect', 'unwrap_or', 'unwrap_or_else', 'unwrap_or_default',
    'map', 'and_then', 'or_else', 'is_some', 'is_none', 'is_ok', 'is_err',
    'iter', 'into_iter', 'collect', 'filter', 'map', 'fold', 'for_each',
    'enumerate', 'zip', 'chain', 'flat_map', 'take', 'skip', 'any', 'all',
    'find', 'position', 'count', 'sum', 'product', 'min', 'max', 'cloned',
    'copied', 'peekable', 'rev', 'sorted',
    'push', 'pop', 'len', 'is_empty', 'contains', 'insert', 'remove',
    'get', 'get_mut', 'entry', 'or_insert', 'or_default',
    'to_string', 'to_owned', 'as_str', 'as_bytes', 'as_slice',
    'parse', 'trim', 'split', 'join', 'replace', 'starts_with', 'ends_with',
    'to_uppercase', 'to_lowercase', 'chars', 'bytes',
    'clone', 'into', 'from',
    // std modules
    'std::io', 'std::fs', 'std::collections', 'std::fmt', 'std::env',
    'std::path', 'std::thread', 'std::sync', 'std::time', 'std::net',
    'std::process', 'std::mem', 'std::ptr', 'std::cell', 'std::rc',
  ],
  ruby: [
    'def', 'class', 'module', 'require', 'require_relative', 'include', 'extend',
    'return', 'if', 'elsif', 'else', 'unless', 'end', 'then', 'do', 'begin',
    'rescue', 'ensure', 'raise', 'retry', 'for', 'while', 'until', 'loop',
    'break', 'next', 'redo', 'yield', 'lambda', 'proc', 'block_given?',
    'nil', 'true', 'false', 'self', 'super', 'defined?',
    'attr_accessor', 'attr_reader', 'attr_writer', 'initialize',
    'public', 'private', 'protected', 'alias', 'alias_method',
    'puts', 'print', 'p', 'pp', 'gets', 'chomp', 'chomp!',
    'each', 'each_with_index', 'each_with_object', 'map', 'collect',
    'select', 'reject', 'find', 'detect', 'reduce', 'inject',
    'flat_map', 'group_by', 'sort_by', 'min_by', 'max_by', 'count',
    'any?', 'all?', 'none?', 'empty?', 'include?', 'respond_to?',
    'is_a?', 'kind_of?', 'instance_of?', 'nil?', 'frozen?',
    'push', 'pop', 'shift', 'unshift', 'first', 'last',
    'length', 'size', 'count', 'flatten', 'compact', 'uniq', 'reverse',
    'freeze', 'dup', 'clone', 'tap', 'then', 'yield_self',
    'to_s', 'to_i', 'to_f', 'to_a', 'to_h', 'to_sym', 'to_proc',
    'new', 'send', 'method', 'respond_to?', 'class', 'superclass',
    'ancestors', 'methods', 'instance_methods',
    'File', 'IO', 'Dir', 'Kernel', 'Enumerable', 'Comparable',
    'Array', 'Hash', 'String', 'Integer', 'Float', 'Symbol', 'Range',
    'Regexp', 'Time', 'Date', 'DateTime', 'Struct', 'OpenStruct',
    'JSON', 'YAML', 'CSV', 'ERB', 'URI', 'Net', 'CGI',
    'Proc', 'Method', 'Thread', 'Mutex', 'Fiber', 'Enumerator',
    'StandardError', 'RuntimeError', 'ArgumentError', 'TypeError',
    'NameError', 'NoMethodError', 'ZeroDivisionError', 'IOError',
  ],
  php: [
    'echo', 'print', 'return', 'if', 'elseif', 'else', 'endif', 'for', 'foreach',
    'while', 'do', 'switch', 'case', 'break', 'continue', 'default', 'class',
    'interface', 'trait', 'extends', 'implements', 'new', 'function', 'public',
    'private', 'protected', 'static', 'abstract', 'final', 'namespace', 'use',
    'require', 'include', 'require_once', 'include_once', 'null', 'true', 'false',
    'match', 'enum', 'readonly', 'fn', 'yield', 'yield from', 'throw',
    'try', 'catch', 'finally', 'instanceof', 'clone', 'self', 'parent',
    'const', 'var', 'global', 'as', 'list', 'callable', 'iterable', 'mixed',
    // types
    'array', 'string', 'int', 'float', 'bool', 'void', 'never', 'object',
    // functions
    'isset', 'empty', 'unset', 'var_dump', 'print_r', 'var_export', 'die', 'exit',
    'strlen', 'strpos', 'strrpos', 'substr', 'str_replace', 'str_contains',
    'str_starts_with', 'str_ends_with', 'strtolower', 'strtoupper',
    'trim', 'ltrim', 'rtrim', 'explode', 'implode', 'sprintf', 'number_format',
    'str_pad', 'str_repeat', 'str_word_count', 'str_split', 'chunk_split',
    'nl2br', 'htmlspecialchars', 'htmlentities', 'strip_tags', 'addslashes',
    'urlencode', 'urldecode', 'base64_encode', 'base64_decode',
    'md5', 'sha1', 'hash', 'password_hash', 'password_verify',
    // arrays
    'array_push', 'array_pop', 'array_shift', 'array_unshift',
    'array_merge', 'array_combine', 'array_diff', 'array_intersect',
    'array_map', 'array_filter', 'array_reduce', 'array_walk',
    'array_keys', 'array_values', 'array_flip', 'array_reverse',
    'array_unique', 'array_slice', 'array_splice', 'array_search',
    'array_key_exists', 'in_array', 'count', 'sizeof',
    'sort', 'rsort', 'asort', 'arsort', 'ksort', 'krsort', 'usort',
    // json/file
    'json_encode', 'json_decode', 'file_get_contents', 'file_put_contents',
    'file_exists', 'is_file', 'is_dir', 'mkdir', 'rmdir', 'unlink',
    'fopen', 'fclose', 'fread', 'fwrite', 'fgets', 'feof',
    // other
    'date', 'time', 'strtotime', 'mktime', 'microtime',
    'intval', 'floatval', 'strval', 'boolval', 'settype', 'gettype',
    'is_array', 'is_string', 'is_int', 'is_float', 'is_bool', 'is_null',
    'is_numeric', 'is_callable', 'is_object',
    'class_exists', 'method_exists', 'property_exists', 'get_class',
    'preg_match', 'preg_match_all', 'preg_replace', 'preg_split',
    'header', 'session_start', 'setcookie',
  ],
  swift: [
    'func', 'var', 'let', 'class', 'struct', 'enum', 'protocol', 'extension',
    'import', 'return', 'if', 'else', 'guard', 'for', 'in', 'while', 'repeat',
    'switch', 'case', 'break', 'continue', 'fallthrough', 'default', 'throw',
    'throws', 'rethrows', 'try', 'catch', 'defer', 'init', 'deinit',
    'override', 'final', 'required', 'convenience', 'mutating', 'nonmutating',
    'public', 'private', 'internal', 'fileprivate', 'open', 'static', 'lazy',
    'weak', 'unowned', 'optional', 'nil', 'true', 'false', 'self', 'super',
    'some', 'any', 'where', 'associatedtype', 'typealias', 'subscript',
    'willSet', 'didSet', 'get', 'set', 'inout', 'operator', 'precedencegroup',
    'indirect', 'nonisolated', 'actor', 'async', 'await', 'Task', 'MainActor',
    // types
    'String', 'Int', 'Double', 'Float', 'Bool', 'Character', 'Void',
    'Int8', 'Int16', 'Int32', 'Int64', 'UInt', 'UInt8', 'UInt16',
    'Array', 'Dictionary', 'Set', 'Optional', 'Result', 'Never',
    'Codable', 'Encodable', 'Decodable', 'Hashable', 'Equatable', 'Comparable',
    'Identifiable', 'CustomStringConvertible', 'Error', 'LocalizedError',
    'Sequence', 'Collection', 'IteratorProtocol', 'RandomAccessCollection',
    'ClosedRange', 'Range', 'Substring', 'Data', 'URL', 'URLRequest',
    'URLSession', 'JSONEncoder', 'JSONDecoder', 'PropertyWrapper',
    'ObservableObject', 'Published', 'State', 'Binding', 'EnvironmentObject',
    // methods
    'print', 'debugPrint', 'dump', 'fatalError', 'precondition', 'assert',
    'map', 'filter', 'reduce', 'compactMap', 'flatMap', 'sorted', 'reversed',
    'forEach', 'contains', 'first', 'last', 'count', 'isEmpty',
    'append', 'insert', 'remove', 'removeAll', 'enumerated', 'zip',
    'min', 'max', 'prefix', 'suffix', 'dropFirst', 'dropLast',
    'joined', 'split', 'components', 'hasPrefix', 'hasSuffix',
    'lowercased', 'uppercased', 'capitalized', 'trimmingCharacters',
    'replacingOccurrences', 'contains', 'range',
    'DispatchQueue', 'DispatchGroup', 'DispatchSemaphore',
    'NotificationCenter', 'UserDefaults', 'FileManager', 'Bundle',
  ],
  kotlin: [
    'fun', 'val', 'var', 'class', 'object', 'interface', 'data', 'sealed',
    'abstract', 'open', 'override', 'final', 'return', 'if', 'else', 'when',
    'for', 'while', 'do', 'break', 'continue', 'in', 'is', 'as', 'try',
    'catch', 'finally', 'throw', 'import', 'package', 'companion', 'this',
    'super', 'null', 'true', 'false', 'by', 'get', 'set', 'constructor',
    'init', 'lateinit', 'lazy', 'inline', 'reified', 'suspend', 'typealias',
    'where', 'out', 'inner', 'enum', 'annotation', 'crossinline', 'noinline',
    'tailrec', 'operator', 'infix', 'external', 'const', 'vararg',
    // types
    'String', 'Int', 'Long', 'Double', 'Float', 'Boolean', 'Char', 'Byte',
    'Short', 'Unit', 'Nothing', 'Any', 'Number',
    'List', 'MutableList', 'Map', 'MutableMap', 'Set', 'MutableSet',
    'ArrayList', 'HashMap', 'HashSet', 'LinkedHashMap', 'LinkedHashSet',
    'Array', 'IntArray', 'LongArray', 'DoubleArray', 'BooleanArray',
    'Pair', 'Triple', 'Sequence', 'Iterable', 'Iterator',
    'Comparable', 'Serializable', 'Cloneable', 'Throwable', 'Exception',
    'Result', 'Lazy', 'Regex', 'MatchResult',
    // functions
    'println', 'print', 'readLine', 'readln', 'require', 'check',
    'error', 'TODO', 'assert',
    // scope functions
    'let', 'apply', 'also', 'run', 'with', 'takeIf', 'takeUnless',
    // collection operations
    'listOf', 'mutableListOf', 'mapOf', 'mutableMapOf', 'setOf', 'mutableSetOf',
    'arrayOf', 'intArrayOf', 'emptyList', 'emptyMap', 'emptySet',
    'filter', 'map', 'flatMap', 'forEach', 'forEachIndexed',
    'find', 'first', 'firstOrNull', 'last', 'lastOrNull', 'single',
    'any', 'all', 'none', 'count', 'sum', 'average', 'min', 'max',
    'minBy', 'maxBy', 'minOf', 'maxOf', 'sumOf',
    'sorted', 'sortedBy', 'sortedDescending', 'reversed',
    'distinct', 'distinctBy', 'groupBy', 'associate', 'associateBy',
    'partition', 'zip', 'unzip', 'windowed', 'chunked',
    'joinToString', 'toList', 'toMutableList', 'toSet', 'toMap',
    'contains', 'indexOf', 'lastIndexOf', 'isEmpty', 'isNotEmpty',
    'add', 'remove', 'clear', 'size', 'get', 'put',
    // string
    'length', 'substring', 'trim', 'split', 'replace', 'lowercase', 'uppercase',
    'startsWith', 'endsWith', 'contains', 'toInt', 'toLong', 'toDouble',
    'toBoolean', 'toCharArray', 'repeat', 'padStart', 'padEnd',
    // coroutines
    'launch', 'async', 'runBlocking', 'coroutineScope', 'supervisorScope',
    'withContext', 'Dispatchers', 'delay', 'flow', 'collect', 'emit',
    'StateFlow', 'SharedFlow', 'MutableStateFlow', 'MutableSharedFlow',
    'Channel', 'produce', 'actor', 'select',
    'CoroutineScope', 'GlobalScope', 'Job', 'Deferred',
  ],
  sql: [
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
    'DELETE', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'VIEW', 'DATABASE',
    'SCHEMA', 'TRIGGER', 'PROCEDURE', 'FUNCTION', 'SEQUENCE',
    'JOIN', 'INNER', 'LEFT', 'RIGHT', 'OUTER', 'FULL', 'CROSS', 'NATURAL',
    'ON', 'USING', 'AS', 'LATERAL',
    'GROUP', 'BY', 'ORDER', 'ASC', 'DESC', 'HAVING', 'LIMIT', 'OFFSET',
    'FETCH', 'FIRST', 'NEXT', 'ROWS', 'ONLY', 'PERCENT', 'WITH', 'TIES',
    'DISTINCT', 'ALL', 'TOP', 'UNION', 'INTERSECT', 'EXCEPT', 'MINUS',
    // aggregates
    'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ARRAY_AGG', 'STRING_AGG',
    'GROUP_CONCAT', 'LISTAGG', 'MEDIAN', 'PERCENTILE_CONT',
    // operators
    'AND', 'OR', 'NOT', 'IN', 'LIKE', 'ILIKE', 'BETWEEN', 'IS', 'NULL',
    'EXISTS', 'ANY', 'SOME', 'ALL', 'COALESCE', 'NULLIF', 'GREATEST', 'LEAST',
    'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
    // constraints
    'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'UNIQUE', 'CHECK', 'DEFAULT',
    'NOT NULL', 'AUTO_INCREMENT', 'SERIAL', 'IDENTITY', 'GENERATED',
    'CASCADE', 'RESTRICT', 'SET NULL', 'SET DEFAULT', 'NO ACTION',
    'CONSTRAINT', 'ADD', 'MODIFY', 'RENAME', 'COLUMN', 'TO',
    // types
    'INTEGER', 'INT', 'BIGINT', 'SMALLINT', 'TINYINT', 'NUMERIC', 'DECIMAL',
    'FLOAT', 'REAL', 'DOUBLE', 'PRECISION',
    'VARCHAR', 'CHAR', 'TEXT', 'NVARCHAR', 'NCHAR', 'CLOB', 'BLOB',
    'BOOLEAN', 'BIT', 'DATE', 'TIME', 'TIMESTAMP', 'DATETIME', 'INTERVAL',
    'UUID', 'JSON', 'JSONB', 'XML', 'ARRAY', 'ENUM',
    // window functions
    'OVER', 'PARTITION', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE',
    'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE', 'NTH_VALUE',
    'ROWS', 'RANGE', 'UNBOUNDED', 'PRECEDING', 'FOLLOWING', 'CURRENT ROW',
    // string functions
    'CONCAT', 'SUBSTRING', 'SUBSTR', 'LENGTH', 'CHAR_LENGTH', 'UPPER', 'LOWER',
    'TRIM', 'LTRIM', 'RTRIM', 'REPLACE', 'REVERSE', 'LEFT', 'RIGHT',
    'LPAD', 'RPAD', 'POSITION', 'LOCATE', 'INSTR', 'TRANSLATE',
    'REGEXP_LIKE', 'REGEXP_REPLACE', 'REGEXP_SUBSTR',
    // date functions
    'NOW', 'CURRENT_DATE', 'CURRENT_TIME', 'CURRENT_TIMESTAMP',
    'EXTRACT', 'YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND',
    'DATE_ADD', 'DATE_SUB', 'DATEDIFF', 'DATE_TRUNC', 'DATE_PART',
    'TO_DATE', 'TO_CHAR', 'TO_NUMBER', 'CAST', 'CONVERT',
    // other
    'EXPLAIN', 'ANALYZE', 'VACUUM', 'GRANT', 'REVOKE', 'COMMIT', 'ROLLBACK',
    'SAVEPOINT', 'BEGIN', 'TRANSACTION', 'LOCK', 'TRUNCATE',
    'IF EXISTS', 'IF NOT EXISTS', 'TEMPORARY', 'TEMP', 'RETURNING',
    'UPSERT', 'MERGE', 'ON CONFLICT', 'DO UPDATE', 'DO NOTHING',
    'WITH RECURSIVE', 'MATERIALIZED', 'LATERAL',
  ],
  shell: [
    'echo', 'exit', 'return', 'if', 'then', 'else', 'elif', 'fi', 'for',
    'in', 'do', 'done', 'while', 'until', 'case', 'esac', 'function', 'local',
    'export', 'readonly', 'unset', 'source', 'eval', 'exec',
    'set', 'shift', 'getopts', 'trap', 'wait', 'jobs', 'bg', 'fg',
    'true', 'false', 'test', 'declare', 'typeset', 'let',
    // file ops
    'cd', 'ls', 'pwd', 'mkdir', 'rmdir', 'rm', 'cp', 'mv', 'ln',
    'touch', 'cat', 'less', 'more', 'head', 'tail', 'tac',
    'find', 'locate', 'which', 'whereis', 'type', 'file',
    'chmod', 'chown', 'chgrp', 'umask', 'stat',
    // text processing
    'grep', 'egrep', 'fgrep', 'sed', 'awk', 'cut', 'paste', 'tr',
    'sort', 'uniq', 'wc', 'diff', 'comm', 'tee',
    'xargs', 'yes', 'seq', 'shuf', 'fmt', 'column', 'pr',
    'strings', 'od', 'hexdump', 'xxd',
    // system
    'ps', 'kill', 'killall', 'top', 'htop', 'uptime', 'who', 'w',
    'uname', 'hostname', 'id', 'whoami', 'groups', 'su', 'sudo',
    'df', 'du', 'free', 'mount', 'umount', 'lsblk', 'fdisk',
    'systemctl', 'service', 'journalctl',
    // network
    'curl', 'wget', 'ssh', 'scp', 'rsync', 'sftp', 'ftp',
    'ping', 'traceroute', 'netstat', 'ss', 'ip', 'ifconfig',
    'nslookup', 'dig', 'host', 'nmap', 'nc', 'telnet',
    // archive
    'tar', 'gzip', 'gunzip', 'bzip2', 'xz', 'zip', 'unzip',
    // env
    'date', 'cal', 'sleep', 'read', 'printf', 'basename', 'dirname',
    'realpath', 'readlink', 'mktemp', 'env', 'printenv',
    'alias', 'unalias', 'history', 'fc',
    // package
    'apt', 'apt-get', 'yum', 'dnf', 'pacman', 'brew', 'snap', 'flatpak',
    'pip', 'npm', 'yarn', 'pnpm', 'cargo', 'go', 'gem', 'composer',
    // dev tools
    'git', 'docker', 'docker-compose', 'make', 'cmake', 'gcc', 'g++',
    'python', 'python3', 'node', 'java', 'javac', 'ruby', 'perl',
    'jq', 'yq', 'envsubst', 'watch', 'nohup', 'screen', 'tmux',
  ],
  html: [
    'html', 'head', 'body', 'div', 'span', 'p', 'a', 'img', 'ul', 'ol', 'li',
    'table', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'caption', 'colgroup',
    'form', 'input', 'button', 'select', 'option', 'optgroup', 'textarea',
    'label', 'fieldset', 'legend', 'datalist', 'output', 'progress', 'meter',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'hr', 'pre', 'code', 'blockquote',
    'nav', 'header', 'footer', 'main', 'section', 'article', 'aside', 'figure',
    'figcaption', 'details', 'summary', 'dialog', 'template', 'slot',
    'script', 'style', 'link', 'meta', 'title', 'base', 'noscript',
    'iframe', 'embed', 'object', 'param', 'picture', 'source',
    'canvas', 'svg', 'video', 'audio', 'track', 'map', 'area',
    'abbr', 'address', 'b', 'bdi', 'bdo', 'cite', 'del', 'dfn', 'em',
    'i', 'ins', 'kbd', 'mark', 'q', 'rp', 'rt', 'ruby', 's', 'samp',
    'small', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr',
    // attributes
    'class', 'id', 'style', 'href', 'src', 'alt', 'title', 'lang', 'dir',
    'type', 'name', 'value', 'placeholder', 'disabled', 'required', 'readonly',
    'checked', 'selected', 'multiple', 'autofocus', 'autocomplete',
    'action', 'method', 'enctype', 'target', 'rel', 'media',
    'width', 'height', 'loading', 'decoding', 'fetchpriority',
    'role', 'aria-label', 'aria-labelledby', 'aria-describedby',
    'aria-hidden', 'aria-live', 'aria-expanded', 'aria-controls',
    'tabindex', 'contenteditable', 'draggable', 'spellcheck',
    'data-', 'hidden', 'inert', 'popover', 'popovertarget',
    // events
    'onclick', 'onchange', 'oninput', 'onsubmit', 'onload', 'onerror',
    'onkeydown', 'onkeyup', 'onkeypress', 'onfocus', 'onblur',
    'onmouseover', 'onmouseout', 'onmousedown', 'onmouseup', 'onmousemove',
    'onscroll', 'onresize', 'ontouchstart', 'ontouchend', 'ontouchmove',
    'ondragstart', 'ondragend', 'ondragover', 'ondrop',
    // meta
    'charset', 'viewport', 'content', 'http-equiv', 'property',
    'og:title', 'og:description', 'og:image', 'og:url', 'og:type',
    'description', 'keywords', 'author', 'robots',
    'icon', 'shortcut', 'apple-touch-icon', 'manifest',
    'async', 'defer', 'crossorigin', 'integrity', 'nomodule',
    'preload', 'prefetch', 'preconnect', 'dns-prefetch',
  ],
  css: [
    'display', 'position', 'top', 'right', 'bottom', 'left', 'float', 'clear',
    'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-width', 'border-style', 'border-color', 'border-radius',
    'border-top-left-radius', 'border-top-right-radius',
    'border-bottom-left-radius', 'border-bottom-right-radius',
    'outline', 'outline-width', 'outline-style', 'outline-color', 'outline-offset',
    'background', 'background-color', 'background-image', 'background-size',
    'background-position', 'background-repeat', 'background-attachment',
    'background-clip', 'background-origin', 'background-blend-mode',
    'color', 'opacity', 'visibility', 'overflow', 'overflow-x', 'overflow-y',
    'z-index', 'cursor', 'pointer-events', 'user-select',
    // typography
    'font', 'font-family', 'font-size', 'font-weight', 'font-style',
    'font-variant', 'font-stretch', 'font-display',
    'line-height', 'letter-spacing', 'word-spacing', 'word-break', 'word-wrap',
    'text-align', 'text-decoration', 'text-transform', 'text-indent',
    'text-shadow', 'text-overflow', 'white-space', 'overflow-wrap',
    'vertical-align', 'direction', 'writing-mode',
    'list-style', 'list-style-type', 'list-style-position', 'list-style-image',
    // flexbox
    'flex', 'flex-direction', 'flex-wrap', 'flex-flow', 'flex-grow',
    'flex-shrink', 'flex-basis', 'justify-content', 'align-items',
    'align-self', 'align-content', 'order', 'gap', 'row-gap', 'column-gap',
    'place-content', 'place-items', 'place-self',
    // grid
    'grid', 'grid-template', 'grid-template-columns', 'grid-template-rows',
    'grid-template-areas', 'grid-column', 'grid-row', 'grid-area',
    'grid-column-start', 'grid-column-end', 'grid-row-start', 'grid-row-end',
    'grid-auto-columns', 'grid-auto-rows', 'grid-auto-flow',
    'repeat', 'minmax', 'auto-fill', 'auto-fit', 'fr',
    // transforms & animations
    'transform', 'transform-origin', 'translate', 'rotate', 'scale',
    'skew', 'perspective', 'transform-style', 'backface-visibility',
    'transition', 'transition-property', 'transition-duration',
    'transition-timing-function', 'transition-delay',
    'animation', 'animation-name', 'animation-duration',
    'animation-timing-function', 'animation-delay', 'animation-iteration-count',
    'animation-direction', 'animation-fill-mode', 'animation-play-state',
    '@keyframes', '@media', '@import', '@font-face', '@supports',
    '@container', '@layer', '@property', '@scope',
    // visual effects
    'box-shadow', 'filter', 'backdrop-filter', 'mix-blend-mode',
    'clip-path', 'mask', 'mask-image', 'object-fit', 'object-position',
    'aspect-ratio', 'contain', 'content-visibility',
    // modern
    'scroll-behavior', 'scroll-snap-type', 'scroll-snap-align',
    'overscroll-behavior', 'touch-action', 'will-change',
    'accent-color', 'caret-color', 'color-scheme',
    'container-type', 'container-name',
    // values
    'none', 'block', 'inline', 'inline-block', 'flex', 'grid', 'contents',
    'absolute', 'relative', 'fixed', 'sticky', 'static',
    'center', 'space-between', 'space-around', 'space-evenly',
    'stretch', 'baseline', 'start', 'end', 'flex-start', 'flex-end',
    'inherit', 'initial', 'unset', 'revert', 'revert-layer',
    'auto', 'normal', 'nowrap', 'wrap', 'wrap-reverse',
    'ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear',
    'cubic-bezier', 'steps',
    'var()', 'calc()', 'min()', 'max()', 'clamp()', 'env()',
    'rgb()', 'rgba()', 'hsl()', 'hsla()', 'oklch()', 'oklab()',
    'linear-gradient()', 'radial-gradient()', 'conic-gradient()',
    'url()', 'attr()', 'counter()', 'counters()',
    // pseudo
    ':hover', ':focus', ':focus-visible', ':focus-within', ':active',
    ':visited', ':link', ':checked', ':disabled', ':enabled',
    ':first-child', ':last-child', ':nth-child()', ':nth-last-child()',
    ':first-of-type', ':last-of-type', ':nth-of-type()', ':only-child',
    ':not()', ':is()', ':where()', ':has()', ':empty', ':root',
    '::before', '::after', '::first-line', '::first-letter',
    '::placeholder', '::selection', '::marker', '::backdrop',
  ],
};

const LANG_SNIPPETS = {
  python: [
    { label: 'def', detail: 'Function definition', snippet: 'def ${1:name}(${2:args}):\n    ${3:pass}' },
    { label: 'class', detail: 'Class definition', snippet: 'class ${1:Name}:\n    def __init__(self):\n        ${2:pass}' },
    { label: 'for', detail: 'For loop', snippet: 'for ${1:item} in ${2:iterable}:\n    ${3:pass}' },
    { label: 'while', detail: 'While loop', snippet: 'while ${1:condition}:\n    ${2:pass}' },
    { label: 'if', detail: 'If statement', snippet: 'if ${1:condition}:\n    ${2:pass}' },
    { label: 'ifelse', detail: 'If/else', snippet: 'if ${1:condition}:\n    ${2:pass}\nelse:\n    ${3:pass}' },
    { label: 'try', detail: 'Try/except', snippet: 'try:\n    ${1:pass}\nexcept ${2:Exception} as ${3:e}:\n    ${4:pass}' },
    { label: 'with', detail: 'Context manager', snippet: 'with ${1:expression} as ${2:name}:\n    ${3:pass}' },
    { label: 'from', detail: 'From import', snippet: 'from ${1:module} import ${2:name}' },
    { label: 'lambda', detail: 'Lambda function', snippet: 'lambda ${1:args}: ${2:expression}' },
    { label: 'listcomp', detail: 'List comprehension', snippet: '[${1:expr} for ${2:item} in ${3:iterable}]' },
    { label: 'print', detail: 'Print statement', snippet: 'print(${1:value})' },
    { label: 'main', detail: 'Main block', snippet: 'if __name__ == "__main__":\n    ${1:main()}' },
  ],
  javascript: [
    { label: 'function', detail: 'Function declaration', snippet: 'function ${1:name}(${2:args}) {\n    ${3}\n}' },
    { label: 'arrow', detail: 'Arrow function', snippet: 'const ${1:name} = (${2:args}) => {\n    ${3}\n}' },
    { label: 'const', detail: 'Const declaration', snippet: 'const ${1:name} = ${2:value}' },
    { label: 'let', detail: 'Let declaration', snippet: 'let ${1:name} = ${2:value}' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'ifelse', detail: 'If/else', snippet: 'if (${1:condition}) {\n    ${2}\n} else {\n    ${3}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (let ${1:i} = 0; ${1:i} < ${2:length}; ${1:i}++) {\n    ${3}\n}' },
    { label: 'forof', detail: 'For...of loop', snippet: 'for (const ${1:item} of ${2:array}) {\n    ${3}\n}' },
    { label: 'forEach', detail: 'Array forEach', snippet: '${1:array}.forEach((${2:item}) => {\n    ${3}\n})' },
    { label: 'map', detail: 'Array map', snippet: '${1:array}.map((${2:item}) => ${3})' },
    { label: 'filter', detail: 'Array filter', snippet: '${1:array}.filter((${2:item}) => ${3})' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name} {\n    constructor(${2:args}) {\n        ${3}\n    }\n}' },
    { label: 'async', detail: 'Async function', snippet: 'async function ${1:name}(${2:args}) {\n    ${3}\n}' },
    { label: 'try', detail: 'Try/catch', snippet: 'try {\n    ${1}\n} catch (${2:error}) {\n    console.error(${2:error});\n}' },
    { label: 'import', detail: 'ES6 import', snippet: "import ${1:name} from '${2:module}'" },
    { label: 'console', detail: 'Console log', snippet: 'console.log(${1:value})' },
    { label: 'promise', detail: 'New Promise', snippet: 'new Promise((${1:resolve}, ${2:reject}) => {\n    ${3}\n})' },
    { label: 'fetch', detail: 'Fetch API', snippet: "const res = await fetch('${1:url}');\nconst ${2:data} = await res.json();" },
  ],
  typescript: [
    { label: 'function', detail: 'Typed function', snippet: 'function ${1:name}(${2:args}: ${3:type}): ${4:ReturnType} {\n    ${5}\n}' },
    { label: 'interface', detail: 'Interface', snippet: 'interface ${1:Name} {\n    ${2:property}: ${3:type};\n}' },
    { label: 'type', detail: 'Type alias', snippet: 'type ${1:Name} = ${2:type}' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name} implements ${2:Interface} {\n    constructor(${3:args}) {\n        ${4}\n    }\n}' },
    { label: 'enum', detail: 'Enum', snippet: 'enum ${1:Name} {\n    ${2:Value1},\n    ${3:Value2},\n}' },
    { label: 'async', detail: 'Async function', snippet: 'async function ${1:name}(${2:args}): Promise<${3:void}> {\n    ${4}\n}' },
    { label: 'const', detail: 'Const with type', snippet: 'const ${1:name}: ${2:type} = ${3:value}' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'for', detail: 'For...of', snippet: 'for (const ${1:item} of ${2:array}) {\n    ${3}\n}' },
    { label: 'try', detail: 'Try/catch typed', snippet: 'try {\n    ${1}\n} catch (${2:error}: unknown) {\n    ${3}\n}' },
    { label: 'import', detail: 'Type import', snippet: "import type { ${1:Type} } from '${2:module}'" },
  ],
  java: [
    { label: 'class', detail: 'Class', snippet: 'public class ${1:Name} {\n    ${2}\n}' },
    { label: 'main', detail: 'Main method', snippet: 'public static void main(String[] args) {\n    ${1}\n}' },
    { label: 'method', detail: 'Method', snippet: 'public ${1:void} ${2:methodName}(${3:args}) {\n    ${4}\n}' },
    { label: 'sysout', detail: 'System.out.println', snippet: 'System.out.println(${1:value})' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (int ${1:i} = 0; ${1:i} < ${2:length}; ${1:i}++) {\n    ${3}\n}' },
    { label: 'foreach', detail: 'Enhanced for', snippet: 'for (${1:Type} ${2:item} : ${3:collection}) {\n    ${4}\n}' },
    { label: 'try', detail: 'Try/catch', snippet: 'try {\n    ${1}\n} catch (${2:Exception} ${3:e}) {\n    ${4}\n}' },
    { label: 'interface', detail: 'Interface', snippet: 'public interface ${1:Name} {\n    ${2}\n}' },
    { label: 'ArrayList', detail: 'New ArrayList', snippet: 'ArrayList<${1:Type}> ${2:list} = new ArrayList<>()' },
    { label: 'HashMap', detail: 'New HashMap', snippet: 'HashMap<${1:K}, ${2:V}> ${3:map} = new HashMap<>()' },
  ],
  go: [
    { label: 'func', detail: 'Function', snippet: 'func ${1:name}(${2:args}) ${3:returnType} {\n\t${4}\n}' },
    { label: 'main', detail: 'Main function', snippet: 'func main() {\n\t${1}\n}' },
    { label: 'if', detail: 'If statement', snippet: 'if ${1:condition} {\n\t${2}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for ${1:i} := 0; ${1:i} < ${2:n}; ${1:i}++ {\n\t${3}\n}' },
    { label: 'range', detail: 'Range loop', snippet: 'for ${1:i}, ${2:v} := range ${3:slice} {\n\t${4}\n}' },
    { label: 'err', detail: 'Error check', snippet: 'if err != nil {\n\treturn ${1:err}\n}' },
    { label: 'struct', detail: 'Struct', snippet: 'type ${1:Name} struct {\n\t${2:Field} ${3:Type}\n}' },
    { label: 'goroutine', detail: 'Goroutine', snippet: 'go func() {\n\t${1}\n}()' },
    { label: 'switch', detail: 'Switch', snippet: 'switch ${1:expr} {\ncase ${2:value}:\n\t${3}\ndefault:\n\t${4}\n}' },
    { label: 'fmt', detail: 'fmt.Println', snippet: 'fmt.Println(${1:value})' },
    { label: 'defer', detail: 'Defer', snippet: 'defer ${1:func}()' },
  ],
  rust: [
    { label: 'fn', detail: 'Function', snippet: 'fn ${1:name}(${2:args}) -> ${3:ReturnType} {\n    ${4}\n}' },
    { label: 'main', detail: 'Main function', snippet: 'fn main() {\n    ${1}\n}' },
    { label: 'struct', detail: 'Struct', snippet: 'struct ${1:Name} {\n    ${2:field}: ${3:Type},\n}' },
    { label: 'impl', detail: 'Impl block', snippet: 'impl ${1:Type} {\n    ${2}\n}' },
    { label: 'enum', detail: 'Enum', snippet: 'enum ${1:Name} {\n    ${2:Variant},\n}' },
    { label: 'match', detail: 'Match', snippet: 'match ${1:expr} {\n    ${2:pattern} => ${3:expr},\n    _ => ${4:expr},\n}' },
    { label: 'if', detail: 'If statement', snippet: 'if ${1:condition} {\n    ${2}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for ${1:item} in ${2:iter} {\n    ${3}\n}' },
    { label: 'let', detail: 'Let binding', snippet: 'let ${1:mut }${2:name}: ${3:Type} = ${4:value}' },
    { label: 'vec', detail: 'Vec macro', snippet: 'vec![${1}]' },
    { label: 'println', detail: 'println! macro', snippet: 'println!("${1}")' },
    { label: 'trait', detail: 'Trait', snippet: 'trait ${1:Name} {\n    fn ${2:method}(&self);\n}' },
  ],
  cpp: [
    { label: 'main', detail: 'Main function', snippet: 'int main() {\n    ${1}\n    return 0;\n}' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name} {\npublic:\n    ${1:Name}();\n    ~${1:Name}();\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ++${1:i}) {\n    ${3}\n}' },
    { label: 'rangefor', detail: 'Range-based for', snippet: 'for (const auto& ${1:item} : ${2:container}) {\n    ${3}\n}' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'cout', detail: 'std::cout', snippet: 'std::cout << ${1:value} << std::endl' },
    { label: 'include', detail: 'Include header', snippet: '#include <${1:iostream}>' },
    { label: 'func', detail: 'Function', snippet: '${1:void} ${2:name}(${3:args}) {\n    ${4}\n}' },
    { label: 'template', detail: 'Template', snippet: 'template <typename ${1:T}>\n${2:void} ${3:name}(${4:T} ${5:arg}) {\n    ${6}\n}' },
  ],
  c: [
    { label: 'main', detail: 'Main function', snippet: 'int main(int argc, char *argv[]) {\n    ${1}\n    return 0;\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'printf', detail: 'printf', snippet: 'printf("${1:%s}\\n", ${2:value})' },
    { label: 'include', detail: 'Include header', snippet: '#include <${1:stdio.h}>' },
    { label: 'struct', detail: 'Struct', snippet: 'typedef struct {\n    ${1}\n} ${2:Name}' },
    { label: 'func', detail: 'Function', snippet: '${1:void} ${2:name}(${3:args}) {\n    ${4}\n}' },
  ],
  csharp: [
    { label: 'class', detail: 'Class', snippet: 'public class ${1:Name} {\n    ${2}\n}' },
    { label: 'method', detail: 'Method', snippet: 'public ${1:void} ${2:Method}(${3:args}) {\n    ${4}\n}' },
    { label: 'prop', detail: 'Auto property', snippet: 'public ${1:Type} ${2:Name} { get; set; }' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (int ${1:i} = 0; ${1:i} < ${2:length}; ${1:i}++) {\n    ${3}\n}' },
    { label: 'foreach', detail: 'Foreach', snippet: 'foreach (var ${1:item} in ${2:collection}) {\n    ${3}\n}' },
    { label: 'try', detail: 'Try/catch', snippet: 'try {\n    ${1}\n} catch (${2:Exception} ${3:ex}) {\n    ${4}\n}' },
    { label: 'async', detail: 'Async method', snippet: 'public async Task<${1:ReturnType}> ${2:Method}Async(${3:args}) {\n    ${4}\n}' },
    { label: 'Console', detail: 'Console.WriteLine', snippet: 'Console.WriteLine(${1:value})' },
  ],
  ruby: [
    { label: 'def', detail: 'Method', snippet: 'def ${1:method_name}(${2:args})\n  ${3}\nend' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name}\n  def initialize(${2:args})\n    ${3}\n  end\nend' },
    { label: 'if', detail: 'If statement', snippet: 'if ${1:condition}\n  ${2}\nend' },
    { label: 'each', detail: 'Each loop', snippet: '${1:collection}.each do |${2:item}|\n  ${3}\nend' },
    { label: 'map', detail: 'Map', snippet: '${1:collection}.map { |${2:item}| ${3} }' },
    { label: 'begin', detail: 'Begin/rescue', snippet: 'begin\n  ${1}\nrescue ${2:StandardError} => ${3:e}\n  ${4}\nend' },
    { label: 'puts', detail: 'Print line', snippet: 'puts ${1:value}' },
  ],
  php: [
    { label: 'function', detail: 'Function', snippet: 'function ${1:name}(${2:args}): ${3:void} {\n    ${4}\n}' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name} {\n    public function __construct(${2:args}) {\n        ${3}\n    }\n}' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'foreach', detail: 'Foreach', snippet: 'foreach (\\$${1:array} as \\$${2:key} => \\$${3:value}) {\n    ${4}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (\\$${1:i} = 0; \\$${1:i} < ${2:count}; \\$${1:i}++) {\n    ${3}\n}' },
    { label: 'echo', detail: 'Echo', snippet: 'echo ${1:value}' },
    { label: 'try', detail: 'Try/catch', snippet: 'try {\n    ${1}\n} catch (${2:Exception} \\$${3:e}) {\n    ${4}\n}' },
  ],
  swift: [
    { label: 'func', detail: 'Function', snippet: 'func ${1:name}(${2:args}) -> ${3:ReturnType} {\n    ${4}\n}' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name} {\n    init(${2:args}) {\n        ${3}\n    }\n}' },
    { label: 'struct', detail: 'Struct', snippet: 'struct ${1:Name} {\n    ${2}\n}' },
    { label: 'if', detail: 'If statement', snippet: 'if ${1:condition} {\n    ${2}\n}' },
    { label: 'guard', detail: 'Guard', snippet: 'guard ${1:condition} else {\n    ${2:return}\n}' },
    { label: 'for', detail: 'For-in loop', snippet: 'for ${1:item} in ${2:collection} {\n    ${3}\n}' },
    { label: 'switch', detail: 'Switch', snippet: 'switch ${1:value} {\ncase ${2:pattern}:\n    ${3}\ndefault:\n    break\n}' },
    { label: 'guardlet', detail: 'Guard let', snippet: 'guard let ${1:name} = ${2:optional} else {\n    ${3:return}\n}' },
    { label: 'print', detail: 'Print', snippet: 'print(${1:value})' },
  ],
  kotlin: [
    { label: 'fun', detail: 'Function', snippet: 'fun ${1:name}(${2:args}): ${3:Unit} {\n    ${4}\n}' },
    { label: 'class', detail: 'Class', snippet: 'class ${1:Name}(${2:args}) {\n    ${3}\n}' },
    { label: 'data', detail: 'Data class', snippet: 'data class ${1:Name}(\n    val ${2:property}: ${3:Type}\n)' },
    { label: 'if', detail: 'If statement', snippet: 'if (${1:condition}) {\n    ${2}\n}' },
    { label: 'when', detail: 'When expression', snippet: 'when (${1:expr}) {\n    ${2} -> ${3}\n    else -> ${4}\n}' },
    { label: 'for', detail: 'For loop', snippet: 'for (${1:item} in ${2:collection}) {\n    ${3}\n}' },
    { label: 'val', detail: 'Immutable variable', snippet: 'val ${1:name}: ${2:Type} = ${3:value}' },
    { label: 'var', detail: 'Mutable variable', snippet: 'var ${1:name}: ${2:Type} = ${3:value}' },
    { label: 'println', detail: 'Print line', snippet: 'println(${1:value})' },
  ],
  sql: [
    { label: 'SELECT', detail: 'Select query', snippet: 'SELECT ${1:*}\nFROM ${2:table}\nWHERE ${3:condition}' },
    { label: 'INSERT', detail: 'Insert row', snippet: 'INSERT INTO ${1:table} (${2:columns})\nVALUES (${3:values})' },
    { label: 'UPDATE', detail: 'Update rows', snippet: 'UPDATE ${1:table}\nSET ${2:column} = ${3:value}\nWHERE ${4:condition}' },
    { label: 'DELETE', detail: 'Delete rows', snippet: 'DELETE FROM ${1:table}\nWHERE ${2:condition}' },
    { label: 'CREATE', detail: 'Create table', snippet: 'CREATE TABLE ${1:table_name} (\n    ${2:id} INTEGER PRIMARY KEY,\n    ${3:column} ${4:TYPE}\n)' },
    { label: 'JOIN', detail: 'Inner join', snippet: 'JOIN ${1:table} ON ${2:condition}' },
    { label: 'GROUP', detail: 'Group by', snippet: 'GROUP BY ${1:column}\nHAVING ${2:condition}' },
  ],
  shell: [
    { label: 'if', detail: 'If statement', snippet: 'if [ ${1:condition} ]; then\n    ${2}\nfi' },
    { label: 'for', detail: 'For loop', snippet: 'for ${1:item} in ${2:list}; do\n    ${3}\ndone' },
    { label: 'while', detail: 'While loop', snippet: 'while [ ${1:condition} ]; do\n    ${2}\ndone' },
    { label: 'function', detail: 'Function', snippet: '${1:name}() {\n    ${2}\n}' },
    { label: 'case', detail: 'Case statement', snippet: 'case ${1:\\$var} in\n    ${2:pattern})\n        ${3};;\n    *)\n        ${4};;\nesac' },
    { label: 'echo', detail: 'Echo', snippet: 'echo "${1:message}"' },
    { label: 'read', detail: 'Read input', snippet: 'read -p "${1:Prompt: }" ${2:var}' },
  ],
  html: [
    { label: 'html5', detail: 'HTML5 template', snippet: '<!DOCTYPE html>\n<html lang="${1:en}">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>${2:Document}</title>\n</head>\n<body>\n    ${3}\n</body>\n</html>' },
    { label: 'div', detail: 'Div element', snippet: '<div class="${1:}">\n    ${2}\n</div>' },
    { label: 'a', detail: 'Anchor', snippet: '<a href="${1:#}">${2:link}</a>' },
    { label: 'img', detail: 'Image', snippet: '<img src="${1:url}" alt="${2:description}">' },
    { label: 'input', detail: 'Input field', snippet: '<input type="${1:text}" name="${2:name}" placeholder="${3:}">' },
    { label: 'button', detail: 'Button', snippet: '<button type="${1:button}">${2:Click me}</button>' },
    { label: 'form', detail: 'Form', snippet: '<form action="${1:#}" method="${2:POST}">\n    ${3}\n</form>' },
    { label: 'ul', detail: 'Unordered list', snippet: '<ul>\n    <li>${1}</li>\n</ul>' },
    { label: 'link', detail: 'CSS link', snippet: '<link rel="stylesheet" href="${1:style.css}">' },
    { label: 'script', detail: 'Script tag', snippet: '<script src="${1:script.js}"></script>' },
  ],
  css: [
    { label: 'flex', detail: 'Flexbox', snippet: 'display: flex;\nalign-items: ${1:center};\njustify-content: ${2:center};' },
    { label: 'grid', detail: 'CSS Grid', snippet: 'display: grid;\ngrid-template-columns: ${1:repeat(3, 1fr)};\ngap: ${2:1rem};' },
    { label: 'animation', detail: 'Keyframe animation', snippet: '@keyframes ${1:name} {\n    0% { ${2} }\n    100% { ${3} }\n}' },
    { label: 'media', detail: 'Media query', snippet: '@media (max-width: ${1:768px}) {\n    ${2}\n}' },
    { label: 'var', detail: 'CSS variable', snippet: '--${1:variable-name}: ${2:value}' },
    { label: 'transition', detail: 'Transition', snippet: 'transition: ${1:all} ${2:0.3s} ${3:ease}' },
    { label: 'shadow', detail: 'Box shadow', snippet: 'box-shadow: ${1:0} ${2:2px} ${3:8px} ${4:rgba(0,0,0,0.2)}' },
  ],
};

const _registeredLangs = new Set();

function registerCompletions(monaco, language) {
  if (_registeredLangs.has(language)) return;
  _registeredLangs.add(language);

  const keywords = LANG_KEYWORDS[language] || [];
  const snippets = LANG_SNIPPETS[language] || [];

  const snippetLabels = new Set(snippets.map(s => s.label.toLowerCase()));

  monaco.languages.registerCompletionItemProvider(language, {
    triggerCharacters: ['.', '(', '{', '[', '<', ' ', ':', '@', '#', '$'],
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };

      const w = word.word.toLowerCase();
      const suggestions = [];

      // Snippets first (sortText '0')
      for (const s of snippets) {
        if (!w || s.label.toLowerCase().startsWith(w)) {
          suggestions.push({
            label: s.label,
            kind: monaco.languages.CompletionItemKind.Snippet,
            detail: s.detail,
            documentation: s.detail,
            insertText: s.snippet,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            range,
            sortText: '0' + s.label,
          });
        }
      }

      // Keywords — skip if there's already a snippet with same label
      for (const k of keywords) {
        if (snippetLabels.has(k.toLowerCase())) continue;
        if (!w || k.toLowerCase().startsWith(w)) {
          suggestions.push({
            label: k,
            kind: monaco.languages.CompletionItemKind.Keyword,
            detail: 'keyword',
            insertText: k,
            range,
            sortText: '1' + k,
          });
        }
      }

      return { suggestions };
    },
  });
}
