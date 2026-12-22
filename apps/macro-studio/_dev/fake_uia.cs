// 개발용(배포와 무관): 시험용 가짜 UI Automation. 리눅스엔 UIAutomationClient 가 없어서,
// 생성된 PowerShell(WebTopWindow·WebAtPoint·FindWeb)과 녹화기 C#(RecUia)을 "가짜 화면 요소 나무"로 돌려 보려고 씀.
// 실제 윈도우 API 와 이름·형태만 같게, 우리 코드가 쓰는 것만. 나무는 FakeUia.Add 로 만듦 (창 = 부모 "" , 앞에 넣은 창이 맨 위).
// - pwsh: 맨 앞에 "#define OWN_GEOM" 을 붙여 Add-Type (System.Windows.Point·Rect 도 여기서 만듦)
// - mono: mcs -r:WindowsBase.dll (Point·Rect 는 WindowsBase 것)
using System;
using System.Collections;
using System.Collections.Generic;

#if OWN_GEOM
namespace System.Windows {
  public struct Point { public double X, Y; public Point(double x, double y) { X = x; Y = y; } }
  public struct Rect {
    double x, y, w, h; bool empty;
    public Rect(double x, double y, double width, double height) { this.x = x; this.y = y; w = width; h = height; empty = false; }
    public static Rect Empty { get { Rect r = new Rect(); r.empty = true; r.w = double.NegativeInfinity; r.h = double.NegativeInfinity; return r; } }
    public bool IsEmpty { get { return empty; } }
    public double X { get { return x; } } public double Y { get { return y; } }
    public double Width { get { return w; } } public double Height { get { return h; } }
    public double Left { get { return x; } } public double Top { get { return y; } }
    public double Right { get { return x + w; } } public double Bottom { get { return y + h; } }
  }
}
#endif

