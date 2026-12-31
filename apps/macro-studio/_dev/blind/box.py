# 작은 창: box.py say <제목> <글> = 알림 상자([확인]) · box.py toast <제목> <글> = 오른쪽 아래 알림(꺼질 때까지)
import sys, tkinter as tk
kind, title, text = sys.argv[1:4]
r = tk.Tk(); r.title(title); F = 'NanumGothic'
if kind == 'smart':   # "Windows의 PC 보호" — title = 파일 이름
    B = '#0067b8'; r.title('Windows의 PC 보호'); r.configure(bg=B); code = [1]
    def lab(t, size, bold=False): return tk.Label(r, text=t, font=(F, size, 'bold' if bold else 'normal'), fg='white', bg=B, justify='left', wraplength=440, anchor='w')
    lab('Windows의 PC 보호', 18).pack(fill='x', padx=26, pady=(22, 10))
    lab('Microsoft Defender SmartScreen에서 인식할 수 없는 앱의 시작을 차단했습니다. 이 앱을 실행하면 PC가 위험에 노출될 수 있습니다.', 10).pack(fill='x', padx=26)
    more = tk.Label(r, text='추가 정보', font=(F, 10, 'underline'), fg='white', bg=B, cursor='hand2'); more.pack(anchor='w', padx=26, pady=8)
    info = lab('앱:        %s\n게시자:  알 수 없는 게시자' % title, 10); row = tk.Frame(r, bg=B); row.pack(side='bottom', fill='x', padx=26, pady=20)
    def btn(t, c):
        tk.Button(row, text=t, font=(F, 10), width=12, command=lambda: (code.__setitem__(0, c), r.destroy()), bg='#e6f1fa', relief='flat').pack(side='right', padx=(10, 0))
    btn('실행 안 함', 1)
    def show(e): more.pack_forget(); info.pack(fill='x', padx=26, pady=8); btn('실행', 0)
    more.bind('<Button-1>', show); r.geometry('500x330+470+230'); r.attributes('-topmost', True); r.mainloop(); sys.exit(code[0])
if kind == 'ring':   # 👀 빨간 동그라미: title = x, text = y
    import math; r.withdraw(); X, Y = int(title), int(text)
    for n in range(28):
        t = tk.Toplevel(r); t.overrideredirect(True); t.configure(bg='#e53935'); t.geometry('9x9+%d+%d' % (X - 4 + 42 * math.cos(n * math.pi / 14), Y - 4 + 42 * math.sin(n * math.pi / 14))); t.attributes('-topmost', True)
    r.after(2000, r.destroy)
elif kind == 'say':
    r.configure(bg='white'); tk.Label(r, text=text, font=(F, 10), bg='white', justify='left', wraplength=430, padx=24, pady=22).pack()
    b = tk.Frame(r, bg='#f0f0f0'); b.pack(fill='x'); tk.Button(b, text='확인', font=(F, 10), width=9, command=r.destroy).pack(side='right', padx=12, pady=10)
    r.update_idletasks(); w, h = r.winfo_reqwidth(), r.winfo_reqheight(); r.geometry('+%d+%d' % ((r.winfo_screenwidth() - w) // 2, (r.winfo_screenheight() - h) // 2)); r.attributes('-topmost', True)
else:
    r.overrideredirect(True); r.configure(bg='#2b2b2b')
    tk.Label(r, text=title, font=(F, 10, 'bold'), fg='white', bg='#2b2b2b', anchor='w').pack(fill='x', padx=14, pady=(12, 2)); tk.Label(r, text=text, font=(F, 10), fg='#ddd', bg='#2b2b2b', justify='left', wraplength=300, anchor='w').pack(fill='x', padx=14, pady=(0, 14))
    r.update_idletasks(); w, h = 340, r.winfo_reqheight(); r.geometry('%dx%d+%d+%d' % (w, h, r.winfo_screenwidth() - w - 12, r.winfo_screenheight() - h - 52)); r.attributes('-topmost', True); r.bind('<Button-1>', lambda e: r.destroy())
r.mainloop()
