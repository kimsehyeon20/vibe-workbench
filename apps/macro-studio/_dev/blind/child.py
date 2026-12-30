# 프로그램이 켠 일(녹화 도구·매크로) 하나: pc.mjs 가 다 끝낼 때까지 기다렸다가 같은 끝 코드로 끝남. 이것이 강제로 꺼지면 pc.mjs 도 그 일을 끔
import http.client, json, os, sys
pc, kind, file, extra, small = sys.argv[1:6]
c = http.client.HTTPConnection('127.0.0.1', int(pc), timeout=36000)
c.request('POST', '/job', json.dumps({'kind': kind, 'file': file, 'extra': extra, 'small': small == '1', 'env': json.loads(os.environ.get('PC_ENV') or '{}')}).encode())
sys.exit(int(json.loads(c.getresponse().read() or b'{}').get('code', 1)))
