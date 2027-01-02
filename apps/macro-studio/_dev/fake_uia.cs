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
    public static bool operator ==(Rect a, Rect b) { return a.empty == b.empty && a.x == b.x && a.y == b.y && a.w == b.w && a.h == b.h; }
    public static bool operator !=(Rect a, Rect b) { return !(a == b); }
    public override bool Equals(object o) { return o is Rect && (Rect)o == this; }
    public override int GetHashCode() { return x.GetHashCode() ^ y.GetHashCode(); }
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
  // 값·고름 (D13): 깃발 "val=…"(글자는 %로 싼 것) = 입력칸·고르는 칸의 값, "on" = 체크·고름. 링크·문서의 ValuePattern 은 진짜처럼 주소(URL) → 글자로 읽으면 시험에서 걸림
  public class ValuePattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    public struct ValuePatternInformation { public string Value { get; set; } public bool IsReadOnly { get; set; } }
    readonly AutomationElement e; public ValuePattern(AutomationElement e) { this.e = e; }
    public ValuePatternInformation Current { get { FakeUia.Tick(); e.FakeAlive(); ValuePatternInformation i = new ValuePatternInformation(); i.IsReadOnly = e.FakeRo; i.Value = e.FakeType == ControlType.Hyperlink || e.FakeType == ControlType.Document ? (e.FakeVal != "" ? e.FakeVal : "https://fake.example/" + e.FakeId) : e.FakeVal; return i; } }
  }
  public class TextPattern : BasePattern { public static readonly AutomationPattern Pattern = new AutomationPattern(); }   // 글자를 칠 수 있는 칸인가만 (깃발 edit)
  // 범위 (D19): 깃발 "range=최소,최대,지금" — 날짜·시간 칸의 조각. 아직 안 알려 주면(깃발에 없으면) 진짜처럼 0
  public class RangeValuePattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    public struct RangeValuePatternInformation { public double Minimum { get; set; } public double Maximum { get; set; } public double Value { get; set; } }
    readonly AutomationElement e; public RangeValuePattern(AutomationElement e) { this.e = e; }
    public RangeValuePatternInformation Current { get { FakeUia.Tick(); e.FakeAlive(); RangeValuePatternInformation i = new RangeValuePatternInformation(); i.Minimum = e.FakeMin; i.Maximum = e.FakeMax; i.Value = e.FakeNow; return i; } }
  }
  public enum ToggleState { Off, On, Indeterminate }
  public class TogglePattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    public struct TogglePatternInformation { public ToggleState ToggleState { get; set; } }
    readonly AutomationElement e; public TogglePattern(AutomationElement e) { this.e = e; }
    public TogglePatternInformation Current { get { TogglePatternInformation i = new TogglePatternInformation(); FakeUia.Tick(); e.FakeAlive(); i.ToggleState = e.FakeMix ? ToggleState.Indeterminate : e.FakeOn ? ToggleState.On : ToggleState.Off; return i; } }
    public void Toggle() { e.FakeAlive(); FakeUia.Act("G ", e); if (!FakeUia.Live) e.FakeOn = !e.FakeOn; }
  }
  public class SelectionItemPattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    public struct SelectionItemPatternInformation { public bool IsSelected { get; set; } }
    readonly AutomationElement e; public SelectionItemPattern(AutomationElement e) { this.e = e; }
    public SelectionItemPatternInformation Current { get { SelectionItemPatternInformation i = new SelectionItemPatternInformation(); FakeUia.Tick(); e.FakeAlive(); i.IsSelected = e.FakeOn; return i; } }
    public void Select() { e.FakeAlive(); FakeUia.Act("S ", e); if (!FakeUia.Live) { foreach (AutomationElement k in e.FakeParent.FakeKids) if (k.FakeType == e.FakeType) k.FakeOn = false; e.FakeOn = true; } }
  }
  // 펼침 (D19-2): 깃발 exp·col — 고르는 칸
  public enum ExpandCollapseState { Collapsed, Expanded, PartiallyExpanded, LeafNode }
  public class ExpandCollapsePattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    public struct ExpandCollapsePatternInformation { public ExpandCollapseState ExpandCollapseState { get; set; } }
    readonly AutomationElement e; public ExpandCollapsePattern(AutomationElement e) { this.e = e; }
    public ExpandCollapsePatternInformation Current { get { FakeUia.Tick(); e.FakeAlive(); ExpandCollapsePatternInformation i = new ExpandCollapsePatternInformation(); i.ExpandCollapseState = e.FakeFold > 0 ? ExpandCollapseState.Expanded : ExpandCollapseState.Collapsed; return i; } }
    public void Expand() { e.FakeAlive(); FakeUia.Act("E ", e); }
    public void Collapse() { e.FakeAlive(); FakeUia.Act("X ", e); }
  }
  // 표 (D13): 표(Table·DataGrid)는 머리글 칸의 목록을 알려 줌 = 깃발 lct=열머리글·lct=행머리글 로 그린 칸들 (안쪽 표의 것은 빼고). 깃발 notable = 이 통로가 없는 표
  public class TablePattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern();
    public struct TablePatternInformation {
      public AutomationElement FakeOf;
      public AutomationElement[] GetRowHeaders() { return FakeOf.FakeCaps("행머리글"); }
      public AutomationElement[] GetColumnHeaders() { return FakeOf.FakeCaps("열머리글"); }
    }
    readonly AutomationElement e; public TablePattern(AutomationElement e) { this.e = e; }
    public TablePatternInformation Current { get { TablePatternInformation i = new TablePatternInformation(); i.FakeOf = e; return i; } }
  }
  // 스크롤되는 칸: 깃발 pane = 스크롤될 뿐 · "roll=최대,지금"(픽셀) = 얼마나 내렸는지까지. 내리면 안의 것들이 그만큼 올라감
  public class ScrollPattern : BasePattern {
    public static readonly AutomationPattern Pattern = new AutomationPattern(); public const double NoScroll = -1;
    public struct ScrollPatternInformation { public bool VerticallyScrollable { get; set; } public double VerticalViewSize { get; set; } public double VerticalScrollPercent { get; set; } }
    readonly AutomationElement e; public ScrollPattern(AutomationElement e) { this.e = e; }
    public ScrollPatternInformation Current { get { FakeUia.Tick(); ScrollPatternInformation i = new ScrollPatternInformation(); double h = e.FakeRect.Height; i.VerticallyScrollable = e.FakeRollMax > 0; i.VerticalViewSize = i.VerticallyScrollable ? h * 100 / (h + e.FakeRollMax) : 100; i.VerticalScrollPercent = i.VerticallyScrollable ? e.FakeRoll * 100 / e.FakeRollMax : -1; return i; } }
    public void SetScrollPercent(double x, double y) { if (y < 0) return; double to = Math.Round(e.FakeRollMax * y / 100), d = to - e.FakeRoll; e.FakeRoll = to; foreach (AutomationElement k in e.FakeKids) k.FakeShift(-d); }
  }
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
      if (p == AutomationElement.ClassNameProperty) return string.Equals(e.FakeCls, v as string, StringComparison.Ordinal);
      if (p == AutomationElement.AutomationIdProperty) return string.Equals(e.FakeAid, v as string, (f & PropertyConditionFlags.IgnoreCase) != 0 ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal);
      return false;
    }
  }
  public class NotCondition : Condition {
    readonly Condition c; public NotCondition(Condition c) { this.c = c; }
    public override bool FakeMatch(AutomationElement e) { return !c.FakeMatch(e); }
  }
  public class OrCondition : Condition {
    readonly Condition[] any;
    public OrCondition(params Condition[] c) { any = c; }
    public override bool FakeMatch(AutomationElement e) { foreach (Condition c in any) if (c.FakeMatch(e)) return true; return false; }
  }
  // 한꺼번에 읽기 (D14): Push 한 동안의 FindAll 은 TreeFilter 의 보기로 찾고, 적어 둔 값만 Cached 로 읽힘 (진짜처럼 안 적은 값은 예외)
  public sealed class CacheRequest {
    static readonly Stack<CacheRequest> stack = new Stack<CacheRequest>();
    readonly List<AutomationProperty> props = new List<AutomationProperty>();
    public Condition TreeFilter = Automation.ControlViewCondition; public TreeScope TreeScope = TreeScope.Element;
    public static CacheRequest FakeNow { get { return stack.Count > 0 ? stack.Peek() : null; } }
    public static int FakeDepth { get { return stack.Count; } }
    public bool FakeHas(AutomationProperty p) { return props.Contains(p); }
    public void Add(AutomationProperty p) { if (!props.Contains(p)) props.Add(p); }
    public void Push() { stack.Push(this); }
    public void Pop() { if (stack.Count == 0 || stack.Peek() != this) throw new InvalidOperationException("가짜: CacheRequest 순서가 틀림"); stack.Pop(); }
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
      Group = new ControlType("Group"), Table = new ControlType("Table"), List = new ControlType("List"), Spinner = new ControlType("Spinner"), DataGrid = new ControlType("DataGrid"),
      HeaderItem = new ControlType("HeaderItem"), StatusBar = new ControlType("StatusBar"), Slider = new ControlType("Slider"), ProgressBar = new ControlType("ProgressBar"), Tree = new ControlType("Tree"),
      Menu = new ControlType("Menu"), MenuBar = new ControlType("MenuBar"), Tab = new ControlType("Tab"), ScrollBar = new ControlType("ScrollBar");
    public static ControlType FakeByName(string n) {
      foreach (System.Reflection.FieldInfo fi in typeof(ControlType).GetFields())
        if (fi.IsStatic && fi.FieldType == typeof(ControlType) && fi.Name == n) return (ControlType)fi.GetValue(null);
      throw new ArgumentException("가짜 UIA: 모르는 종류 " + n);
    }
  }
  public struct AutomationElementInformation {
    readonly AutomationElement e; readonly FakeSnap s;   // s = 한꺼번에 읽어 둔 값(Cached), 없으면 지금 값(Current)
    public AutomationElementInformation(AutomationElement e) { this.e = e; s = null; }
    public AutomationElementInformation(AutomationElement e, FakeSnap s) { this.e = e; this.s = s; }
    void Alive() { if (e.FakeDead) throw new ElementNotAvailableException("가짜: 요소가 사라짐"); }
    public string Name { get { if (s != null) { s.Need(AutomationElement.NameProperty); return s.Name; } Alive(); if (e.FakeBadName) throw new ElementNotAvailableException("가짜: 요소가 사라짐"); return e.FakeName; } }
    public string AutomationId { get { if (s != null) { s.Need(AutomationElement.AutomationIdProperty); return s.Aid; } Alive(); return e.FakeAid; } }
    public ControlType ControlType { get { if (s != null) { s.Need(AutomationElement.ControlTypeProperty); return s.Type; } Alive(); return e.FakeType; } }
    public bool IsOffscreen { get { if (s != null) { s.Need(AutomationElement.IsOffscreenProperty); return s.Off; } Alive(); return e.FakeOffscreen; } }
    public bool IsEnabled { get { if (s != null) { s.Need(AutomationElement.IsEnabledProperty); return s.On; } Alive(); return e.FakeEnabled; } }
    public System.Windows.Rect BoundingRectangle { get { if (s != null) { s.Need(AutomationElement.BoundingRectangleProperty); return s.Rect; } Alive(); return e.FakeRect; } }
    public string FrameworkId { get { if (s != null) { s.Need(AutomationElement.FrameworkIdProperty); return s.Fw; } Alive(); return e.FakeFw; } }   // 깃발 "fw=Chrome" (웹 내용)
    public bool IsControlElement { get { Alive(); return !e.FakeRaw; } }
    public int ProcessId { get { for (AutomationElement k = e; k != null; k = k.FakeParent) if (k.FakePid != 0) return k.FakePid; return 1; } }   // 1 = fake_user32 의 다른 창들과 같은 프로그램
    public bool HasKeyboardFocus { get { Alive(); return FakeUia.Focus == e; } }
    public bool IsPassword { get { if (s != null) { s.Need(AutomationElement.IsPasswordProperty); return s.Pass; } return e.FakePassword; } }
    public string ClassName { get { if (s != null) { s.Need(AutomationElement.ClassNameProperty); return s.Cls; } Alive(); return e.FakeCls; } }   // 깃발 "cls=…"(글자는 %로 싼 것) = HTML 의 class
    public string LocalizedControlType { get { Alive(); return e.FakeKindName; } }
    public int NativeWindowHandle { get { return e.FakeHandle; } }
  }
  public class FakeSnap {
    readonly CacheRequest q; public string Name, Aid, Fw, Cls; public ControlType Type; public bool Off, On, Pass; public System.Windows.Rect Rect;
    public FakeSnap(CacheRequest q, AutomationElement e) { this.q = q; Name = e.FakeName; Aid = e.FakeAid; Fw = e.FakeFw; Type = e.FakeType; Off = e.FakeOffscreen; On = e.FakeEnabled; Rect = e.FakeRect; Pass = e.FakePassword; Cls = e.FakeCls; }
    public bool Kids { get { return (q.TreeScope & (TreeScope.Children | TreeScope.Descendants)) != 0; } } public bool Raw { get { return q.TreeFilter == Automation.RawViewCondition; } }
    public void Need(AutomationProperty p) { if (!q.FakeHas(p)) throw new InvalidOperationException("가짜: 한꺼번에 읽기에 안 적은 값"); }
  }
  public class ElementNotAvailableException : SystemException { public ElementNotAvailableException(string m) : base(m) { } }   // 진짜와 같은 이름
  public class AutomationElementCollection : IEnumerable {
    readonly List<AutomationElement> list;
    public AutomationElementCollection(List<AutomationElement> l) { list = l; }
    public int Count { get { return list.Count; } }
    public AutomationElement this[int i] { get { return list[i]; } }
    public IEnumerator GetEnumerator() { return list.GetEnumerator(); }
  }
  public sealed class AutomationElement {
    public static readonly AutomationProperty NameProperty = new AutomationProperty(), ControlTypeProperty = new AutomationProperty(), AutomationIdProperty = new AutomationProperty(),
      BoundingRectangleProperty = new AutomationProperty(), IsOffscreenProperty = new AutomationProperty(), IsEnabledProperty = new AutomationProperty(), FrameworkIdProperty = new AutomationProperty(), IsPasswordProperty = new AutomationProperty(), ClassNameProperty = new AutomationProperty();
    static int nextRid = 1; readonly int rid = nextRid++;
    public int[] GetRuntimeId() { if (FakeDead) throw new ElementNotAvailableException("가짜: 요소가 사라짐"); return new int[] { 42, rid }; }
    public string FakeId = "", FakeName = "", FakeAid = "", FakeFw = "";   // FakeAid = AutomationId (웹에선 HTML id): 깃발 "aid=empNm"
    public bool FakeRaw;   // 전체 보기(RawView)에만 나옴: 깃발 "raw" (크로미움의 표 칸 안 글자)
    public string FakeVal = "", FakeLct = "", FakeCls = ""; public bool FakeOn, FakeNoVal, FakeMix, FakeTog; public int FakeFold = -1;   // 값 · 종류 이름 · 체크/고름 · 값을 알려 주지 않음(깃발 noval)
    // 종류 이름: 크로미움은 행 머리글에만 '행 헤더'를 붙이고 열 머리글·칸·줄은 윈도우의 기본값에 맡김 → 여기선 모두 '항목'(표의 머리글 목록을 안 쓰면 못 가림). notable 표는 깃발에 적은 말 그대로
    public bool FakeNoTable; public bool FakeGrid { get { return FakeType == ControlType.Table || FakeType == ControlType.DataGrid; } }
    public string FakeKindName { get { if (FakeLct == "") return FakeType.ProgrammaticName; AutomationElement p = FakeParent; while (p != null && !p.FakeGrid) p = p.FakeParent; return p == null || p.FakeNoTable ? FakeLct : FakeLct == "행머리글" ? "행 헤더" : "항목"; } }
    public AutomationElement[] FakeCaps(string lct) { List<AutomationElement> r = new List<AutomationElement>(); FakeUia.Finds++; Caps(lct, r); return r.ToArray(); }
    void Caps(string lct, List<AutomationElement> r) { foreach (AutomationElement k in FakeKids) { if (k.FakeLct == lct) r.Add(k); if (!k.FakeGrid) k.Caps(lct, r); } }
    FakeSnap snap;
    // 나무 통째로 한 번에 (D13): 진짜는 새 요소들을 돌려주지만 여기선 같은 것에 사본을 붙임. 안 적은 것을 읽으면 예외
    public AutomationElement GetUpdatedCache(CacheRequest q) { FakeUia.Tick(); FakeUia.Finds++; if (FakeUia.RawDelay > 0) System.Threading.Thread.Sleep(FakeUia.RawDelay); Snap(q); return this; }
    void Snap(CacheRequest q) { snap = new FakeSnap(q, this); if ((q.TreeScope & TreeScope.Descendants) != 0) foreach (AutomationElement k in FakeKids) k.Snap(q); }
    public AutomationElementCollection CachedChildren { get {
      if (snap == null || !snap.Kids) throw new InvalidOperationException("가짜: 자식을 한꺼번에 읽지 않음");
      List<AutomationElement> r = new List<AutomationElement>(); foreach (AutomationElement k in FakeKids) if (!k.FakeLazy && (snap.Raw || !k.FakeRaw)) r.Add(k); return new AutomationElementCollection(r);
    } }
    public AutomationElementInformation Cached { get { if (snap == null) throw new InvalidOperationException("가짜: 한꺼번에 읽은 값이 없음"); return new AutomationElementInformation(this, snap); } }
    public ControlType FakeType;
    public bool FakeNoScroll, FakePane, FakeBadScroll, FakeDead;   // FakeBadScroll = ScrollIntoView 가 예외 · FakeDead = 요소가 사라짐(모든 값 읽기가 예외)
    public bool FakeEnabled = true, FakeOffscreen, FakeLazy, FakePassword, FakeBadName, FakeBadNext, FakeBadKids, FakeBadVal;   // FakeBadVal = 값·고름을 물으면 예외 · FakeBadName = 이름을 읽으면 예외 · FakeBadNext/FakeBadKids = 다음 형제·첫 자식으로 가면 예외(도는 중 사라진 요소 — PC 점검 시험. 속성 예외는 PowerShell 이 삼키지만 메서드 예외는 그대로 남)   // FakeLazy = 이름으로 찾기(FindAll)에 안 잡힘 (브라우저가 아직 정보를 안 준 요소)
    public System.Windows.Rect FakeRect; public double FakeRollMax, FakeRoll;
    public void FakeShift(double d) { FakeRect = new System.Windows.Rect(FakeRect.X, FakeRect.Y + d, FakeRect.Width, FakeRect.Height); foreach (AutomationElement k in FakeKids) k.FakeShift(d); }
    public double FakeMin, FakeMax, FakeNow; public bool FakeRange, FakeRo, FakeEdit;   // 범위(D19) · 읽기 전용 · 글자를 칠 수 있음
    public void FakeAlive() { if (FakeDead) throw new ElementNotAvailableException("가짜: 요소가 사라짐"); }
    public void SetFocus() { FakeAlive(); FakeUia.FocusTo(this); }
    public int FakeHandle, FakePid, FakeZ;   // FakeZ = 겹친 순서(z-index): 큰 것이 위 (D17)
    public AutomationElement FakeParent;
    public List<AutomationElement> FakeKids = new List<AutomationElement>();
    public static AutomationElement RootElement { get { return FakeUia.Root; } }
    public static AutomationElement FocusedElement { get { FakeUia.Tick(); if (FakeUia.FocusLag > 0) System.Threading.Thread.Sleep(FakeUia.FocusLag); return FakeUia.Focus; } }
    public static AutomationElement FromPoint(System.Windows.Point p) { FakeUia.Starts++; if (FakeUia.Boom) throw new InvalidOperationException("가짜: 못 물어봄"); if (FakeUia.Lag > 0) System.Threading.Thread.Sleep(FakeUia.Lag); if (FakeUia.Under != "") return FakeUia.At(FakeUia.Under); if (FakeUia.Live) FakeUia.Sync(false); AutomationElement e = FakeUia.Rough ? FakeUia.Guess(p.X, p.Y) : FakeUia.HitTest(p.X, p.Y); while (FakeUia.Ctl && e != null && e.FakeRaw && e.FakeParent != null) e = e.FakeParent; if (FakeUia.Boxy) for (AutomationElement k = e; k != null; k = k.FakeParent) if (k.FakeType == ControlType.Menu || k.FakeType == ControlType.List) return k; return e; }
    public static AutomationElement FromHandle(IntPtr h) { foreach (AutomationElement k in FakeUia.Root.FakeKids) if (k.FakeHandle != 0 && k.FakeHandle == h.ToInt32()) return k; return null; }
    public AutomationElementInformation Current { get { FakeUia.Tick(); return new AutomationElementInformation(this); } }
    public bool TryGetCurrentPattern(AutomationPattern p, out object o) {
      o = null; if (FakeBadVal) throw new InvalidOperationException("가짜: 요소가 사라짐(값)");
      if (p == ScrollItemPattern.Pattern && !FakeNoScroll) o = new ScrollItemPattern(this);
      else if (p == ScrollPattern.Pattern && FakePane) o = new ScrollPattern(this);
      else if (p == TablePattern.Pattern && FakeGrid && !FakeNoTable) o = new TablePattern(this);
      else if (p == ValuePattern.Pattern && !FakeNoVal && (FakeType == ControlType.Edit || FakeType == ControlType.ComboBox || FakeType == ControlType.Spinner || FakeType == ControlType.Hyperlink || FakeType == ControlType.Document)) o = new ValuePattern(this);
      else if (p == RangeValuePattern.Pattern && FakeRange) o = new RangeValuePattern(this);
      else if (p == TextPattern.Pattern && FakeEdit) o = new TextPattern();
      else if (p == ExpandCollapsePattern.Pattern && FakeFold >= 0) o = new ExpandCollapsePattern(this);
      else if (p == TogglePattern.Pattern && (FakeType == ControlType.CheckBox || FakeTog)) o = new TogglePattern(this);
      else if (p == SelectionItemPattern.Pattern && (FakeType == ControlType.RadioButton || FakeType == ControlType.ListItem || FakeType == ControlType.TabItem || FakeType == ControlType.DataItem)) o = new SelectionItemPattern(this);
      return o != null;
    }
    public AutomationElementCollection FindAll(TreeScope s, Condition c) { return FindAll(s, c, true); }
    AutomationElementCollection FindAll(TreeScope s, Condition c, bool all) {
      if (all && FakeUia.FindDelay > 0) System.Threading.Thread.Sleep(FakeUia.FindDelay);
      List<AutomationElement> r = new List<AutomationElement>();
      FakeUia.Tick(); FakeUia.Finds++;
      CacheRequest q = CacheRequest.FakeNow; bool raw = q != null && q.TreeFilter == Automation.RawViewCondition;
      if (raw && FakeUia.RawDelay > 0) System.Threading.Thread.Sleep(FakeUia.RawDelay);
      if (s == TreeScope.Children && FakeUia.Live) Near(this, c, r);
      else if (s == TreeScope.Children) { foreach (AutomationElement k in FakeKids) if (!k.FakeLazy && (raw || !k.FakeRaw) && c.FakeMatch(k)) r.Add(k); }
      else Walk(this, c, r, raw);
      if (s == TreeScope.Children && this != FakeUia.Root && r.Count > 1) r.RemoveAt(0);   // 진짜 엣지: 날짜 칸 묶음에 자식을 물으면 맨 앞 조각을 빠뜨림 → 창 안에서는 이 방법을 쓰면 안 됨
      if (q != null) foreach (AutomationElement k in r) k.snap = new FakeSnap(q, k);
      return new AutomationElementCollection(r);
    }
    static void Near(AutomationElement e, Condition c, List<AutomationElement> r) { foreach (AutomationElement k in e.FakeKids) { if (k.FakeRaw) Near(k, c, r); else if (c.FakeMatch(k)) r.Add(k); } }   // 기본 보기의 자식: raw 요소 밑의 것은 한 단계 올라옴
    static void Walk(AutomationElement e, Condition c, List<AutomationElement> r, bool raw) {   // 보통 보기에선 raw 요소는 빼고 그 자식은 이어서 봄
      foreach (AutomationElement k in e.FakeKids) { if (k.FakeLazy) continue; if ((raw || !k.FakeRaw) && c.FakeMatch(k)) r.Add(k); Walk(k, c, r, raw); }
    }
    public AutomationElement FindFirst(TreeScope s, Condition c) { AutomationElementCollection a = FindAll(s, c, false); return a.Count > 0 ? a[0] : null; }
  }
  public sealed class TreeWalker {
    public static readonly TreeWalker ControlViewWalker = new TreeWalker(), RawViewWalker = new TreeWalker();
    public AutomationElement GetParent(AutomationElement e) { AutomationElement p = e == null ? null : e.FakeParent; while (FakeUia.Live && this == ControlViewWalker && p != null && p.FakeRaw) p = p.FakeParent; return p; }   // 살아 있는 화면(D19)에선 기본 보기가 raw 를 건너뜀 (진짜처럼)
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
  public static class Automation {
    public static readonly Condition RawViewCondition = new Condition(), ControlViewCondition = new Condition();
    public static bool Compare(AutomationElement a, AutomationElement b) { return a != null && ReferenceEquals(a, b); }
  }
}

