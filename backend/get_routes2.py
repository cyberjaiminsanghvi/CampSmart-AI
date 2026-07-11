import re
with open(r'd:\CampSmart-main\CampSmart-main\backend\server.py', encoding='utf-8') as f:
    content = f.read()
routes = re.findall(r'@(api|app)\.(get|post|put|delete|patch)\([\"\']([^\"\']+)[\"\']', content)
for r in routes: print(f"@{r[0]}.{r[1]}('{r[2]}')")
