import React from 'react';

export default function Terminal({ result }) {
  const [dots, setDots] = React.useState('');

  React.useEffect(() => {
    if (!result) {
      const interval = setInterval(() => {
        setDots(prev => prev.length >= 3 ? '' : prev + '.');
      }, 500);
      return () => clearInterval(interval);
    }
  }, [result]);

  return (
    <div className="terminal-body">
      {!result ? (
        <div className="terminal-waiting">
          <span className="spinner" />
          Выполняется{dots}
        </div>
      ) : (
        <>
          {result.user && (
            <div className="terminal-info">Запустил: {result.user}</div>
          )}
          {result.stdout && (
            <div className="terminal-stdout">
              <div className="terminal-label">Вывод:</div>
              <pre>{result.stdout}</pre>
            </div>
          )}
          {result.stderr && (
            <div className="terminal-stderr">
              <div className="terminal-label">Ошибки:</div>
              <pre>{result.stderr}</pre>
            </div>
          )}
          <div className={`terminal-exit ${result.exit_code === 0 ? 'success' : 'error'}`}>
            Код завершения: {result.exit_code}
          </div>
        </>
      )}
    </div>
  );
}
