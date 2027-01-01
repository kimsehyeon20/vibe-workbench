# 느린 프로그램 흉내 (시험용): 붙여넣기(Ctrl+V)를 늦게 받는 글 칸. 매크로가 앞 글을 받기도 전에 클립보드에 다음 글을 올리면 글이 바뀌어 들어감
#   slow.ps1 <방식 1~3> <늦는 밀리초> <결과 파일>     1 = 창이 통째로 멈췄다 받음 · 2 = 창은 멀쩡한데 나중에 받음 · 3 = 1 과 같지만 글 칸이 아닌 그림 칸(글을 밖에서 못 읽음)
param([int]$How = 1, [int]$Ms = 1500, [string]$Out = '')
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing @'
using System; using System.Windows.Forms; using System.Drawing;
public class SlowBox : TextBox {
  public int How, Ms;
  protected override bool ProcessCmdKey(ref Message m, Keys k) {
    if (k != (Keys.Control | Keys.V)) return base.ProcessCmdKey(ref m, k);
    if (How == 1) { System.Threading.Thread.Sleep(Ms); Paste(); return true; }
    Timer t = new Timer(); t.Interval = Ms; t.Tick += delegate { t.Stop(); Paste(); }; t.Start(); return true;
  }
}
public class SlowPad : Control {
  public int Ms; string s = "";
  public SlowPad() { SetStyle(ControlStyles.Selectable | ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint, true); TabStop = true; }
  protected override bool IsInputKey(Keys k) { return true; }
  protected override void OnMouseDown(MouseEventArgs e) { Focus(); base.OnMouseDown(e); }
  protected override void OnKeyPress(KeyPressEventArgs e) { if (e.KeyChar >= ' ') Add(e.KeyChar.ToString()); base.OnKeyPress(e); }
  protected override void OnKeyDown(KeyEventArgs e) { if (e.Control && e.KeyCode == Keys.V) { System.Threading.Thread.Sleep(Ms); Add(Clipboard.GetText()); } else if (e.KeyCode == Keys.Enter) Add("\r\n"); base.OnKeyDown(e); }
  void Add(string t) { s += t; Text = s; Invalidate(); }
  protected override void OnPaint(PaintEventArgs e) { e.Graphics.Clear(Color.White); e.Graphics.DrawString(s, Font, Brushes.Black, 4, 4); }
}
'@
$f = New-Object System.Windows.Forms.Form; $f.Text = "느린 편집기 $How"; $f.StartPosition = 'Manual'; $f.Location = New-Object System.Drawing.Point (60 + 40 * $How), (80 + 60 * $How); $f.Size = New-Object System.Drawing.Size 520, 320; $f.Font = New-Object System.Drawing.Font 'Malgun Gothic', 14
if($How -eq 3){ $b = New-Object SlowPad; $b.AccessibleName = '그림 칸' } else { $b = New-Object SlowBox; $b.Multiline = $true; $b.AcceptsReturn = $true; $b.How = $How }
$b.Ms = $Ms; $b.Dock = 'Fill'; $f.Controls.Add($b); $f.Add_Shown({ $f.Activate(); [void]$b.Focus() })
if($Out -ne ''){ $b.Add_TextChanged({ [System.IO.File]::WriteAllText($Out, $b.Text, (New-Object System.Text.UTF8Encoding $false)) }) }
[System.Windows.Forms.Application]::Run($f)
