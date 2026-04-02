"""
Тест выполнения кода
"""
import asyncio
from app.services.code_executor import executor


async def test_python_code():
    print("=" * 60)
    print("Тест 1: Простой print")
    print("=" * 60)
    
    code1 = """
print("Привет, мир!")
print("Hello, World!")
print(2 + 2)
"""
    
    result = await executor.execute(code1, "python")
    print(f"Exit code: {result['exit_code']}")
    print(f"STDOUT:\n{result['stdout']}")
    print(f"STDERR:\n{result['stderr']}")
    
    print("\n" + "=" * 60)
    print("Тест 2: Код с циклом")
    print("=" * 60)
    
    code2 = """
for i in range(5):
    print(f"Число: {i}")
"""
    
    result = await executor.execute(code2, "python")
    print(f"Exit code: {result['exit_code']}")
    print(f"STDOUT:\n{result['stdout']}")
    print(f"STDERR:\n{result['stderr']}")
    
    print("\n" + "=" * 60)
    print("Тест 3: Код с ошибкой")
    print("=" * 60)
    
    code3 = """
print("До ошибки")
x = 1 / 0
print("После ошибки")
"""
    
    result = await executor.execute(code3, "python")
    print(f"Exit code: {result['exit_code']}")
    print(f"STDOUT:\n{result['stdout']}")
    print(f"STDERR:\n{result['stderr']}")
    
    print("\n" + "=" * 60)
    print("Тест 4: Код с русскими символами")
    print("=" * 60)
    
    code4 = """
print("Тестирование русских символов")
name = "Сергей"
print(f"Привет, {name}!")
"""
    
    result = await executor.execute(code4, "python")
    print(f"Exit code: {result['exit_code']}")
    print(f"STDOUT:\n{result['stdout']}")
    print(f"STDERR:\n{result['stderr']}")


if __name__ == "__main__":
    asyncio.run(test_python_code())