namespace System.Windows.Automation {
  public enum TreeScope { Element = 1, Children = 2, Descendants = 4, Subtree = 7 }
  [Flags] public enum PropertyConditionFlags { None = 0, IgnoreCase = 1 }
  public class AutomationIdentifier { public string ProgrammaticName = ""; }
  public class AutomationProperty : AutomationIdentifier { }
  // 스크롤 (D16): 모든 요소가 ScrollItemPattern 을 지원(크로미움처럼, flag noscroll 이면 없음) · flag pane = 스크롤되는 칸(ScrollPattern)
  public class AutomationPattern : AutomationIdentifier { }
  public class BasePattern { }
  public class ScrollPattern : BasePattern { public static readonly AutomationPattern Pattern = new AutomationPattern(); }
  public class ScrollItemPattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    readonly AutomationElement e;
    public ScrollItemPattern(AutomationElement e) { this.e = e; }
    public void ScrollIntoView() { FakeUia.ScrollTo(e); }
  }
  public class Condition {
    public static readonly Condition TrueCondition = new Condition();
    public virtual bool FakeMatch(AutomationElement e) { return true; }
  }
  public class PropertyCondition : Condition {
    readonly AutomationProperty p; readonly object v; readonly PropertyConditionFlags f;
    public PropertyCondition(AutomationProperty p, object v) : this(p, v, PropertyConditionFlags.None) { }
    public PropertyCondition(AutomationProperty p, object v, PropertyConditionFlags f) { this.p = p; this.v = v; this.f = f; }
    public override bool FakeMatch(AutomationElement e) {
      if (p == AutomationElement.NameProperty)
        return string.Equals(e.FakeName, v as string, (f & PropertyConditionFlags.IgnoreCase) != 0 ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal);
      if (p == AutomationElement.ControlTypeProperty) return ReferenceEquals(e.FakeType, v);
      return false;
    }
  }
  public class AndCondition : Condition {
    readonly Condition[] all;
    public AndCondition(params Condition[] c) { all = c; }
    public override bool FakeMatch(AutomationElement e) { foreach (Condition c in all) if (!c.FakeMatch(e)) return false; return true; }
  }
  public class ControlType : AutomationIdentifier {
    ControlType(string n) { ProgrammaticName = "ControlType." + n; }
    public static readonly ControlType Button = new ControlType("Button"), Hyperlink = new ControlType("Hyperlink"), Edit = new ControlType("Edit"),
      MenuItem = new ControlType("MenuItem"), TabItem = new ControlType("TabItem"), ListItem = new ControlType("ListItem"), CheckBox = new ControlType("CheckBox"),
      RadioButton = new ControlType("RadioButton"), ComboBox = new ControlType("ComboBox"), TreeItem = new ControlType("TreeItem"),
      SplitButton = new ControlType("SplitButton"), Text = new ControlType("Text"), Document = new ControlType("Document"), Image = new ControlType("Image"),
      DataItem = new ControlType("DataItem"), Custom = new ControlType("Custom"), Pane = new ControlType("Pane"), Window = new ControlType("Window"),
      Group = new ControlType("Group"), Table = new ControlType("Table"), List = new ControlType("List");
    public static ControlType FakeByName(string n) {
      foreach (System.Reflection.FieldInfo fi in typeof(ControlType).GetFields())
        if (fi.IsStatic && fi.FieldType == typeof(ControlType) && fi.Name == n) return (ControlType)fi.GetValue(null);
      throw new ArgumentException("가짜 UIA: 모르는 종류 " + n);
    }
  }
  public struct AutomationElementInformation {
    readonly AutomationElement e;
    public AutomationElementInformation(AutomationElement e) { this.e = e; }
    void Alive() { if (e.FakeDead) throw new InvalidOperationException("가짜: 요소가 사라짐"); }
    public string Name { get { Alive(); if (e.FakeBadName) throw new InvalidOperationException("가짜: 요소가 사라짐"); return e.FakeName; } }
    public ControlType ControlType { get { Alive(); return e.FakeType; } }
    public bool IsOffscreen { get { Alive(); return e.FakeOffscreen; } }
    public bool IsEnabled { get { Alive(); return e.FakeEnabled; } }
    public System.Windows.Rect BoundingRectangle { get { Alive(); return e.FakeRect; } }
    public int ProcessId { get { return System.Diagnostics.Process.GetCurrentProcess().Id; } }
    public bool IsPassword { get { return e.FakePassword; } }
    public int NativeWindowHandle { get { return e.FakeHandle; } }
  }
  public class AutomationElementCollection : IEnumerable {
    readonly List<AutomationElement> list;
    public AutomationElementCollection(List<AutomationElement> l) { list = l; }
    public int Count { get { return list.Count; } }
    public AutomationElement this[int i] { get { return list[i]; } }
    public IEnumerator GetEnumerator() { return list.GetEnumerator(); }
  }
  public sealed class AutomationElement {
    public static readonly AutomationProperty NameProperty = new AutomationProperty(), ControlTypeProperty = new AutomationProperty();
    public string FakeId = "", FakeName = "";
    public ControlType FakeType;
    public bool FakeNoScroll, FakePane, FakeBadScroll, FakeDead;   // FakeBadScroll = ScrollIntoView 가 예외 · FakeDead = 요소가 사라짐(모든 값 읽기가 예외)
    public bool FakeEnabled = true, FakeOffscreen, FakeLazy, FakePassword, FakeBadName, FakeBadNext, FakeBadKids;   // FakeBadName = 이름을 읽으면 예외 · FakeBadNext/FakeBadKids = 다음 형제·첫 자식으로 가면 예외(도는 중 사라진 요소 — PC 점검 시험. 속성 예외는 PowerShell 이 삼키지만 메서드 예외는 그대로 남)   // FakeLazy = 이름으로 찾기(FindAll)에 안 잡힘 (브라우저가 아직 정보를 안 준 요소)
    public System.Windows.Rect FakeRect;
    public int FakeHandle;
    public AutomationElement FakeParent;
    public List<AutomationElement> FakeKids = new List<AutomationElement>();
    public static AutomationElement RootElement { get { return FakeUia.Root; } }
    public static AutomationElement FocusedElement { get { return FakeUia.Focus; } }
    public static AutomationElement FromPoint(System.Windows.Point p) { return FakeUia.HitTest(p.X, p.Y); }
    public static AutomationElement FromHandle(IntPtr h) { return null; }
    public AutomationElementInformation Current { get { FakeUia.Tick(); return new AutomationElementInformation(this); } }
    public bool TryGetCurrentPattern(AutomationPattern p, out object o) {
      o = null;
      if (p == ScrollItemPattern.Pattern && !FakeNoScroll) o = new ScrollItemPattern(this);
      else if (p == ScrollPattern.Pattern && FakePane) o = new ScrollPattern();
      return o != null;
    }
    public AutomationElementCollection FindAll(TreeScope s, Condition c) {
      List<AutomationElement> r = new List<AutomationElement>();
      if (s == TreeScope.Children) { foreach (AutomationElement k in FakeKids) if (!k.FakeLazy && c.FakeMatch(k)) r.Add(k); }
      else Walk(this, c, r);
      return new AutomationElementCollection(r);
    }
    static void Walk(AutomationElement e, Condition c, List<AutomationElement> r) {
      foreach (AutomationElement k in e.FakeKids) { if (k.FakeLazy) continue; if (c.FakeMatch(k)) r.Add(k); Walk(k, c, r); }
    }
    public AutomationElement FindFirst(TreeScope s, Condition c) { AutomationElementCollection a = FindAll(s, c); return a.Count > 0 ? a[0] : null; }
  }
  public sealed class TreeWalker {
    public static readonly TreeWalker ControlViewWalker = new TreeWalker(), RawViewWalker = new TreeWalker();
    public AutomationElement GetParent(AutomationElement e) { return e == null ? null : e.FakeParent; }
    // 자식·형제 (PC 점검의 요소 요약이 씀) — FindAll 처럼 lazy 는 안 보임
    public AutomationElement GetFirstChild(AutomationElement e) { if (e == null) return null; if (e.FakeBadKids) throw new InvalidOperationException("가짜: 요소가 사라짐(자식)"); foreach (AutomationElement k in e.FakeKids) if (!k.FakeLazy) return k; return null; }
    public AutomationElement GetNextSibling(AutomationElement e) {
      if (e == null || e.FakeParent == null) return null;
      if (e.FakeBadNext) throw new InvalidOperationException("가짜: 요소가 사라짐(형제)");
      List<AutomationElement> l = e.FakeParent.FakeKids; int i = l.IndexOf(e);
      for (int j = i + 1; j < l.Count; j++) if (!l[j].FakeLazy) return l[j];
      return null;
    }
  }
  public static class Automation { public static bool Compare(AutomationElement a, AutomationElement b) { return a != null && ReferenceEquals(a, b); } }
}

