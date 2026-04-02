"""
Тестовый скрипт для проверки AI Ревьювера с Unicode символами
"""
import asyncio
import sys
import os

# Добавляем путь к модулям приложения
sys.path.insert(0, os.path.dirname(__file__))

from app.services.ai_reviewer import reviewer
from app.config import ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL


async def test_ai_reviewer():
    print("=" * 60)
    print("Тест AI Ревьювера")
    print("=" * 60)
    
    # Проверка конфигурации
    print(f"\n✓ API ключ настроен: {bool(ANTHROPIC_API_KEY)}")
    if ANTHROPIC_API_KEY:
        print(f"  Ключ: {ANTHROPIC_API_KEY[:15]}...")
    print(f"✓ Base URL: {ANTHROPIC_BASE_URL if ANTHROPIC_BASE_URL else 'стандартный'}")
    print(f"✓ Клиент инициализирован: {bool(reviewer.client)}")
    
    # Тестовый код
    test_code = """
def hello():
    password = "12345"  # хардкод пароля
    eval("print('test')")  # небезопасно
    return "Привет, мир!"
"""
    
    print("\n" + "=" * 60)
    print("Тест 1: Ревью кода с проблемами")
    print("=" * 60)
    print(f"Код:\n{test_code}")
    
    try:
        result = await reviewer.review_code(test_code, "python", "Тестовый анализ")
        print(f"\nРезультат ревью:\n{result}")
        
        # Проверка наличия Unicode символов
        if "🔴" in result or "🟡" in result or "🟢" in result:
            print("\n✓ Unicode символы (эмодзи) корректно обработаны")
        else:
            print("\n⚠ Unicode символы не найдены в результате")
            
    except Exception as e:
        print(f"\n✗ Ошибка при ревью: {e}")
        import traceback
        traceback.print_exc()
    
    # Тест чата
    print("\n" + "=" * 60)
    print("Тест 2: AI Чат")
    print("=" * 60)
    
    try:
        chat_result = await reviewer.chat("привет", test_code, "python")
        print(f"Ответ на 'привет':\n{chat_result}")
        
        if "🔴" in chat_result or "🟡" in chat_result or "🟢" in chat_result:
            print("\n✓ Unicode символы в чате корректно обработаны")
            
    except Exception as e:
        print(f"\n✗ Ошибка в чате: {e}")
        import traceback
        traceback.print_exc()
    
    print("\n" + "=" * 60)
    print("Тесты завершены")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(test_ai_reviewer())
