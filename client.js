/**
 * dsh-bola-guard — Browser UI (Apple HIG BOLA Guard Workbench, zero external deps).
 */
window.__ModuleLoader__.load({
  id: "dsh-bola-guard",
  factory: (require) => {
    const React = require("react");
    const { useState, useEffect, useCallback } = React;
    const h = React.createElement;

    const PANEL_ID = "dsh-bola-guard-panel";
    const SIDE_ID = "dsh-bola-guard-side";
    const API_BASE = "/dsh-bola-guard/api";
    const STYLE_ID = "dsh-bola-guard-style";

    const I18N = {
      "en": {
        "filesScanned": "Files",
        "critical": "Critical",
        "liveAlerts": "Live Alerts",
        "scanning": "Auditing...",
        "title": "BOLA Guard",
        "subtitle": "Unscoped findById / Delete · Client-Trusted tenantId · Sequential IDs · Ownership Scope",
        "auditTab": "IDOR / BOLA Gaps",
        "guardTab": "Scoped Query Gen",
        "hits": "BOLA Gaps",
        "scanBtn": "Audit Object Auth",
        "genBtn": "Generate Scoped Queries",
        "noScan": "Click Audit Object Auth to find endpoints where changing ?id=42 reads or deletes another user's record.",
        "cleanMsg": "All queried object lookups and mutations enforce ownership or tenant scoping."
      },
      "zh": {
        "filesScanned": "已扫文件",
        "critical": "高危",
        "liveAlerts": "写入告警",
        "scanning": "正在审计...",
        "title": "BOLA Guard 对象越权盾",
        "subtitle": "裸主键查库与删改 · 轻信请求体 tenantId · 自增 ID 枚举 · 归属作用域校验",
        "auditTab": "越权隐患",
        "guardTab": "作用域查询生成",
        "hits": "越权隐患",
        "scanBtn": "审计对象越权",
        "genBtn": "生成作用域查询",
        "noScan": "点击「审计对象越权」，抓出把 URL 里的 /orders/42 改成 43 就能看别人订单的接口。",
        "cleanMsg": "未发现缺归属校验的主键读写或轻信客户端 tenantId 的跨租户越权！"
      }
    };

    const CSS = `
.bg-root { --bg-bg:#f5f5f7; --bg-surface:#ffffff; --bg-glass:rgba(255,255,255,0.78); --bg-fill:rgba(118,118,128,0.12); --bg-border:rgba(60,60,67,0.12); --bg-text:#1d1d1f; --bg-text-2:rgba(29,29,31,0.68); --bg-blue:#0071e3; --bg-green:#248a3d; --bg-red:#d70015; --bg-red-tint:rgba(255,59,48,0.14); --bg-font:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC",sans-serif; --bg-mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-family:var(--bg-font); color:var(--bg-text); background:var(--bg-bg); height:100%; display:flex; flex-direction:column; overflow:hidden; -webkit-font-smoothing:antialiased; }
html.dark .bg-root,[data-theme="dark"] .bg-root,[data-color-mode="dark"] .bg-root { --bg-bg:#000000; --bg-surface:#1c1c1e; --bg-glass:rgba(28,28,30,0.78); --bg-fill:rgba(118,118,128,0.24); --bg-border:rgba(255,255,255,0.12); --bg-text:#f5f5f7; --bg-text-2:rgba(245,245,247,0.70); --bg-blue:#0a84ff; --bg-green:#30d158; --bg-red:#ff453a; --bg-red-tint:rgba(255,69,58,0.18); }
@media (prefers-color-scheme:dark) { .bg-root { --bg-bg:#000000; --bg-surface:#1c1c1e; --bg-glass:rgba(28,28,30,0.78); --bg-fill:rgba(118,118,128,0.24); --bg-border:rgba(255,255,255,0.12); --bg-text:#f5f5f7; --bg-text-2:rgba(245,245,247,0.70); --bg-blue:#0a84ff; --bg-green:#30d158; --bg-red:#ff453a; --bg-red-tint:rgba(255,69,58,0.18); } }
.bg-num { font-variant-numeric:tabular-nums; }
.bg-bar { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 16px; background:var(--bg-glass); backdrop-filter:blur(20px) saturate(180%); border-bottom:1px solid var(--bg-border); flex-wrap:wrap; }
.bg-seg { display:inline-flex; padding:2px; gap:2px; background:var(--bg-fill); border-radius:10px; }
.bg-seg button { border:0; background:transparent; color:var(--bg-text-2); font-size:12px; font-weight:500; padding:4px 10px; border-radius:8px; cursor:pointer; }
.bg-seg button[aria-selected="true"] { background:var(--bg-surface); color:var(--bg-text); box-shadow:0 1px 3px rgba(0,0,0,0.12); }
.bg-btn { border:0; border-radius:9999px; font-size:12px; font-weight:500; padding:6px 13px; cursor:pointer; background:var(--bg-fill); color:var(--bg-text); }
.bg-btn-primary { background:var(--bg-blue); color:#fff; }
.bg-body { flex:1; overflow-y:auto; padding:14px 16px; display:flex; flex-direction:column; gap:12px; }
.bg-bento { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:10px; }
.bg-card { background:var(--bg-surface); border:1px solid var(--bg-border); border-radius:14px; padding:13px 15px; }
.bg-kpi-label { font-size:11px; color:var(--bg-text-2); font-weight:500; }
.bg-kpi-val { font-size:21px; font-weight:600; letter-spacing:-0.025em; margin-top:3px; }
.bg-pill { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:9999px; font-size:11px; font-weight:600; border:1px solid var(--bg-border); background:var(--bg-fill); cursor:pointer; }
.bg-badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:9999px; font-size:11px; font-weight:600; }
.bg-area { width:100%; min-height:110px; box-sizing:border-box; background:var(--bg-fill); border:1px solid transparent; border-radius:10px; padding:9px 11px; color:var(--bg-text); font-family:var(--bg-mono); font-size:12px; outline:none; resize:vertical; }
`;

    function ensureStyle() { if (typeof document !== "undefined" && !document.getElementById(STYLE_ID)) { const el = document.createElement("style"); el.id = STYLE_ID; el.textContent = CSS; document.head.appendChild(el); } }
    function GlyphIcon({ size = 18 }) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: "M12 4L19 8L19 16L12 20L5 16L5 8L12 4M9 12L11 14L15 10" })
      );
    }
    async function apiFetch(route, opts = {}) { const res = await fetch(`${API_BASE}${route}`, { headers: { "Content-Type": "application/json", ...(opts.headers || {}) }, ...opts }); return res.json(); }
    class ErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null }; }
      static getDerivedStateFromError(error) { return { error }; }
      render() { return this.state.error ? h("div", { className: "bg-root", style: { padding: 16 } }, String(this.state.error.message || this.state.error)) : this.props.children; }
    }

    function MainPanel({ defaultLang = "zh" }) {
      const [lang, setLang] = useState(defaultLang);
      const t = I18N[lang] || I18N.en;
      const [tab, setTab] = useState("audit");
      const [state, setState] = useState(null);
      const [scan, setScan] = useState(null);
      const [ifaceIn, setIfaceIn] = useState("order:tenantId,userId");
      const [gRes, setGRes] = useState(null);
      const [busy, setBusy] = useState(false);

      useEffect(() => { ensureStyle(); }, []);
      const refresh = useCallback(async () => { try { const r = await apiFetch("/state"); if (r?.ok) { setState(r); if (r.lastScan) setScan(r.lastScan); } } catch {} }, []);
      useEffect(() => { refresh(); }, [refresh]);

      async function runScan() { setBusy(true); try { const r = await apiFetch("/scan", { method: "POST", body: JSON.stringify({}) }); if (r?.ok) setScan(r); } finally { setBusy(false); } }
      async function genGuard() { setBusy(true); try { setGRes(await apiFetch("/generate", { method: "POST", body: JSON.stringify({ input: ifaceIn }) })); } finally { setBusy(false); } }

      return h("div", { className: "bg-root" },
        h("div", { className: "bg-bar" },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10 } }, h(GlyphIcon, { size: 19 }),
            h("div", null, h("div", { style: { fontSize: 14, fontWeight: 600, letterSpacing: "-0.02em" } }, t.title), h("div", { style: { fontSize: 11, color: "var(--bg-text-2)" } }, t.subtitle))
          ),
          h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
            h("div", { className: "bg-seg" },
              h("button", { "aria-selected": tab === "audit", onClick: () => setTab("audit") }, t.auditTab),
              h("button", { "aria-selected": tab === "guard", onClick: () => setTab("guard") }, t.guardTab)
            ),
            h("button", { className: "bg-btn", onClick: () => setLang(lang === "zh" ? "en" : "zh") }, lang === "zh" ? "EN" : "中文"),
            h("button", { className: "bg-btn bg-btn-primary", disabled: busy, onClick: runScan }, busy ? t.scanning : t.scanBtn)
          )
        ),
        h("div", { className: "bg-body" },
          h("div", { className: "bg-bento bg-num" },
            h("div", { className: "bg-card" }, h("div", { className: "bg-kpi-label" }, t.filesScanned), h("div", { className: "bg-kpi-val" }, scan?.filesScanned ?? 0)),
            h("div", { className: "bg-card" }, h("div", { className: "bg-kpi-label" }, t.hits), h("div", { className: "bg-kpi-val", style: { color: (scan?.totalFindings || 0) > 0 ? "var(--bg-red)" : "var(--bg-green)" } }, scan?.totalFindings ?? 0)),
            h("div", { className: "bg-card" }, h("div", { className: "bg-kpi-label" }, t.critical), h("div", { className: "bg-kpi-val", style: { color: (scan?.criticalCount || 0) > 0 ? "var(--bg-red)" : "var(--bg-text)" } }, scan?.criticalCount ?? 0)),
            h("div", { className: "bg-card" }, h("div", { className: "bg-kpi-label" }, t.liveAlerts), h("div", { className: "bg-kpi-val" }, state?.liveAlerts?.length ?? 0))
          ),
          tab === "audit" && (!scan ? h("div", { className: "bg-card", style: { color: "var(--bg-text-2)", fontSize: 13 } }, t.noScan)
            : scan.totalFindings === 0 ? h("div", { className: "bg-card", style: { color: "var(--bg-green)", fontSize: 13, fontWeight: 500 } }, t.cleanMsg)
            : h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
                ...scan.findings.slice(0, 60).map((f, idx) => h("div", { key: idx, className: "bg-card" },
                  h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center" } },
                    h("span", { style: { fontFamily: "var(--bg-mono)", fontWeight: 600, fontSize: 12.5 } }, `${f.file}:${f.line}:${f.column}`),
                    h("span", { className: "bg-badge", style: { background: "var(--bg-red-tint)", color: "var(--bg-red)" } }, `${f.severity} · ${f.ruleId}`)
                  ),
                  h("div", { style: { fontSize: 12, color: "var(--bg-text-2)", marginTop: 4 } }, f.message),
                  h("div", { style: { fontSize: 11.5, color: "var(--bg-green)", marginTop: 4 } }, f.fixHint)
                )))),
          tab === "guard" && h("div", { className: "bg-card", style: { display: "flex", flexDirection: "column", gap: 10 } },
            h("textarea", { className: "bg-area", value: ifaceIn, onChange: (e) => setIfaceIn(e.target.value) }),
            h("div", null, h("button", { className: "bg-btn bg-btn-primary", disabled: busy, onClick: genGuard }, t.genBtn)),
            gRes && h("pre", { style: { fontFamily: "var(--bg-mono)", fontSize: 11.5, background: "var(--bg-fill)", padding: "8px 10px", borderRadius: 10, margin: 0, overflowX: "auto" } }, gRes.code || JSON.stringify(gRes, null, 2))
          )
        )
      );
    }

    function HeaderPill({ onClick }) {
      const [scan, setScan] = useState(null);
      useEffect(() => { ensureStyle(); let a = true; const l = async () => { try { const r = await apiFetch("/state"); if (a && r?.ok) setScan(r.lastScan); } catch {} }; l(); const t = setInterval(l, 15000); return () => { a = false; clearInterval(t); }; }, []);
      const c = scan?.totalFindings ?? 0;
      return h("button", { className: "bg-pill bg-num", onClick, title: "Open BOLA Guard" },
        h("span", { style: { width: 7, height: 7, borderRadius: "50%", background: !scan ? "#8e8e93" : c > 0 ? "#ff3b30" : "#34c759", display: "inline-block" } }),
        h("span", null, scan ? `BOLA · ${c} gaps` : "BOLA · Ready")
      );
    }

    function apply(ctx) {
      const lang = String(ctx?.locale?.current || (typeof navigator !== "undefined" ? navigator.language : "zh")).toLowerCase().startsWith("zh") ? "zh" : "en";
      const wrap = () => () => h(ErrorBoundary, null, h(MainPanel, { defaultLang: lang }));
      try {
        ctx.slots?.inject?.("main", function* () { yield ctx.slots.register({ name: "main", key: PANEL_ID }, wrap()); });
        ctx.slots?.inject?.("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 82, label: () => "BOLA Guard" }, () => h(GlyphIcon, { size: 18 })));
      } catch {}
      try {
        ctx.effect?.(() => ctx.sidebarRightTabs?.register?.({
          id: SIDE_ID, kind: SIDE_ID, priority: "extension", title: () => "BOLA Guard",
          guide: [{ id: "bgguide", order: 72, title: () => "BOLA Guard", description: () => "IDOR & BOLA Authorization Auditor" }],
        }), "dsh-bola-guard: side tab");
        ctx.slots?.inject?.("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: SIDE_ID }, wrap()));
        ctx.slots?.inject?.("conversation.session.header.utilities", () => ctx.slots.register({ name: "conversation.session.header.utilities", id: "dsh-bola-guard-hdr", order: 54 }, () =>
          h(HeaderPill, { onClick: () => ctx.sidebarRight?.open?.({ kind: SIDE_ID }) || ctx.layout?.openPanel?.(PANEL_ID) })
        ));
      } catch {}
    }

    return { apply, inject: ["slots", "locale", "sidebarRightTabs", "sidebarRight", "layout"] };
  },
});
