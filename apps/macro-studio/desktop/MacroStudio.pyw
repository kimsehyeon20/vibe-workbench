# -*- coding: utf-8 -*-
# 매크로 설계소 — 이 파일을 두 번 누르면 프로그램이 열려요. (파이썬 3.8 이상이 깔린 PC. 아니면 옆의 STUDIO.bat)
# 본체는 program/studio.py 예요. 이 파일은 있는지 확인하고 켜기만 해요.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BODY = os.path.join(HERE, 'program', 'studio.py')


def say(t):
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, t, u'매크로 설계소', 0x10040)
    except Exception:
        print(t)


def start():
    if sys.version_info < (3, 8):
        say(u'파이썬이 너무 오래됐어요 (지금 %s). 3.8 이상이 필요해요.' % sys.version.split()[0])
        return 1
    if not os.path.isfile(BODY):
        say(u'먼저 zip 의 압축을 풀어 주세요.\n(macro-studio 폴더를 통째로 바탕화면에 꺼낸 다음, 그 안의 MacroStudio.pyw 를 여세요)')
        return 1
    sys.dont_write_bytecode = True
    sys.path[:] = [p for p in sys.path if p and os.path.abspath(p) != HERE]   # 이 폴더의 파일이 파이썬 부품과 이름이 겹쳐도 안 섞이게
    import importlib.util
    spec = importlib.util.spec_from_file_location('studio', BODY)
    body = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(body)
    return body.main(HERE)


if __name__ == '__main__':
    sys.exit(start())
