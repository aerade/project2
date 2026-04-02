import re
import json

# Тестируем парсинг tool block
response = """```tool
{"tool":"read_room_file","params":{"file_name":"calculator.py"}}```"""

print("Response:", repr(response))

# Проверяем regex
tool_match = re.search(r'```tool\s*\n(.*?)\n```', response, re.DOTALL)
print("Tool match found:", tool_match is not None)

if tool_match:
    tool_content = tool_match.group(1).strip()
    print("Tool content:", repr(tool_content))
    
    # Пытаемся найти JSON
    start_idx = tool_content.find('{')
    if start_idx != -1:
        depth = 0
        end_idx = start_idx
        for i in range(start_idx, len(tool_content)):
            if tool_content[i] == '{':
                depth += 1
            elif tool_content[i] == '}':
                depth -= 1
                if depth == 0:
                    end_idx = i + 1
                    break
        
        json_str = tool_content[start_idx:end_idx]
        print("Extracted JSON:", json_str)
        
        try:
            tool_data = json.loads(json_str)
            print("Parsed successfully:", tool_data)
        except Exception as e:
            print("Parse error:", e)
else:
    print("No tool block found!")
    
# Проверим другой вариант - без переноса строки после ```tool
response2 = '```tool\n{"tool":"read_room_file","params":{"file_name":"calculator.py"}}\n```'
print("\n\nResponse 2:", repr(response2))
tool_match2 = re.search(r'```tool\s*\n(.*?)\n```', response2, re.DOTALL)
print("Tool match 2 found:", tool_match2 is not None)
if tool_match2:
    print("Content 2:", repr(tool_match2.group(1)))