public static class FakeUia {
  public static int Finds;   // FindAll 을 부른 횟수
  public static volatile int FindDelay;   // FindAll 이 걸리는 시간(ms): 요소가 아주 많은 페이지
  public static int RawDelay;   // 전체 보기(RawView) FindAll 이 걸리는 시간(ms, 진짜 시계) — 느린 화면에서 시간 제한 시험용
  public static System.Windows.Automation.AutomationElement Root, Focus;
  static Dictionary<string, System.Windows.Automation.AutomationElement> byId = new Dictionary<string, System.Windows.Automation.AutomationElement>();
  static int nextHandle = 1000;
  public static void Reset() {
    Under = ""; FindDelay = 0;
    hov = null; soon.Clear(); Asks = Starts = 0; Slow = 20; Boom = false;
    byId.Clear(); nextHandle = 1000; Focus = null; plan.Clear(); onScroll.Clear(); withScroll.Clear(); Scrolled = ""; Clock = 0; realFrom = Environment.TickCount;
    Root = new System.Windows.Automation.AutomationElement();
    Root.FakeId = "#root"; Root.FakeName = "바탕 화면"; Root.FakeType = System.Windows.Automation.ControlType.Pane; Root.FakeRect = new System.Windows.Rect(0, 0, 100000, 100000);
  }
  // parent "" = 창(바탕 화면 바로 아래). flags: disabled offscreen lazy password noscroll pane badscroll dead raw aid=… val=… on lct=… noval badval notable z=… (띄어 써서 여러 개)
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
  // 나무 여러 그루를 파일에서 한 번에 (무작위 배치 시험이 빨리 끝나게): 한 줄 = 한 요소(탭으로 나눔), "#" 줄 = 새 나무
  static List<List<string[]>> trees = new List<List<string[]>>();
  public static void Load(string path) {
    trees.Clear();
    foreach (string line in System.IO.File.ReadAllLines(path)) { if (line == "#") trees.Add(new List<string[]>()); else if (line.Length > 0) trees[trees.Count - 1].Add(line.Split('\t')); }
  }
  public static void Use(int n, string focus) {
    Reset();
    foreach (string[] a in trees[n]) Add(a[0], a[1], a[2], a[3].Replace('\u2424', '\n'), double.Parse(a[4]), double.Parse(a[5]), double.Parse(a[6]), double.Parse(a[7]), a[8]);
    SetFocus(focus);
  }
  public static void SetFocus(string id) { Focus = id == "" ? null : byId[id]; }
  public static void Rename(string id, string name) { byId[id].FakeName = name; }
  public static void Flags(string id, string flags) {   // 나중에 바꾸기 (예: 이름으로 찾기에 안 잡히게 "lazy")
    System.Windows.Automation.AutomationElement e = byId[id];
    string f = " " + (flags ?? "") + " ";
    e.FakeEnabled = f.IndexOf(" disabled ", StringComparison.Ordinal) < 0;
    e.FakeOffscreen = f.IndexOf(" offscreen ", StringComparison.Ordinal) >= 0;
    e.FakeLazy = f.IndexOf(" lazy ", StringComparison.Ordinal) >= 0;
    { int z = f.IndexOf(" z=", StringComparison.Ordinal); if (z >= 0) e.FakeZ = int.Parse(f.Substring(z + 3).Split(' ')[0]); }
    e.FakePassword = f.IndexOf(" password ", StringComparison.Ordinal) >= 0;
    e.FakeBadName = f.IndexOf(" badname ", StringComparison.Ordinal) >= 0;
    e.FakeBadNext = f.IndexOf(" badnext ", StringComparison.Ordinal) >= 0;
    e.FakeBadKids = f.IndexOf(" badkids ", StringComparison.Ordinal) >= 0;
    e.FakeNoScroll = f.IndexOf(" noscroll ", StringComparison.Ordinal) >= 0;
    e.FakePane = f.IndexOf(" pane ", StringComparison.Ordinal) >= 0;
    e.FakeNoTable = f.IndexOf(" notable ", StringComparison.Ordinal) >= 0;
    e.FakeBadScroll = f.IndexOf(" badscroll ", StringComparison.Ordinal) >= 0;
    e.FakeDead = f.IndexOf(" dead ", StringComparison.Ordinal) >= 0;
    e.FakeNoVal = f.IndexOf(" noval ", StringComparison.Ordinal) >= 0;
    e.FakeBadVal = f.IndexOf(" badval ", StringComparison.Ordinal) >= 0;
    e.FakeOn = f.IndexOf(" on ", StringComparison.Ordinal) >= 0;
    e.FakeMix = f.IndexOf(" mix ", StringComparison.Ordinal) >= 0; e.FakeTog = f.IndexOf(" tog ", StringComparison.Ordinal) >= 0; e.FakeFold = f.IndexOf(" exp ", StringComparison.Ordinal) >= 0 ? 1 : f.IndexOf(" col ", StringComparison.Ordinal) >= 0 ? 0 : -1;   // 일부만 · 켜고 끄는 단추 · 펼침/접힘
    int va = f.IndexOf(" val=", StringComparison.Ordinal); if (va >= 0) e.FakeVal = Uri.UnescapeDataString(f.Substring(va + 5, f.IndexOf(' ', va + 5) - va - 5));
    int cl = f.IndexOf(" cls=", StringComparison.Ordinal); if (cl >= 0) e.FakeCls = Uri.UnescapeDataString(f.Substring(cl + 5, f.IndexOf(' ', cl + 5) - cl - 5));
    int lc = f.IndexOf(" lct=", StringComparison.Ordinal); if (lc >= 0) e.FakeLct = f.Substring(lc + 5, f.IndexOf(' ', lc + 5) - lc - 5);
    if (f.IndexOf(" raw ", StringComparison.Ordinal) >= 0) e.FakeRaw = true;   // 한번 정하면 그대로 (움직임의 깃발에 다시 안 적어도)
    e.FakeRo = f.IndexOf(" ro ", StringComparison.Ordinal) >= 0; e.FakeEdit = f.IndexOf(" edit ", StringComparison.Ordinal) >= 0;
    int ro = f.IndexOf(" roll=", StringComparison.Ordinal); if (ro >= 0) { string[] q = f.Substring(ro + 6, f.IndexOf(' ', ro + 6) - ro - 6).Split(','); e.FakePane = true; e.FakeRollMax = double.Parse(q[0]); e.FakeRoll = double.Parse(q[1]); }
    int ra = f.IndexOf(" range=", StringComparison.Ordinal); if (ra >= 0) { string[] q = f.Substring(ra + 7, f.IndexOf(' ', ra + 7) - ra - 7).Split(','); e.FakeRange = true; e.FakeMin = double.Parse(q[0]); e.FakeMax = double.Parse(q[1]); e.FakeNow = double.Parse(q[2]); }
    int fw = f.IndexOf(" fw=", StringComparison.Ordinal); if (fw >= 0) e.FakeFw = f.Substring(fw + 4, f.IndexOf(' ', fw + 4) - fw - 4);
    int at = f.IndexOf(" aid=", StringComparison.Ordinal); if (at >= 0) e.FakeAid = f.Substring(at + 5, f.IndexOf(' ', at + 5) - at - 5);
  }
  // ---- 살아 있는 화면 (D19): 진짜 크로미움(_dev/live_uia.mjs)과 표준 입출력으로 이어, 물을 때마다 지금 화면의 나무로 맞춤. "?T" = 나무, 그 밖(?K 키 · ?U 글자 · ?F 키보드 옮기기 · ?M 누르기 · ?P 클립보드)은 브라우저가 함
  public static bool Live; static int syncAt = -1000;
  static readonly object wire = new object();
  public static string Ask(string line) { lock (wire) { Console.Out.Write("?" + line + "\n"); Console.Out.Flush(); syncAt = -1000; return Console.In.ReadLine(); } }
  public static string Acts = "";   // 요소에 바로 시킨 일 (켜고 끄기 G · 고르기 S · 펼치기 E · 접기 X)
  public static void Act(string op, System.Windows.Automation.AutomationElement e) { Acts += op + e.FakeId + ";"; if (Live) Ask(op + e.FakeId); }
  public static void FocusTo(System.Windows.Automation.AutomationElement e) { if (Live) Ask("F " + e.FakeId); else Focus = e; }
  public static void Sync(bool now) { lock (wire) Sync1(now); }
  static void Sync1(bool now) {
    if (!now && Environment.TickCount - syncAt < 25 && syncAt >= 0) return;
    string line = Ask("T"); syncAt = Environment.TickCount;
    if (Root == null) Reset();
    HashSetLike live = new HashSetLike(); Root.FakeKids.Clear(); foreach (System.Windows.Automation.AutomationElement k in byId.Values) k.FakeKids.Clear();
    Focus = null;
    foreach (string one in line.Split('\u241E')) {
      string[] a = one.Split('\t'); if (a.Length < 9) continue;
      System.Windows.Automation.AutomationElement e;
      if (byId.TryGetValue(a[1], out e)) {
        e.FakeParent = a[0] == "" ? Root : byId[a[0]]; e.FakeParent.FakeKids.Add(e); e.FakeName = a[3]; e.FakeRange = false;
        e.FakeRect = new System.Windows.Rect(double.Parse(a[4]), double.Parse(a[5]), double.Parse(a[6]), double.Parse(a[7])); e.FakeVal = ""; Flags(a[1], a[8]);
      } else Add(a[0], a[1], a[2], a[3], double.Parse(a[4]), double.Parse(a[5]), double.Parse(a[6]), double.Parse(a[7]), a[8]);
      live.Add(a[1]); if ((" " + a[8] + " ").IndexOf(" focus ", StringComparison.Ordinal) >= 0) Focus = byId[a[1]];
    }
    List<string> gone = new List<string>(); foreach (string id in byId.Keys) if (!live.Has(id)) gone.Add(id);
    foreach (string id in gone) { byId[id].FakeDead = true; byId.Remove(id); }
  }
  class HashSetLike { readonly Dictionary<string, bool> d = new Dictionary<string, bool>(); public void Add(string s) { d[s] = true; } public bool Has(string s) { return d.ContainsKey(s); } }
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
  static Dictionary<string, List<string[]>> withScroll = new Dictionary<string, List<string[]>>();
  public static void With(string id, string other, string text) { if (!withScroll.ContainsKey(id)) withScroll[id] = new List<string[]>(); withScroll[id].Add(new string[] { other, text }); }   // id 를 굴리면 other 도 같이 옮겨짐
  public static void ScrollTo(System.Windows.Automation.AutomationElement e) { if (e.FakeBadScroll) throw new InvalidOperationException("가짜: 스크롤 못 함"); Scrolled += e.FakeId + "@" + (Now() / 100 * 100) + ","; string t; if (onScroll.TryGetValue(e.FakeId, out t)) Plan(e.FakeId, t); List<string[]> also; if (withScroll.TryGetValue(e.FakeId, out also)) foreach (string[] a in also) Plan(a[0], a[1]); }
  public static void Tick() {
    if (Live) Sync(false);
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
  public static System.Windows.Automation.AutomationElement At(string id) { return byId[id]; }
  public static bool Ctl;   // 가리킨 자리를 기본 보기(ControlView)의 요소로 돌려줌 — 진짜 윈도우는 표 칸 안의 글자 대신 그 칸을 알려 줄 수 있음
  public static string IdOf(System.Windows.Automation.AutomationElement e) { return e == null ? "" : e.FakeId; }
  static bool Inside(System.Windows.Automation.AutomationElement e, double x, double y) {
    System.Windows.Rect r = e.FakeRect;
    return !r.IsEmpty && x >= r.X && y >= r.Y && x < r.X + r.Width && y < r.Y + r.Height;
  }
  // 그 점에서 맨 위 창(먼저 넣은 창) 안의 가장 깊은 요소 (같은 깊이면 나중에 넣은 것 = 위에 그려진 것)
  public static int FocusLag;   // 느린 PC: 키보드가 있는 칸을 묻는 데 걸리는 ms
  public static int Lag;   // 느린 PC: 그 자리의 요소를 묻는 데 걸리는 ms
  // 크로미움처럼 (D17): 그 자리를 처음 물으면 겹친 순서를 안 보고(나무에서 뒤에 오는 것) 대충 답하고, 정말 보이는 것은 20ms 쯤 뒤에 알게 됨 → 다음에 그 요소 안을 물으면 그것(그사이 화면이 바뀌었으면 옛 답)
  public static string Under = "";   // 자리로 물으면 늘 이 요소라고 답함 (엣지 알림창: 밑에 깔린 쪽이 답함, K6)
  public static bool Boxy;   // 진짜 엣지(r42): 마우스가 메뉴·목록 상자에 닿은 뒤로는 항목을 가리켜도 상자라고만 답함
  public static bool Rough; public static volatile bool Boom; public static volatile int Asks, Starts; public static int Slow = 20;   // Asks = 답한 횟수 · Starts = 묻기 시작한 횟수 · Boom = 물으면 예외 · Slow = 바쁜 페이지(정말 보이는 것을 알기까지 ms)
  static System.Windows.Automation.AutomationElement hov; static readonly List<KeyValuePair<int, System.Windows.Automation.AutomationElement>> soon = new List<KeyValuePair<int, System.Windows.Automation.AutomationElement>>(); static readonly object gate = new object();
  public static System.Windows.Automation.AutomationElement Guess(double x, double y) {
    lock (gate) {
      while (soon.Count > 0 && Environment.TickCount - soon[0].Key >= 0) { hov = soon[0].Value; soon.RemoveAt(0); }
      System.Windows.Automation.AutomationElement a = hov != null && !hov.FakeDead && Inside(hov, x, y) ? hov : HitTest(x, y, true);
      soon.Add(new KeyValuePair<int, System.Windows.Automation.AutomationElement>(Environment.TickCount + Slow, HitTest(x, y))); Asks++; return a;
    }
  }
  public static System.Windows.Automation.AutomationElement HitTest(double x, double y) { return HitTest(x, y, false); }
  static bool Deep(System.Windows.Automation.AutomationElement e, double x, double y) { return Inside(e, x, y) || (Live && !e.FakeDead && e.FakeRect.Width * e.FakeRect.Height > 0 && e.FakeKids.Exists(k => Deep(k, x, y))); }   // 진짜 화면: 부모 네모 밖으로 펼쳐진 것(메뉴)도 맞음. 크기가 0 인 것(안을 잘라 숨긴 칸)의 안은 아님
  static System.Windows.Automation.AutomationElement HitTest(double x, double y, bool flat) {
    if (Root == null) return null;
    foreach (System.Windows.Automation.AutomationElement c in byId.Values) if (c.FakeFold == 1) foreach (System.Windows.Automation.AutomationElement k in byId.Values)   // 펼친 <select> 의 보기: 칸 밖의 다른 창에 그려짐 (맨 위)
      if (k.FakeType == System.Windows.Automation.ControlType.ListItem && !k.FakeDead && (k.FakeParent == c || (k.FakeParent != null && k.FakeParent.FakeParent == c)) && Inside(k, x, y)) return k;
    foreach (System.Windows.Automation.AutomationElement w in Root.FakeKids) {
      if (!Inside(w, x, y)) continue;
      System.Windows.Automation.AutomationElement cur = w;
      while (true) {
        System.Windows.Automation.AutomationElement next = null;
        for (int i = cur.FakeKids.Count - 1; i >= 0; i--) if (Deep(cur.FakeKids[i], x, y) && (next == null || (!flat && cur.FakeKids[i].FakeZ > next.FakeZ))) next = cur.FakeKids[i];
        if (next == null) return cur;
        cur = next;
      }
    }
    return Root;
  }
}
