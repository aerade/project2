"""
Тестовый скрипт для проверки универсального AI чата
"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

from app.services.ai_reviewer import reviewer


async def test_universal_chat():
    print("=" * 60)
    print("Тест универсального AI чата")
    print("=" * 60)
    
    test_questions = [
        ("Привет!", "Приветствие"),
        ("Как дела?", "Вопрос о состоянии"),
        ("Какая сегодня погода?", "Вопрос о погоде"),
        ("Напиши функцию для сортировки массива", "Запрос на генерацию кода"),
        ("Расскажи анекдот", "Общий вопрос"),
        ("Что такое рекурсия?", "Вопрос по программированию"),
    ]
    
    for question, description in test_questions:
        print(f"\n{'=' * 60}")
        print(f"Тест: {description}")
        print(f"{'=' * 60}")
        print(f"Вопрос: {question}")
        print(f"\nОтвет:")
        
        try:
            result = await reviewer.chat(question, code="")
            print(result)
            
            if "🔴" in result or "🟡" in result or "🟢" in result or "👋" in result or "😊" in result:
                print("\n✓ Unicode символы корректно обработаны")
                
        except Exception as e:
            print(f"\n✗ Ошибка: {e}")
            import traceback
            traceback.print_exc()
    
    # Тест с контекстом кода
    print(f"\n{'=' * 60}")
    print("Тест: Вопрос с контекстом кода")
    print(f"{'=' * 60}")
    
    test_code = """
def calculate_sum(numbers):
    total = 0
    for num in numbers:
        total += num
    return total
"""
    
    question_with_code = "Как можно оптимизировать этот код?"
    print(f"Код:\n{test_code}")
    print(f"Вопрос: {question_with_code}")
    print(f"\nОтвет:")
    
    try:
        result = await reviewer.chat(question_with_code, code=test_code, language="python")
        print(result)
    except Exception as e:
        print(f"\n✗ Ошибка: {e}")
    
    print("\n" + "=" * 60)
    print("Тесты завершены")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(test_universal_chat())