public static class FakeUia {
  public static System.Windows.Automation.AutomationElement Root, Focus;
  static Dictionary<string, System.Windows.Automation.AutomationElement> byId = new Dictionary<string, System.Windows.Automation.AutomationElement>();
  static int nextHandle = 1000;
  public static void Reset() {
    byId.Clear(); nextHandle = 1000; Focus = null; plan.Clear(); onScroll.Clear(); Scrolled = ""; Clock = 0; realFrom = Environment.TickCount;
    Root = new System.Windows.Automation.AutomationElement();
    Root.FakeId = "#root"; Root.FakeName = "바탕 화면"; Root.FakeType = System.Windows.Automation.ControlType.Pane; Root.FakeRect = new System.Windows.Rect(0, 0, 100000, 100000);
  }
  // parent "" = 창(바탕 화면 바로 아래). flags: disabled offscreen lazy password noscroll pane badscroll dead (띄어 써서 여러 개)
  public static void Add(string parent, string id, string type, string name, double x, double y, double w, double h, string flags) {
    if (Root == null) Reset();
    System.Windows.Automation.AutomationElement p = parent == "" ? Root : byId[parent];
    System.Windows.Automation.AutomationElement e = new System.Windows.Automation.AutomationElement();
    e.FakeId = id; e.FakeName = name ?? ""; e.FakeType = System.Windows.Automation.ControlType.FakeByName(type);
    e.FakeRect = w < 0 ? System.Windows.Rect.Empty : new System.Windows.Rect(x, y, w, h);
    if (parent == "") e.FakeHandle = nextHandle++;
    e.FakeParent = p; p.FakeKids.Add(e); byId[id] = e;
    Flags(id, flags);
  }
  public static void SetFocus(string id) { Focus = id == "" ? null : byId[id]; }
  public static void Rename(string id, string name) { byId[id].FakeName = name; }
  public static void Flags(string id, string flags) {   // 나중에 바꾸기 (예: 이름으로 찾기에 안 잡히게 "lazy")
    System.Windows.Automation.AutomationElement e = byId[id];
    string f = " " + (flags ?? "") + " ";
    e.FakeEnabled = f.IndexOf(" disabled ", StringComparison.Ordinal) < 0;
    e.FakeOffscreen = f.IndexOf(" offscreen ", StringComparison.Ordinal) >= 0;
    e.FakeLazy = f.IndexOf(" lazy ", StringComparison.Ordinal) >= 0;
    e.FakePassword = f.IndexOf(" password ", StringComparison.Ordinal) >= 0;
    e.FakeBadName = f.IndexOf(" badname ", StringComparison.Ordinal) >= 0;
    e.FakeBadNext = f.IndexOf(" badnext ", StringComparison.Ordinal) >= 0;
    e.FakeBadKids = f.IndexOf(" badkids ", StringComparison.Ordinal) >= 0;
    e.FakeNoScroll = f.IndexOf(" noscroll ", StringComparison.Ordinal) >= 0;
    e.FakePane = f.IndexOf(" pane ", StringComparison.Ordinal) >= 0;
    e.FakeBadScroll = f.IndexOf(" badscroll ", StringComparison.Ordinal) >= 0;
    e.FakeDead = f.IndexOf(" dead ", StringComparison.Ordinal) >= 0;
  }
  // ---- 시간·움직임 (D16): Plan(id, "0:x,y,깃발;500:x,y") = 지금부터 그 ms 뒤에 그 자리·깃발로. OnScroll(id, 같은 글) = ScrollIntoView 를 부르면 그때부터.
  // 시계는 손으로 돌리는 것(Pass — PowerShell 시험의 WaitMs)이 기본, Real = true 면 진짜 시계(녹화기 C# 의 Thread.Sleep). 읽을 때마다 Tick 이 때가 된 것을 옮김
  public static bool Real;
  public static int Clock;
  public static string Scrolled = "";   // ScrollIntoView 를 부른 요소와 때 ("a@1400,b@2100," — 100ms 단위로 내림)
  class Ev { public int At; public string Id, To; }
  static List<Ev> plan = new List<Ev>();
  static Dictionary<string, string> onScroll = new Dictionary<string, string>();
  static int realFrom = Environment.TickCount;
  public static int Now() { return Real ? Environment.TickCount - realFrom : Clock; }
  public static void Pass(int ms) { Clock += ms; Tick(); }
  public static void Plan(string id, string text) {
    foreach (string part in (text ?? "").Split(';')) {
      if (part.Trim() == "") continue;
      int c = part.IndexOf(':'); Ev v = new Ev(); v.At = Now() + int.Parse(part.Substring(0, c)); v.Id = id; v.To = part.Substring(c + 1); plan.Add(v);
    }
  }
  public static void OnScroll(string id, string text) { onScroll[id] = text; }
  public static void ScrollTo(System.Windows.Automation.AutomationElement e) { if (e.FakeBadScroll) throw new InvalidOperationException("가짜: 스크롤 못 함"); Scrolled += e.FakeId + "@" + (Now() / 100 * 100) + ","; string t; if (onScroll.TryGetValue(e.FakeId, out t)) Plan(e.FakeId, t); }
  public static void Tick() {
    if (plan.Count == 0) return;
    int now = Now();
    List<Ev> due = plan.FindAll(delegate (Ev v) { return v.At <= now; });
    if (due.Count == 0) return;
    plan.RemoveAll(delegate (Ev v) { return v.At <= now; });
    foreach (Ev v in due) {
      System.Windows.Automation.AutomationElement e; if (!byId.TryGetValue(v.Id, out e)) continue;
      string[] a = v.To.Split(',');
      e.FakeRect = new System.Windows.Rect(double.Parse(a[0]), double.Parse(a[1]), e.FakeRect.Width, e.FakeRect.Height);
      Flags(v.Id, a.Length > 2 ? a[2] : "");
    }
  }
  public static string IdOf(System.Windows.Automation.AutomationElement e) { return e == null ? "" : e.FakeId; }
  static bool Inside(System.Windows.Automation.AutomationElement e, double x, double y) {
    System.Windows.Rect r = e.FakeRect;
    return !r.IsEmpty && x >= r.X && y >= r.Y && x < r.X + r.Width && y < r.Y + r.Height;
  }
  // 그 점에서 맨 위 창(먼저 넣은 창) 안의 가장 깊은 요소 (같은 깊이면 나중에 넣은 것 = 위에 그려진 것)
  public static System.Windows.Automation.AutomationElement HitTest(double x, double y) {
    if (Root == null) return null;
    foreach (System.Windows.Automation.AutomationElement w in Root.FakeKids) {
      if (!Inside(w, x, y)) continue;
      System.Windows.Automation.AutomationElement cur = w;
      while (true) {
        System.Windows.Automation.AutomationElement next = null;
        for (int i = cur.FakeKids.Count - 1; i >= 0; i--) if (Inside(cur.FakeKids[i], x, y)) { next = cur.FakeKids[i]; break; }
        if (next == null) return cur;
        cur = next;
      }
    }
    return Root;
  }
}
