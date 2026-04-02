# Платформа для совместного программирования

Веб-платформа для совместной работы над кодом в реальном времени с AI-ассистентом.

## Быстрый старт

### 1. Установка зависимостей

**Backend (Python):**
```bash
cd backend
pip install -r requirements.txt
```

**Frontend (Node.js):**
```bash
cd frontend
npm install
```

### 2. Настройка

Создайте файл `backend/.env` на основе `.env.example`:
```env
ANTHROPIC_API_KEY=ваш-ключ-здесь
ANTHROPIC_BASE_URL=https://api.vibecode-claude.online/
DATABASE_URL=sqlite+aiosqlite:///./collab.db
```

### 3. Запуск

**Windows:**
```bash
start_backend.bat
start_frontend.bat
```

**Linux/Mac:**
```bash
./start_backend.sh
./start_frontend.sh
```

### 4. Открыть в браузере

```
http://localhost:5173
```

## Возможности

### 🚀 Совместная работа
- Редактирование кода в реальном времени
- Видимость курсоров других участников
- Система файлов и папок
- История изменений с возможностью отката

### 🤖 AI-ассистент
- Автоматический анализ кода
- Ответы на вопросы
- Поиск информации в интернете
- Получение актуальной погоды
- Помощь с программированием

### 💻 Выполнение кода
- Запуск Python кода
- Вывод результатов в терминал
- Обработка ошибок

### 🔀 Разрешение конфликтов
- Автоматическое обнаружение конфликтов
- AI-помощь в слиянии изменений

## Структура проекта

```
project/
├── backend/              # FastAPI сервер
│   ├── app/
│   │   ├── routers/     # API endpoints
│   │   ├── services/    # Бизнес-логика
│   │   └── models/      # Модели данных
│   └── requirements.txt
├── frontend/            # React приложение
│   ├── src/
│   │   ├── components/  # React компоненты
│   │   ├── services/    # API клиенты
│   │   ├── hooks/       # React hooks
│   │   └── styles/      # CSS стили
│   └── package.json
└── README.md
```

## Технологии

**Backend:**
- FastAPI - веб-фреймворк
- WebSocket - реальное время
- SQLite - база данных
- Anthropic Claude - AI модель

**Frontend:**
- React - UI библиотека
- CodeMirror - редактор кода
- WebSocket - реальное время

## Порты

- Backend: `http://localhost:8000`
- Frontend: `http://localhost:5173`
- WebSocket: `ws://localhost:8000/ws/{room_id}`

## API Endpoints

### REST API
- `POST /auth/login` - Вход
- `POST /auth/register` - Регистрация
- `GET /rooms` - Список комнат

### WebSocket
- `/ws/{room_id}` - Подключение к комнате

## Устранение проблем

### Backend не запускается
```bash
# Проверьте Python версию (нужен 3.8+)
python --version

# Переустановите зависимости
pip install -r requirements.txt --force-reinstall
```

### Frontend не запускается
```bash
# Очистите кэш
npm cache clean --force

# Переустановите зависимости
rm -rf node_modules package-lock.json
npm install
```

### WebSocket не подключается
- Проверьте, что backend запущен
- Проверьте порт 8000
- Проверьте файрвол

## Разработка

### Запуск в режиме разработки

Backend с автоперезагрузкой:
```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Frontend с hot reload:
```bash
cd frontend
npm run dev
```

## Лицензия

MIT

## Поддержка

Для вопросов и предложений создавайте Issues в репозитории.
