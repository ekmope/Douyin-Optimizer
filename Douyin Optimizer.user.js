// ==UserScript==
// @name         Douyin Optimizer
// @namespace    local.douyin.merged.optimizer.cleaner
// @author       ekmope
// @version      2027.01.01.04
// @icon         data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAALmSURBVHgBxVdLaxNRFP4Sq4u6yCxEcNOM6MKFxSC4EIqZbLoRbLY+KHEjCJZ06UaS/oFG3bmqIPhYtRE3SsukS0VMUReC6KRdKC1iptAWbUyO595MHk1mJjN5tB98mQncO+e7557HvQHYQ2NOWE+liX5gWiwwV5hZZq7TJJWpM2lANCwbtogwiwM0XmPRstW28v0w3ixC2ETAEmDAxTWuuHe38V5YA5489ThRxkNMCNBQ3ffusGsiGTzCEcqfKvyAeXocD/DN6+yY+MmgF3fummRUylRDMXLHz/xMEDYB0QuU1A126TGvwzXxY6CPHhDIpx/5Scseo99GgMDch/ekTF4nRMc6ZUMPxl0ECBhUpuS/HeItIQWHnb4xOAF1IE5hDNvOD8IrlBBwbhSYvAZcGrMfk/sM3HzI6bgBP3BfoRIiLjaEjVVSSpuklbYosbhMcZxo94D+iQyMUwIjlI9OEaWecTAsuXrAXUB4hPD1ozScLv+hIlX2GHISUJsfQYiSOEUZjDrGwJCrbxZfQVEU6ENHuVgcgl+sYFPSDc4CxF6HRzDfbFzs8cJb7vLb6BecBXCTSXCN1wLWkPRzYOYFd5BfeIw19BP2gcd7q1dKVkKvy0BK4Yx7GrbEgBfap2EoJB/11bPrC9jBDL6g33CuA6tNblaPSwFtEHVhIAKEccsLEtpZqNqF9nFTt6EGgpIS7CkTJfiFfTPi4lOPAQvTs7PV5nLlMnGKyv1P/15vDFBv0RzO+4kB2YwMOARiYulNe5cr/5XVMF7a3isw81IGapQbjw8BwjbycKmEeeM7dQRHvzDuc/WCuhDgeiRTVZXy86/tDRe3qvWejecRc2u5Tsx4OpSqGEZSvYjpiasyI0zThFLg7cu+k+/3+RAqDqJdBKBWO5brlhB0EiLOe9zZ5H+Rmln87CryUb2ynWx8+4AuJs040KtZsyeMARrX0bLygIOQKDNuKRUTermeC+aYC8zl1kH/AfsYpWDDoykoAAAAAElFTkSuQmCC
// @description  抖音界面净化与广告、控件隐藏，视频/直播自动最高画质，直播间弹幕过滤、礼物特效屏蔽、防挂机暂停及顶底栏隐藏开关。
// @match        https://*.douyin.com/*
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const INSTANCE_ID = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    const CMD_MESSAGE_KEY = '__douyinOptimizerMenuCmd_' + INSTANCE_ID;
    const ACK_MESSAGE_KEY = '__douyinOptimizerMenuAck_' + INSTANCE_ID;
    const READY_MESSAGE_KEY = '__douyinOptimizerCoreReady_' + INSTANCE_ID;
    const IS_TARGET_HOST = location.hostname === 'www.douyin.com' || location.hostname === 'douyin.com' || location.hostname === 'live.douyin.com';
    let cmdSeq = 0;
    const pendingCmdIds = new Map();

    function sendCommandToPage(command) {
        const now = Date.now();
        for (const [k, ts] of pendingCmdIds) { if (now - ts > 10000) pendingCmdIds.delete(k); }
        const id = ++cmdSeq;
        pendingCmdIds.set(id, now);
        getPageWindow().postMessage({ [CMD_MESSAGE_KEY]: command, cmdId: id }, '*');
    }

    function showAckToast(text) {
        try {
            const old = document.getElementById('dy-opt-menu-ack-toast');
            if (old) old.remove();
            const box = document.createElement('div');
            box.id = 'dy-opt-menu-ack-toast';
            box.textContent = text;
            box.style.cssText = 'position:fixed;right:24px;bottom:36px;z-index:2147483647;padding:10px 16px;border-radius:8px;background:#111827;color:#fff;font-size:13px;line-height:20px;box-shadow:0 6px 20px rgba(0,0,0,.25);pointer-events:none;font-family:sans-serif;';
            (document.body || document.documentElement).appendChild(box);
            setTimeout(() => { if (box.isConnected) box.remove(); }, 2800);
        } catch (_) {}
    }

    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data || typeof data !== 'object' || !data[ACK_MESSAGE_KEY]) return;
        if (typeof data.text === 'string' && Number.isFinite(data.cmdId) && pendingCmdIds.has(data.cmdId)) { pendingCmdIds.delete(data.cmdId); showAckToast(data.text); }
    });

    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('显示悬浮球', () => sendCommandToPage('showBall'));
    }

    let coreReady = false;
    let coreInjectInFlight = false;
    let coreFailToastShown = false;
    let cspViolationDetail = '';
    let cspListenerAttached = false;

    function getPageWindow() {
        try { if (typeof unsafeWindow !== 'undefined' && unsafeWindow && typeof unsafeWindow.postMessage === 'function') return unsafeWindow; } catch (_) {}
        return window;
    }

    function getRootEl() {
        try { return document.documentElement || null; } catch (_) { return null; }
    }

    function getPageNonce() {
        try {
            const list = document.querySelectorAll('script');
            for (let i = 0; i < list.length && i < 300; i++) {
                const s = list[i];
                const n = (s && s.nonce) || (s && s.getAttribute && s.getAttribute('nonce')) || '';
                if (n && typeof n === 'string') return n;
            }
        } catch (_) {}
        return '';
    }

    function applyNonce(el) {
        const nonce = getPageNonce();
        if (!nonce) return false;
        try { el.nonce = nonce; } catch (_) {}
        try { el.setAttribute('nonce', nonce); } catch (_) {}
        return true;
    }

    function isCoreDomReady() {
        const r = getRootEl();
        if (!r) return false;
        const v = r.getAttribute('data-dy-core-instance');
        return typeof v === 'string' && v.length > 0;
    }

    function markCoreReady() {
        coreReady = true;
        coreInjectInFlight = false;
        detachCspWatch();
    }

    function onSecurityPolicyViolation(event) {
        try {
            const dir = String(event.effectiveDirective || event.violatedDirective || '');
            if (dir && dir.indexOf('script-src') !== 0) return;
            const uri = String(event.blockedURI || '');
            if (uri !== 'inline' && uri.indexOf('blob:') !== 0 && uri !== 'eval') return;
            if (!cspViolationDetail) cspViolationDetail = (dir || 'script-src') + (uri ? ' / ' + uri.slice(0, 40) : '');
        } catch (_) {}
    }

    function attachCspWatch() {
        if (cspListenerAttached) return;
        cspListenerAttached = true;
        try { window.addEventListener('securitypolicyviolation', onSecurityPolicyViolation, true); } catch (_) {}
        try { document.addEventListener('securitypolicyviolation', onSecurityPolicyViolation, true); } catch (_) {}
    }

    function detachCspWatch() {
        if (!cspListenerAttached) return;
        cspListenerAttached = false;
        try { window.removeEventListener('securitypolicyviolation', onSecurityPolicyViolation, true); } catch (_) {}
        try { document.removeEventListener('securitypolicyviolation', onSecurityPolicyViolation, true); } catch (_) {}
    }

    window.addEventListener('message', (event) => {
        const data = event.data;
        if (data && typeof data === 'object' && data[READY_MESSAGE_KEY] === true) markCoreReady();
    });

    function buildCoreSource() {
        const cfg = { cmdKey: CMD_MESSAGE_KEY, ackKey: ACK_MESSAGE_KEY, readyKey: READY_MESSAGE_KEY, isTargetHost: IS_TARGET_HOST, instanceId: INSTANCE_ID };
        const head = '(function(){var w=window,r=document.documentElement;if(!r)return;'
            + 'if(w.__douyinOptimizerCoreLock){return;}'
            + 'try{Object.defineProperty(w,"__douyinOptimizerCoreLock",{value:true,configurable:true});}catch(_){w.__douyinOptimizerCoreLock=true;}'
            + 'r.setAttribute("data-dy-core-started","1");try{(';
        const tail = ')(' + JSON.stringify(cfg) + ');r.setAttribute("data-dy-core-instance",' + JSON.stringify(INSTANCE_ID) + ');}'
            + 'catch(e){try{r.setAttribute("data-dy-core-error",String((e&&(e.stack||e.message))||e).slice(0,240));}catch(_){}}})();';
        return head + __douyinOptimizerPageCore.toString() + tail;
    }

    function injectCore() {
        if (coreReady || coreInjectInFlight) return;
        if (isCoreDomReady()) { markCoreReady(); return; }
        coreInjectInFlight = true;
        cspViolationDetail = '';
        attachCspWatch();
        const source = buildCoreSource();

        let pollTimer = 0;
        let finished = false;
        const finishOk = () => {
            if (finished) return;
            finished = true;
            clearTimeout(pollTimer);
            markCoreReady();
        };
        const finishFail = (msg) => {
            if (finished) return;
            finished = true;
            clearTimeout(pollTimer);
            coreInjectInFlight = false;
            detachCspWatch();
            if (!coreFailToastShown) {
                coreFailToastShown = true;
                showAckToast(msg);
            }
        };

        const injectInline = () => {
            const r = getRootEl();
            if (r) r.removeAttribute('data-dy-core-error');
            try {
                const script = document.createElement('script');
                script.setAttribute('data-dy-optimizer-core', '1');
                applyNonce(script);
                script.textContent = source;
                (document.head || document.documentElement).appendChild(script);
                script.remove();
            } catch (_) {}
        };

        const injectBlobOnce = () => {
            const r = getRootEl();
            if (r && (r.getAttribute('data-dy-core-started') || r.getAttribute('data-dy-core-instance'))) return;
            let blobUrl = '';
            try {
                blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
                const s = document.createElement('script');
                applyNonce(s);
                s.src = blobUrl;
                s.setAttribute('data-dy-optimizer-core', '1');
                (document.head || document.documentElement).appendChild(s);
                setTimeout(() => { try { s.remove(); } catch (_) {} try { if (blobUrl) URL.revokeObjectURL(blobUrl); } catch (_) {} }, 1500);
            } catch (_) { if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch (_) {} } }
        };

        injectInline();

        // Poll shared DOM markers. Never blindly re-inject once the wrapper has started executing.
        const startAt = Date.now();
        let blobFallbackTried = false;
        const tick = () => {
            if (finished) return;
            if (coreReady || isCoreDomReady()) { finishOk(); return; }
            const r = getRootEl();
            const jsErr = r ? r.getAttribute('data-dy-core-error') : '';
            if (jsErr) {
                finishFail('Douyin Optimizer 核心初始化异常：' + String(jsErr).split('\n')[0].slice(0, 120));
                return;
            }
            const started = !!(r && r.getAttribute('data-dy-core-started'));
            const elapsed = Date.now() - startAt;
            if (!started && !blobFallbackTried && elapsed >= 650 && cspViolationDetail) {
                // Only when inline provably never executed AND a real script CSP violation was observed.
                blobFallbackTried = true;
                injectBlobOnce();
            }
            const deadline = blobFallbackTried ? 3600 : 2800;
            if (elapsed >= deadline) {
                if (cspViolationDetail) {
                    finishFail('Douyin Optimizer 核心注入被页面安全策略(CSP)拦截（' + cspViolationDetail + '），请刷新页面重试');
                } else {
                    finishFail('Douyin Optimizer 核心未确认启动（未收到就绪标记，请刷新页面重试）');
                }
                return;
            }
            pollTimer = setTimeout(tick, 100);
        };
        pollTimer = setTimeout(tick, 100);
    }

    function __douyinOptimizerPageCore(CORE_CFG) {
        const pageWindow = window;
        function GM_getValue(key, defaultValue) {
            try { const raw = localStorage.getItem(key); return raw === null ? defaultValue : raw; } catch (_) { return defaultValue; }
        }
        function GM_setValue(key, value) {
            try { localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); } catch (_) {}
        }

        // Non-target *.douyin.com subdomains: answer menu commands without running hooks or timers.
        if (!CORE_CFG || !CORE_CFG.isTargetHost) {
            window.addEventListener('message', (event) => {
                const d = event.data;
                if (!d || typeof d !== 'object' || typeof d[CORE_CFG.cmdKey] !== 'string') return;
                window.postMessage({ [CORE_CFG.ackKey]: true, cmdId: d.cmdId || 0, text: '当前子域名未启用抖音模块净化/画质优化功能。' }, '*');
            });
            window.postMessage({ [CORE_CFG.readyKey]: true }, '*');
            return;
        }

        // Shared single history/popstate dispatcher (no stacked monkey patches).
        const __navListeners = new Set();
        function __subscribeNavigation(fn) { __navListeners.add(fn); return () => __navListeners.delete(fn); }
        function __isLiveRoutePath() { try { if (location.hostname === 'live.douyin.com') return true; const p = location.pathname || ''; return p.startsWith('/root/live') || p.startsWith('/follow/live') || p.startsWith('/live/'); } catch (_) { return false; } }
        (function __installSharedNavHook() {
            for (const method of ['pushState', 'replaceState']) {
                const orig = history[method];
                if (typeof orig !== 'function') continue;
                history[method] = function (...args) {
                    const before = location.href;
                    const res = orig.apply(this, args);
                    const changed = location.href !== before;
                    for (const fn of [...__navListeners]) { try { fn(location.href, changed); } catch (_) {} }
                    return res;
                };
            }
            window.addEventListener('popstate', () => {
                for (const fn of [...__navListeners]) { try { fn(location.href, true); } catch (_) {} }
            });
        })();

        const CleanerModule = 
(function () {

  'use strict';

  let masterHideEnabled = true;
  let masterOpacityEnabled = true;

  const NS = 'douyin-auto-cleaner';
  const STORE_KEY = `${NS}:rules:v4`;
  const UI_HIDDEN_KEY = `${NS}:ui-hidden:v1`;
  const UI_POSITION_KEY = `${NS}:ui-position:v1`;
  const UI_GROUPS_KEY = `${NS}:groups:v1`;
  const OPACITY_KEY = `${NS}:opacity:v1`;
  const UI_ATTR = 'data-dac-ui';
  const HIDDEN_ATTR = 'data-dac-hidden';
  const ORIGINAL_STYLE_ATTR = 'data-dac-original-style';
  const OPACITY_ATTR = 'data-dac-opacity';
  // Single source of truth for player right-rail control kinds.
  // Insertion order matches the historical CONTROL_KIND_PATTERNS priority.
  const RIGHT_KIND_DEFS = {
    'listen-douyin': { label: '听抖音', pattern: /听抖音|listen[\s_-]*douyin|douyin[\s_-]*listen/i },
    more: { label: '更多', pattern: /video[\s_-]*play[\s_-]*more|更多|(?:^|[\s_:-])more(?:$|[\s_:-])/i, selector: '[data-e2e="video-play-more"]' },
    like: { label: '点赞', pattern: /点赞|(?:^|[\s_:-])(?:like|digg|heart)(?:$|[\s_:-])/i, selector: '[data-e2e="video-player-digg"]' },
    comment: { label: '评论', pattern: /评论|(?:^|[\s_:-])comment(?:$|[\s_:-])/i, selector: '[data-e2e="feed-comment-icon"]' },
    favorite: { label: '收藏', pattern: /收藏|(?:^|[\s_:-])(?:favorite|collect)(?:$|[\s_:-])/i, selector: '[data-e2e="video-player-collect"]' },
    share: { label: '转发', pattern: /转发|分享|(?:^|[\s_:-])share(?:$|[\s_:-])/i, selector: '[data-e2e="video-player-share"]' },
    follow: { label: '关注', pattern: /关注|(?:^|[\s_:-])follow(?:$|[\s_:-])/i, e2e: 'feed-follow-icon' }
  };
  const CONTROL_KIND_PATTERNS = [
    ...Object.entries(RIGHT_KIND_DEFS).map(([kind, def]) => [kind, def.pattern]),
    ['login', /登录|登陆|log[\s_-]*in|sign[\s_-]*in/i],
    ['profile', /个人中心|profile|user[\s_-]*(?:menu|center)|avatar/i],
  ];
  const RIGHT_PLAYER_CONTROL_KINDS = new Set(Object.keys(RIGHT_KIND_DEFS).filter(kind => kind !== 'follow'));
  const CONTROL_KIND_LABELS = Object.assign(
    Object.fromEntries(Object.entries(RIGHT_KIND_DEFS).map(([kind, def]) => [kind, def.label])),
    { login: '登录', profile: '个人中心' }
  );

  // Edge controls are intentionally retained even on busy recommendation pages.
  // Collapsible groups keep the larger list usable.
  const MAX_CANDIDATES = 160;
  const MAX_DYNAMIC_CANDIDATES = 64;
  // A full scan is intentionally expensive because it measures obfuscated
  // player controls. Keep the watcher fan-out bounded so one swipe cannot
  // queue several identical scans at once.
  // One settled pass is enough for a player transition. A second fixed pass
  // used to run during the same swipe and made the animation compete with
  // matching twice; the media-signature/DOM watchers remain the fallback if
  // the first pass saw an intermediate tree.
  const DYNAMIC_RESCAN_DELAYS = [680];
  const PLAYER_RECT_CACHE_MS = 140;
  // Cold entry mounts in stages: the page shell, the player frame and the
  // obfuscated controls arrive in different commits. The single boot scan
  // almost always runs before the player exists, so every saved rule reports
  // "no match" and nothing is hidden until some unrelated later full scan
  // (opening the panel) happens to run. Stage a bounded ladder of full passes
  // instead, and stop as soon as one of them measured a mounted player.
  const INITIAL_APPLY_RETRY_DELAYS = [0, 400, 900, 1600, 2500, 3600, 5000, 6800, 9000, 11500];
  const INITIAL_APPLY_TIMEOUT_MS = 14000;
  const INITIAL_APPLY_MAX_ATTEMPTS = 10;
  const INITIAL_APPLY_MIN_GAP_MS = 400;

  // ---------------------------------------------------------------------------
  // 0.12.0 feature switches.
  // Every behavioural change of this release is behind one flag so a single
  // edit can restore the 0.11.x semantics without touching the algorithm. That
  // keeps the release reviewable and makes an in-place bisect possible.
  // ---------------------------------------------------------------------------
  // Overlay opacity is carried by an attribute on the player overlay roots, and
  // those roots are brand-new nodes for every video. Discovery therefore has to
  // be retried; the ladder is bounded so a page without such an overlay (or with
  // the overlay genuinely absent) cannot be rescanned forever.
  // A repair round is three trailing full passes. A round is only re-armed when
  // a later pass still reports unmatched page-level rules, and the total number
  // of rounds per page generation is capped.
  const REPAIR_RETRY_DELAYS = [700, 1800, 4200];
  const REPAIR_MAX_ROUNDS = 3;
  const REPAIR_SETTLE_GRACE_MS = 500;
  const REPAIR_RESET_MS = 10000;
  const REPAIR_PANEL_COOLDOWN_MS = 4000;
  // A control counts as player-local when its box sits inside the active player
  // frame with this much slack. The right rail and the lower-left quick rail can
  // hang a few dozen pixels outside the <video>, never outside the frame.
  const PLAYER_SPACE_SLACK_X = 96;
  const PLAYER_SPACE_SLACK_Y = 40;
  // Two measurements closer than this are the same layout.
  const GEOMETRY_STABLE_PX = 2.5;
  // A pass that sees a different frame than the previous one is deferred.
  const GEOMETRY_MAX_DEFERRALS = 2;
  const GEOMETRY_DEFER_DELAY = 260;
  const GEOMETRY_BASELINE_TTL_MS = 2500;
  // Ownership requires this share of the candidate's area inside the frame.
  const PLAYER_OWNERSHIP_RATIO = 0.6;
  const ZONE_VOTE_SAMPLES = 2;
  const MIN_BOX = 22;
  // Promo cards are identified as a relative slot in the active player.  A
  // small tolerance survives text wrapping, while refusing a neighboring
  // overlay that happens to use the same icon/text shape.
  const PROMO_ACTIVE_AREA_RATIO = 0.70;
  const PROMO_DOMINANCE_RATIO = 1.30;
  const state = {
    escalateAt: 0,
    escalateCount: 0,
    escalateUrl: '',
    lastScanErrorLogAt: 0,
    lastTransRescanAt: 0,
    navSubscribed: false,
    noActiveVideoRetries: 0,
    nonCssFullAt: 0,
    nonCssFullCount: 0,
    nonCssUrl: '',
    promoCategoryHits: 0,
    routeFullCatchupTimer: 0,
    unsubNav: null,
    watcherAbort: null,
    watchersStarted: false,
    candidates: new Map(),
    rules: loadRules(),
    scanning: false,
    picker: false,
    lastUrl: location.href,
    observer: null,
    scanTimer: 0,
    scanTimerDueAt: 0,
    scanMode: 'full',
    scanDeadlineTimer: 0,
    scanRequestedAt: 0,
    highlight: null,
    panelOpen: false,
    unmatchedRules: [],
    staleUnmatchedRules: [],
    pendingDynamicRules: [],
    shadow: null,
    uiHidden: loadUiHidden(),
    uiPosition: loadUiPosition(),
    dragging: null,
    suppressClick: false,
    suppressClickUntil: 0,
    listenersBound: false,
    stableCounts: null,
    stableAttrCounts: null,
    iconGraphicCache: new WeakMap(),
    // 0.14.0: svg hashing is now requested twice per candidate (own icon and the
    // container child icon), so memoise it for the duration of one scan.
    iconHashCache: new WeakMap(),
    // 0.15.0: overlay roots are asked for once per candidate; memoise per pass.
    railRootCache: new WeakMap(),
    captionRootCache: new WeakMap(),
    // Last measured boxes survive a scan so our own display:none children do
    // not make a previously verified overlay look like a different root.
    overlayRootEvidence: new WeakMap(),
    interactiveCache: new WeakMap(),
    captionShapeCache: new WeakMap(),
    elementIds: new WeakMap(),
    nextElementId: 1,
    groupOpen: loadGroupOpen(),
    opacity: loadOpacity(),
    opacityStyle: null,
    opacitySaveTimer: 0,
    renderSignature: '',
    listScrollTop: 0,
    panelRefreshTimer: 0,
    panelRefreshIdleKind: '',
    panelScrollUntil: 0,
    panelDirty: false,
    dynamicCatalogRequested: false,
    activeDynamicCandidates: [],
    mediaSignature: '',
    activeVideoElement: null,
    activePlayerRoot: null,
    lastScanAt: 0,
    playerContextCache: new WeakMap(),
    railCache: new WeakMap(),
    playerRects: null,
    playerRectsAt: 0,
    lastDynamicSignalAt: 0,
    dynamicIdleHandle: 0,
    dynamicIdleKind: '',
    interactionActive: false,
    lastInteractionAt: 0,
    interactionTimer: 0,
    lastNavigationSignalAt: 0,
    resizeObserver: null,
    resizeTargets: new Set(),
    mediaElements: new WeakSet(),
    watcherIntervals: [],
    observerActive: false,
    observerTarget: null,
    mutationProbeTimer: 0,
    suppressResizeUntil: 0,
    lastResizeScanAt: 0,
    scanDynamicOnly: false,
    anchorMatchCache: new WeakMap(),
    // Cold-entry apply state. `initialApplyPending` stays true until one full
    // pass actually measured a mounted player, and it is what lets the menu
    // tell a genuine orphan rule apart from a pass that ran too early.
    initialApplyPending: false,
    initialApplyAttempts: 0,
    initialApplyDeadline: 0,
    initialApplyTimers: [],
    initialApplyExpiryTimer: 0,
    lastMatchStats: null,
    // Player geometry layer (0.12.0): the frame every player-local fingerprint
    // is measured against, plus the baseline used to detect a moving frame.
    playerGeo: null,
    playerGeoVideo: null,
    lastGeoRect: null,
    geometryDeferCount: 0,
    // Group hysteresis: candidate id -> { region, pending, pendingCount }.
    zoneVotes: new Map(),
    // Repair ladder (0.12.1): trailing full passes for page-level rules that
    // were not mounted yet when the cold-entry window closed.
    repairTimers: [],
    repairRound: 0,
    repairSettledAt: 0,
    lastRepairAt: 0,
    lastRepairReason: '',
    // Overlay opacity self-healing (0.13.0).
  };

  function inferControlKind(value) {
    const descriptor = String(value || '')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ');
    for (const [kind, pattern] of CONTROL_KIND_PATTERNS) {
      if (pattern.test(descriptor)) return kind;
    }
    return '';
  }

  function fingerprintText(fingerprint, label = '') {
    return [
      label,
      fingerprint?.controlKind || '',
      ...(fingerprint?.textHints || []),
      fingerprint?.stable || '',
      fingerprint?.anchor || '',
      ...(fingerprint?.links || []),
    ].filter(Boolean).join(' ');
  }

  // Saved choices outlive the nodes they were picked from. Older rules did
  // not always contain a semantic control type, so derive it once on load.
  function normalizeRuleFingerprint(rawFingerprint, label = '', options = {}) {
    const source = rawFingerprint && typeof rawFingerprint === 'object' ? rawFingerprint : {};
    const fingerprint = {
      ...source,
      textHints: Array.isArray(source.textHints) ? source.textHints.filter(Boolean).slice(0, 8) : [],
      rail: source.rail && typeof source.rail === 'object' ? { ...source.rail } : null,
    };
    // Before 0.15.1, vslot could contain either frame or video coordinates.
    // Keep the rule and its unambiguous pslot; re-learn the video slot after a
    // successful match instead of comparing an unknown origin as video space.
    if (fingerprint.vslotSpace !== 'video'
      || !Array.isArray(fingerprint.vslot) || fingerprint.vslot.length !== 2
      || !fingerprint.vslot.every(Number.isFinite)) {
      delete fingerprint.vslot;
      delete fingerprint.vregion;
      delete fingerprint.vslotSpace;
    }
    if ((fingerprint.dynamic === 'player-right' || fingerprint.dynamic === 'player-caption' || fingerprint.dynamic === 'player-promo')
      && fingerprint.dynamicVerified !== true
      && options.verifiedPlayer !== true
      && options.verifiedCaption !== true) {
      // Do not trust a dynamic marker written by an older release. It must be
      // re-established from the current DOM and player geometry first.
      delete fingerprint.dynamic;
      delete fingerprint.dynamicVerified;
    }
    // A previous experimental build could save a promo marker without the
    // relative active-player slot. Treat it as an ordinary stale rule instead
    // of letting it auto-hide any card-shaped element after an upgrade.
    if (fingerprint.dynamic === 'player-promo'
      && (!Array.isArray(fingerprint.promo?.slot) || fingerprint.promo.slot.length < 2)) {
      delete fingerprint.dynamic;
      delete fingerprint.dynamicVerified;
      delete fingerprint.promo;
    }
    if (fingerprint.dynamic === 'player-caption'
      && (!Array.isArray(fingerprint.caption?.slot) || fingerprint.caption.slot.length < 2
        || !fingerprint.caption.shape)) {
      delete fingerprint.dynamic;
      delete fingerprint.dynamicVerified;
      delete fingerprint.caption;
    }
    const description = fingerprintText(fingerprint, label);
    const kind = fingerprint.controlKind || inferControlKind(description);
    if (kind) fingerprint.controlKind = kind;
    // Keep the player-local lower-left rail distinct from the page-level
    // left navigation, including rules saved by older builds.
    if (fingerprint.rail?.side === 'left-bottom') {
      fingerprint.zone = 'left-bottom';
      fingerprint.region = 'left-bottom';
    }
    // A saved `rail.player` flag came from older releases that inferred the
    // player context too broadly.  Only an explicit dynamic marker or a
    // fresh, geometry-verified scan may promote a rule to player-right.
    const isActionKindRule = RIGHT_PLAYER_CONTROL_KINDS.has(kind) && fingerprint.rail && fingerprint.rail.side === 'right';
    const isRightPlayerControl = Boolean(
      fingerprint.dynamic === 'player-right'
      || options.verifiedPlayer === true
      || isActionKindRule,
    );
    if (isRightPlayerControl && RIGHT_PLAYER_CONTROL_KINDS.has(kind)) {
      fingerprint.zone = 'right';
      fingerprint.region = fingerprint.region || 'right';
      fingerprint.rail = {
        side: 'right',
        direction: fingerprint.rail?.direction || 'column',
        index: Number.isInteger(fingerprint.rail?.index) ? fingerprint.rail.index : undefined,
        count: Number.isInteger(fingerprint.rail?.count) ? fingerprint.rail.count : undefined,
        player: fingerprint.rail?.player !== false,
      };
      fingerprint.dynamic = 'player-right';
      fingerprint.dynamicVerified = fingerprint.dynamicVerified === true || options.verifiedPlayer === true || isActionKindRule;
      if (isActionKindRule) fingerprint.rail.player = true;
    }
    if (fingerprint.dynamic === 'player-caption' && fingerprint.dynamicVerified === true) {
      fingerprint.zone = 'caption';
      fingerprint.region = 'caption';
      fingerprint.rail = {
        side: 'caption',
        direction: fingerprint.rail?.direction || 'row',
        index: Number.isInteger(fingerprint.rail?.index) ? fingerprint.rail.index : undefined,
        count: Number.isInteger(fingerprint.rail?.count) ? fingerprint.rail.count : undefined,
        player: true,
      };
    }
    if (options.verifiedCaption === true) {
      fingerprint.zone = 'caption';
      fingerprint.region = 'caption';
      fingerprint.dynamic = 'player-caption';
      fingerprint.dynamicVerified = true;
      fingerprint.rail = {
        side: 'caption',
        direction: fingerprint.rail?.direction || 'row',
        index: Number.isInteger(fingerprint.rail?.index) ? fingerprint.rail.index : undefined,
        count: Number.isInteger(fingerprint.rail?.count) ? fingerprint.rail.count : undefined,
        player: true,
      };
    }
    if (fingerprint.dynamic === 'player-promo' && fingerprint.dynamicVerified === true) {
      fingerprint.zone = 'caption';
      fingerprint.region = 'caption';
      fingerprint.controlKind = 'player-promo';
      fingerprint.rail = {
        side: 'promo',
        direction: fingerprint.rail?.direction || 'row',
        index: Number.isInteger(fingerprint.rail?.index) ? fingerprint.rail.index : undefined,
        count: 1,
        player: true,
      };
    }
    return fingerprint;
  }

  function loadGroupOpen() {
    const defaults = {
      opacity: true,
      top: true,
      left: false,
      'left-bottom': true,
      right: false,
      bottom: false,
      caption: false,
      center: false,
    };
    try {
      const raw = GM_getValue(UI_GROUPS_KEY, '');
      const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
      return Object.fromEntries(Object.keys(defaults).map(key => [key, typeof parsed?.[key] === 'boolean' ? parsed[key] : defaults[key]]));
    } catch (_) {
      return defaults;
    }
  }

  function saveGroupOpen() {
    const value = JSON.stringify(state.groupOpen);
    try {
      GM_setValue(UI_GROUPS_KEY, value);
    } catch (_) { /* group state persistence is optional */ }
  }

  function clampOpacity(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 100;
    return Math.max(0, Math.min(100, Math.round(numeric)));
  }

  function loadOpacity() {
    const defaults = { caption: 100, right: 100 };
    try {
      const raw = GM_getValue(OPACITY_KEY, '');
      const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
      return {
        caption: clampOpacity(parsed?.caption ?? defaults.caption),
        right: clampOpacity(parsed?.right ?? defaults.right),
      };
    } catch (_) {
      return defaults;
    }
  }

  function saveOpacity() {
    const value = JSON.stringify({
      caption: clampOpacity(state.opacity?.caption),
      right: clampOpacity(state.opacity?.right),
    });
    try {
      GM_setValue(OPACITY_KEY, value);
    } catch (_) { /* opacity persistence is optional */ }
  }

  function scheduleOpacitySave() {
    clearTimeout(state.opacitySaveTimer);
    state.opacitySaveTimer = setTimeout(() => {
      state.opacitySaveTimer = 0;
      saveOpacity();
    }, 180);
  }

  function loadUiPosition() {
    const fallback = { panel: null, ball: null };
    try {
      const raw = GM_getValue(UI_POSITION_KEY, '');
      const parsed = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw;
      return {
        panel: parsed?.panel && Number.isFinite(parsed.panel.left) && Number.isFinite(parsed.panel.top) ? parsed.panel : null,
        ball: parsed?.ball && Number.isFinite(parsed.ball.left) && Number.isFinite(parsed.ball.top) ? parsed.ball : null,
      };
    } catch (_) {
      return fallback;
    }
  }

  function saveUiPosition() {
    const value = JSON.stringify(state.uiPosition);
    try {
      GM_setValue(UI_POSITION_KEY, value);
    } catch (_) { /* position persistence is optional */ }
  }

  function loadUiHidden() {
    try {
      const raw = GM_getValue(UI_HIDDEN_KEY, false);
      return raw === true || raw === 'true';
    } catch (_) {
      return false;
    }
  }

  function saveUiHidden(value) {
    state.uiHidden = Boolean(value);
    try {
      GM_setValue(UI_HIDDEN_KEY, state.uiHidden);
    } catch (_) { /* menu visibility is optional */ }
  }

  function isPromoRule(rule) {
    if (!rule || typeof rule !== 'object') return false;
    const fp = rule.fingerprint || {};
    return Boolean(rule.label === '视频挂载广告' || fp.controlKind === 'player-promo' || fp.dynamic === 'player-promo' || fp.promo);
  }

  // Collapse every historical promo card fingerprint into a single category switch.
  function compactPromoRulesList(list) {
    if (!Array.isArray(list) || !list.length) return list;
    const promoRules = list.filter(isPromoRule);
    if (!promoRules.length) return list;
    const normalizeOne = rule => {
      rule.label = '视频挂载广告';
      if (typeof rule.enabled !== 'boolean') rule.enabled = true;
      const fp = rule.fingerprint && typeof rule.fingerprint === 'object' ? rule.fingerprint : {};
      fp.controlKind = 'player-promo';
      fp.dynamic = 'player-promo';
      fp.dynamicVerified = true;
      fp.zone = 'caption';
      fp.region = 'caption';
      fp.rail = { side: 'promo', direction: 'row', index: 0, count: 1, player: true };
      if (!fp.promo || !Array.isArray(fp.promo.slot) || fp.promo.slot.length < 2) {
        fp.promo = { slot: [2, 15], active: true };
      }
      rule.fingerprint = fp;
      return rule;
    };
    for (const r of promoRules) normalizeOne(r);
    if (promoRules.length === 1) return list; // preserve object identity & array order
    const carrier = promoRules.slice().sort((a, b) => ruleTimestamp(b) - ruleTimestamp(a))[0];
    carrier.enabled = promoRules.some(r => r.enabled !== false);
    const out = [];
    let inserted = false;
    for (const r of list) {
      if (!isPromoRule(r)) { out.push(r); continue; }
      if (!inserted) { out.push(carrier); inserted = true; }
    }
    return out;
  }

  function loadRules() {
    try {
      const raw = GM_getValue(STORE_KEY, '[]');
      const parsed = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw;
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const loaded = parsed.reduce((rules, rule, index) => {
        if (!rule || !rule.fingerprint) return rules;
        const fingerprint = normalizeRuleFingerprint(rule.fingerprint, rule.label);
        if (!fingerprint.controlKind) {
          const inferredKind = inferControlKind(rule.label || '');
          if (inferredKind) fingerprint.controlKind = inferredKind;
        }
        const id = rule.id || `rule-legacy-${index}-${hash(JSON.stringify(fingerprint))}`;
        if (seen.has(id)) return rules;
        seen.add(id);
        rules.push({
          ...rule,
          id,
          enabled: rule.enabled !== false,
          persistent: rule.persistent !== false,
          fingerprint,
        });
        return rules;
      }, []);
      const byIdentity = new Map();
      for (const rule of loaded) {
        const fingerprint = rule.fingerprint || {};
        const anchor = fingerprint.stable || fingerprint.anchor || '';
        const dynamicKind = isDynamicRuleFingerprint(fingerprint) ? fingerprint.controlKind : '';
        const icon = fingerprint.icon || '';
        const railIdentity = fingerprint.rail?.side
          ? `${fingerprint.rail.side}:${fingerprint.rail.direction || ''}:${Number.isInteger(fingerprint.rail.index) ? fingerprint.rail.index : ''}`
          : '';
        // A page can contain more than one player-promo slot (for example a
        // prefetched card and the active card). Keep their relative slots in
        // the persisted identity instead of collapsing every promo rule into
        // one `dynamic:caption:player-promo` entry.
        const dynamicSlot = fingerprint.dynamic === 'player-promo'
          ? JSON.stringify([
            ...(fingerprint.promo?.slot || []),
            fingerprint.promo?.shape?.layout || '',
            fingerprint.promo?.shape?.topology || '',
            fingerprint.promo?.shape?.mediaKind || '',
            fingerprint.promo?.shape?.mediaShape || '',
          ])
          : fingerprint.dynamic === 'player-caption'
            ? JSON.stringify([
              ...(fingerprint.caption?.slot || []),
              fingerprint.caption?.shape?.layout || '',
              fingerprint.caption?.shape?.lane || '',
              fingerprint.caption?.shape?.textOnly ? 'text' : 'control',
              fingerprint.caption?.shape?.lineCount || '',
            ])
            : fingerprint.dynamic === 'player-right'
              ? JSON.stringify([
                fingerprint.rail?.side || '',
                fingerprint.rail?.direction || '',
                Number.isInteger(fingerprint.rail?.index) ? fingerprint.rail.index : '',
              ])
            : '';
        const identity = dynamicKind
          ? `dynamic:${fingerprint.zone || fingerprint.region || 'right'}:${dynamicKind}:${dynamicSlot}:${anchor}`
          : anchor
            ? `anchor:${anchor}`
            : icon && railIdentity
              ? `icon:${fingerprint.zone || fingerprint.region || ''}:${railIdentity}:${icon}`
              : `id:${rule.id}`;
        const previous = byIdentity.get(identity);
        if (!previous || (!previous.enabled && rule.enabled) || (rule.updatedAt || '') > (previous.updatedAt || '')) {
          byIdentity.set(identity, rule);
        }
      }
      return compactRuleSet(compactPromoRulesList([...byIdentity.values()]));
    } catch (_) {
      return [];
    }
  }

  function isDynamicRuleFingerprint(fingerprint) {
    if (!fingerprint || fingerprint.dynamicVerified !== true) return false;
    if (fingerprint.dynamic === 'player-right') return true;
    if (fingerprint.dynamic === 'player-caption') return Boolean(fingerprint.caption);
    if (fingerprint.dynamic === 'player-promo') return Boolean(fingerprint.promo);
    return false;
  }

  function ruleControlKind(fingerprint) {
    return fingerprint?.controlKind || inferControlKind(fingerprintText(fingerprint));
  }

  function slotDistance(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length < 2 || b.length < 2) return Infinity;
    return Math.max(Math.abs(Number(a[0]) - Number(b[0])), Math.abs(Number(a[1]) - Number(b[1])));
  }

  function likelyPlayerRightRule(fingerprint) {
    if (!fingerprint) return false;
    if (isDynamicRightControl(fingerprint)) return true;
    const kind = ruleControlKind(fingerprint);
    const side = fingerprint.rail?.side || '';
    const slotX = Array.isArray(fingerprint.slot) ? Number(fingerprint.slot[0]) : -1;
    return (fingerprint.zone === 'right' || fingerprint.region === 'right' || side === 'right' || slotX >= 7)
      && (side === 'right' || RIGHT_PLAYER_CONTROL_KINDS.has(kind));
  }

  function likelyPlayerCaptionRule(fingerprint) {
    if (!fingerprint) return false;
    // The compact player lower-left rail occupies the same viewport band as
    // the description. Its sibling ordinal is a stronger identity than a
    // stale caption zone recorded by an older scan.
    if (fingerprint.rail?.side === 'left-bottom') return false;
    if (isDynamicCaptionControl(fingerprint)) return true;
    return (fingerprint.zone === 'caption' || fingerprint.region === 'caption')
      && (fingerprint.rail?.side === 'caption' || fingerprint.rail?.player === true);
  }

  function likelyPromoRule(fingerprint) {
    return Boolean(fingerprint && (
      isDynamicPromoControl(fingerprint)
      || fingerprint.controlKind === 'player-promo'
      || fingerprint.promo
    ));
  }

  function ruleMergeFamily(fingerprint) {
    if (likelyPlayerRightRule(fingerprint)) return 'right';
    if (fingerprint?.rail?.side === 'left-bottom') return 'left-bottom';
    if (likelyPlayerCaptionRule(fingerprint)) return 'caption';
    return '';
  }

  function ruleShapeRichness(fingerprint) {
    if (!fingerprint) return 0;
    const shape = fingerprint.promo?.shape || fingerprint.caption?.shape || {};
    return (isDynamicRuleFingerprint(fingerprint) ? 8 : 0)
      + (fingerprint.dynamicVerified === true ? 4 : 0)
      + (fingerprint.icon ? 2 : 0)
      + (fingerprint.anchor || fingerprint.stable ? 2 : 0)
      + (fingerprint.rail?.player === true ? 2 : 0)
      + (shape.topology ? 5 : 0)
      + (shape.childSignature ? 3 : 0)
      + (shape.mediaKind && shape.mediaKind !== 'none' ? 2 : 0)
      + (shape.mediaShape && shape.mediaShape !== 'none' ? 1 : 0)
      + (shape.lane ? 2 : 0)
      + (shape.layout ? 1 : 0)
      + (Array.isArray(fingerprint.links) && fingerprint.links.length ? 1 : 0);
  }

  function isLeftBottomFingerprint(fingerprint) {
    return fingerprint?.rail?.side === 'left-bottom';
  }

  // The lower-left quick rail is an ordered set of independent buttons. A
  // viewport slot may move when a sibling is hidden, but the original rail
  // ordinal must remain the primary identity. Failing closed here prevents a
  // rule captured for #1 from being reused for #2/#3 after layout reflow.
  function leftBottomIdentityCompatible(a, b) {
    const ar = a?.rail || {};
    const br = b?.rail || {};
    if (ar.side !== 'left-bottom' || br.side !== 'left-bottom') return false;
    if (!Number.isInteger(ar.index) || !Number.isInteger(br.index) || ar.index !== br.index) return false;
    if (ar.direction && br.direction && ar.direction !== br.direction) return false;
    if (ar.player !== undefined && br.player !== undefined && ar.player !== br.player) return false;
    if (Number.isInteger(ar.count) && Number.isInteger(br.count)
      && Math.abs(ar.count - br.count) > 2) return false;
    if (a.icon && b.icon && a.icon !== b.icon) return false;
    const aChildren = JSON.stringify(a.directChildren || []);
    const bChildren = JSON.stringify(b.directChildren || []);
    if (!a.icon && !b.icon && aChildren && bChildren && aChildren !== bChildren) return false;
    if (Boolean(a.icon) !== Boolean(b.icon)
      && !(aChildren && bChildren && aChildren === bChildren
        && Math.abs((a.width || 0) - (b.width || 0)) <= 24
        && Math.abs((a.height || 0) - (b.height || 0)) <= 24)) return false;
    // Positional tie-break. A player-space slot (0..20 over the player frame) is
    // stable across swipes and scroll; the viewport slot is not. Prefer the
    // stable one when both sides have it, otherwise keep the legacy comparison so
    // rules saved before 0.12 still match.
    const usePlayerSlot = Boolean(a.pslot && b.pslot);
    const tolerance = usePlayerSlot ? 4 : 2;
    if (slotDistance(usePlayerSlot ? a.pslot : a.slot, usePlayerSlot ? b.pslot : b.slot) > tolerance) return false;
    if (Math.abs((a.width || 0) - (b.width || 0)) > 32
      || Math.abs((a.height || 0) - (b.height || 0)) > 32) return false;
    return true;
  }

  function ruleTimestamp(rule) {
    const value = rule?.updatedAt || rule?.createdAt || '';
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : 0;
  }

  function rulesCanMerge(a, b) {
    const af = a?.fingerprint || {};
    const bf = b?.fingerprint || {};
    const family = ruleMergeFamily(af);
    if (!family || family !== ruleMergeFamily(bf)) return false;
    const aKind = ruleControlKind(af);
    const bKind = ruleControlKind(bf);
    if (isLeftBottomFingerprint(af) || isLeftBottomFingerprint(bf)) {
      return leftBottomIdentityCompatible(af, bf);
    }
    if (family === 'right') {
      const ar = af.rail || {};
      const br = bf.rail || {};
      if (ar.side !== 'right' || br.side !== 'right') return false;
      if (ar.direction && br.direction && ar.direction !== br.direction) return false;
      if (Number.isInteger(ar.index) && Number.isInteger(br.index) && ar.index !== br.index) return false;
      if (aKind && bKind && aKind !== bKind) return false;
      if (af.icon && bf.icon && af.icon !== bf.icon) return false;
      if (Number.isInteger(ar.index) && Number.isInteger(br.index)) return true;
      return slotDistance(af.slot, bf.slot) <= 2 && Boolean(aKind || bKind || af.icon || bf.icon);
    }
    const ac = af.caption || {};
    const bc = bf.caption || {};
    const as = ac.shape || {};
    const bs = bc.shape || {};
    const aSlot = ac.slot || af.slot;
    const bSlot = bc.slot || bf.slot;
    const tolerance = as.textOnly === true && bs.textOnly === true ? 2 : 4;
    if (slotDistance(aSlot, bSlot) > (as.textOnly || bs.textOnly ? tolerance : 1)) return false;
    if (as.textOnly !== undefined && bs.textOnly !== undefined && as.textOnly !== bs.textOnly) return false;
    if (as.icon !== undefined && bs.icon !== undefined && as.icon !== bs.icon) return false;
    if (as.link !== undefined && bs.link !== undefined && as.link !== bs.link) return false;
    if (as.lane && bs.lane) {
      const [aDirection, aIndex] = String(as.lane).split(':');
      const [bDirection, bIndex] = String(bs.lane).split(':');
      if (aDirection !== bDirection) return false;
      if (Number.isFinite(Number(aIndex)) && Number.isFinite(Number(bIndex))
        && Number(aIndex) !== Number(bIndex)) return false;
    }
    if (as.link === true && bs.link === true && as.icon === false && bs.icon === false) {
      // Individual hashtag/link chips sit next to one another in the same
      // caption lane. Keep each chip independently selectable.
      if (slotDistance(aSlot, bSlot) > 1) return false;
      if (as.lane && bs.lane && as.lane !== bs.lane) return false;
    }
    return true;
  }

  function mergeRuleInto(target, source) {
    if (!target || !source || target === source) return target;
    const targetFingerprint = target.fingerprint || {};
    const sourceFingerprint = source.fingerprint || {};
    const hints = [...new Set([...(targetFingerprint.textHints || []), ...(sourceFingerprint.textHints || [])])].slice(0, 8);
    const targetRichness = ruleShapeRichness(targetFingerprint);
    const sourceRichness = ruleShapeRichness(sourceFingerprint);
    if (sourceRichness > targetRichness
      || (sourceRichness === targetRichness && ruleTimestamp(source) > ruleTimestamp(target))) {
      target.fingerprint = sourceFingerprint;
    }
    // A duplicate may carry the opposite enabled state after the user toggles
    // one of several legacy copies. Preserve the most recently changed state;
    // an OR here would silently resurrect a rule the user just disabled.
    const targetTime = ruleTimestamp(target);
    const sourceTime = ruleTimestamp(source);
    if (sourceTime >= targetTime) target.enabled = source.enabled !== false;
    target.persistent = Boolean(target.persistent !== false || source.persistent !== false);
    target.manual = Boolean(target.manual || source.manual);
    if (!target.label || /^规则|^页面模块|^视频简介控件|^视频文案/.test(target.label)) {
      target.label = source.label || target.label;
    }
    if (isDynamicRightControl(target.fingerprint)) {
      const kind = ruleControlKind(target.fingerprint);
      const labels = { 'listen-douyin': CONTROL_KIND_LABELS['listen-douyin'], more: CONTROL_KIND_LABELS.more, like: CONTROL_KIND_LABELS.like, comment: CONTROL_KIND_LABELS.comment, favorite: CONTROL_KIND_LABELS.favorite, share: CONTROL_KIND_LABELS.share };
      if (labels[kind]) target.label = labels[kind];
    }
    const created = [target.createdAt, source.createdAt].filter(Boolean).sort()[0];
    const updated = [target.updatedAt, source.updatedAt].filter(Boolean).sort().pop();
    if (created) target.createdAt = created;
    if (updated) target.updatedAt = updated;
    target.fingerprint.textHints = hints;
    return target;
  }

  function compactRuleSet(rules) {
    if (!Array.isArray(rules) || rules.length < 2) return Array.isArray(rules) ? rules : [];
    const groups = [];
    for (const rule of rules) {
      // Require compatibility with every member already in a group. Matching
      // any one member makes merging transitive (A~B, B~C => A~B~C) and can
      // silently collapse neighboring caption/rail controls.
      const group = groups.find(items => items.every(existing => rulesCanMerge(existing, rule)));
      if (group) group.push(rule);
      else groups.push([rule]);
    }
    const compacted = [];
    for (const group of groups) {
      // Keep the first object as the stable identity, so a live candidate's
      // `match.rule` reference remains valid when compaction runs after a
      // manual toggle. Enabled and richer fingerprints are merged into it.
      const winner = group[0];
      for (const duplicate of group.slice(1)) mergeRuleInto(winner, duplicate);
      compacted.push(winner);
    }
    return compacted;
  }

  function compactCurrentRules() {
    const beforeRules = state.rules.slice();
    state.rules = compactRuleSet(compactPromoRulesList(state.rules));
    const removed = beforeRules.length - state.rules.length;
    if (removed > 0) {
      // Rebind surviving match references to canonical objects in state.rules and drop
      // references to merged-away rule objects before recomputing matches.
      const byId = new Map(state.rules.map(r => [r.id, r]));
      for (const c of state.candidates.values()) {
        if (c && c.match && c.match.rule) {
          const canonical = byId.get(c.match.rule.id);
          if (canonical) c.match.rule = canonical;
          else c.match = null;
        }
      }
      saveRules();
      // Compaction can remove the rule object referenced by a live candidate.
      // Rebuild match/unmatched state immediately so the panel and the
      // "停用未匹配" action never point at stale rule ids.
      if (!state.scanning && state.candidates.size) {
        applySavedRules({
          authoritative: state.lastMatchStats?.authoritative === true,
          coldEntry: state.lastMatchStats?.coldEntry === true || initialApplyIsPending(),
        });
      }
    }
    return removed;
  }

  function isExpectedDynamicRule(rule) {
    const fingerprint = rule?.fingerprint;
    return Boolean(isDynamicRuleFingerprint(fingerprint)
      || isLegacyRightRule(fingerprint)
      || isLegacyCaptionRule(fingerprint)
      || likelyPromoRule(fingerprint)
      || (isLeftBottomFingerprint(fingerprint) && fingerprint.rail?.player === true));
  }

  function disableUnmatchedRules() {
    const ids = new Set(state.staleUnmatchedRules.map(rule => rule.id));
    let disabled = 0;
    for (const rule of state.rules) {
      if (!ids.has(rule.id) || !rule.enabled) continue;
      rule.enabled = false;
      rule.orphaned = true;
      rule.updatedAt = new Date().toISOString();
      disabled += 1;
    }
    if (disabled) saveRules();
    // The verdict has just been acted on; the ladder starts from a clean page.
    cancelRuleRepair();
    state.repairRound = 0;
    refreshDynamicTracking();
    scheduleScan(0);
    showToast(disabled ? `已停用 ${disabled} 条旧的未匹配规则` : '没有可停用的旧未匹配规则');
  }

  function isDynamicCaptionControl(fingerprint) {
    return Boolean(fingerprint?.dynamic === 'player-caption'
      && fingerprint.dynamicVerified === true
      && fingerprint.caption);
  }

  function isDynamicPromoControl(fingerprint) {
    return Boolean(fingerprint?.dynamic === 'player-promo'
      && fingerprint.dynamicVerified === true
      && fingerprint.promo);
  }

  function isDynamicPlayerControl(fingerprint) {
    return isDynamicRightControl(fingerprint) || isDynamicCaptionControl(fingerprint) || isDynamicPromoControl(fingerprint);
  }

  function isSwipeDynamicFingerprint(fingerprint) {
    return isDynamicPlayerControl(fingerprint)
      || Boolean(fingerprint?.rail?.side === 'left-bottom' && fingerprint.rail.player === true);
  }

  function hasEnabledDynamicRules() {
    return state.rules.some(rule => {
      if (!rule?.enabled) return false;
      const fingerprint = rule.fingerprint || {};
      return isSwipeDynamicFingerprint(fingerprint)
        || isLegacyRightRule(fingerprint)
        || isLegacyCaptionRule(fingerprint)
        || likelyPromoRule(fingerprint);
    });
  }

  function initialApplyIsPending() {
    // Pure read: this is called from the observer bookkeeping, so it must never
    // mutate state (clearing the flag here would re-enter refreshDynamicTracking).
    return state.initialApplyPending
      && state.initialApplyAttempts < INITIAL_APPLY_MAX_ATTEMPTS
      && Date.now() < state.initialApplyDeadline;
  }

  function finishInitialApply() {
    if (!state.initialApplyPending) return;
    state.initialApplyPending = false;
    for (const timer of state.initialApplyTimers) clearTimeout(timer);
    state.initialApplyTimers = [];
    clearTimeout(state.initialApplyExpiryTimer);
    state.initialApplyExpiryTimer = 0;
    // The window may close with page-level rules still unmatched (budget spent,
    // or the items were simply not mounted yet). Hand them to the repair ladder
    // instead of dropping back to player-local passes that never sample them.
    if (state.staleUnmatchedRules.length) scheduleRuleRepair('initial');
    refreshDynamicTracking();
  }

  // Only a settled verdict may close the cold-entry window. Page-level rules
  // (top banner, lower-left shortcuts) are committed after the player, so "some
  // rule matched" is not evidence that those were applied.
  function initialApplySatisfied() {
    return state.staleUnmatchedRules.length === 0;
  }

  // ---------------------------------------------------------------------------
  // RULE SETTLEMENT LADDER (0.12.1)
  //
  // Douyin does not commit the whole page at once: the top banner
  // ("冲钻石 / 客户端 / 壁纸 / 投稿"), the lower-left shortcut rail and the page
  // chrome arrive after the player, and a React re-render can replace an already
  // hidden node. When a settled full pass still reports unmatched page-level
  // rules, this ladder keeps issuing bounded settled full passes. Falling back to
  // the player-local pass would never sample those zones, which is why the menu
  // had to be opened once before they were applied.
  // ---------------------------------------------------------------------------

  function ruleRepairIsPending() {
    if (state.repairTimers.length) return true;
    return Boolean(state.repairSettledAt) && Date.now() < state.repairSettledAt;
  }

  function settlementIsPending() {
    return initialApplyIsPending() || ruleRepairIsPending();
  }

  function cancelRuleRepair() {
    for (const handle of state.repairTimers) clearTimeout(handle.id);
    state.repairTimers = [];
    state.repairSettledAt = 0;
    refreshDynamicTracking();
  }

  // Returns true when a new round was armed. Bounded by REPAIR_MAX_ROUNDS per
  // page generation (the counter resets on navigation).
  function scheduleRuleRepair(reason = '', options = {}) {
    if (!state.staleUnmatchedRules.length) return false;
    // Never run two rounds at once.
    if (state.repairTimers.length) return false;
    // The cold-entry ladder already owns this window; adding a repair round on
    // top would double the scan count without producing a new verdict.
    if (!options.force && initialApplyIsPending()) return false;
    if (options.force) {
      // An explicit look at the menu deserves one more round, rate limited so a
      // nervous click cannot turn into a scan loop.
      if (Date.now() - state.lastRepairAt < REPAIR_PANEL_COOLDOWN_MS) return false;
    } else if (state.repairRound >= REPAIR_MAX_ROUNDS || ruleRepairIsPending()) {
      return false;
    }
    state.repairRound += 1;
    state.lastRepairAt = Date.now();
    state.lastRepairReason = reason;
    state.repairSettledAt = Date.now() + REPAIR_RETRY_DELAYS[REPAIR_RETRY_DELAYS.length - 1] + REPAIR_SETTLE_GRACE_MS;
    const round = state.repairRound;
    state.repairTimers = REPAIR_RETRY_DELAYS.map(delay => {
      const handle = { id: 0 };
      handle.id = setTimeout(() => {
        state.repairTimers = state.repairTimers.filter(item => item !== handle);
        if (round !== state.repairRound) return;
        // Still owed: ask for one more settled full pass.
        if (state.staleUnmatchedRules.length || initialApplyIsPending()) scheduleScan(0, 'full');
      }, delay);
      return handle;
    });
    refreshDynamicTracking();
    return true;
  }

  // Called after every full pass that has just published an authoritative verdict.
  function noteRuleVerdict(dynamicOnly, authoritative) {
    if (dynamicOnly || !authoritative) return;
    if (!state.staleUnmatchedRules.length) {
      cancelRuleRepair();
      // Only a page that stayed settled earns a fresh budget. Without this an
      // alternating satisfied/unmatched page could scan forever.
      if (Date.now() - state.lastRepairAt > REPAIR_RESET_MS) state.repairRound = 0;
      return;
    }
    scheduleRuleRepair('verdict');
  }

  function scheduleInitialApply() {
    // Nothing selected: one plain pass is enough, no retry ladder needed.
    if (!state.rules.some(rule => rule.enabled)) {
      scheduleScan(0, 'full');
      return;
    }
    state.initialApplyPending = true;
    state.initialApplyAttempts = 0;
    state.initialApplyDeadline = Date.now() + INITIAL_APPLY_TIMEOUT_MS;
    for (const timer of state.initialApplyTimers) clearTimeout(timer);
    state.initialApplyTimers = INITIAL_APPLY_RETRY_DELAYS.map(delay => setTimeout(() => {
      if (!initialApplyIsPending()) return;
      scheduleScan(0, 'full');
    }, delay));
    clearTimeout(state.initialApplyExpiryTimer);
    state.initialApplyExpiryTimer = setTimeout(() => {
      state.initialApplyExpiryTimer = 0;
      state.initialApplyAttempts = INITIAL_APPLY_MAX_ATTEMPTS;
      finishInitialApply();
      // The window is over, so an all-orphan verdict is now trustworthy.
      // Publish it while the menu is on screen instead of waiting for the
      // next manual rescan.
      if (state.panelOpen) scheduleScan(0, 'full');
    }, INITIAL_APPLY_TIMEOUT_MS);
    // Request the first pass immediately: a warm cache usually paints the
    // player before the ladder has to do anything.
    scheduleScan(0, 'full');
  }

  function scanSawPlayer(candidates) {
    // Player rules carry geometry relative to the active video, so a pass that
    // never saw a mounted player cannot judge them. Page-level rules are still
    // judged normally on pages that legitimately have no video.
    if (!candidates.length) return false;
    if (state.activeVideoElement?.isConnected) return true;
    return !state.rules.some(rule => rule.enabled && isExpectedDynamicRule(rule));
  }

  function hasPlayerRescanNeed() {
    // Merely viewing the menu must not keep a document-wide observer and
    // repeated player scans alive. A catalog refresh is scheduled explicitly
    // after navigation; continuous tracking is only for active behavior.
    return state.picker
      || hasEnabledDynamicRules()
      || Boolean(masterHideEnabled && state.rules.some(rule => rule && rule.enabled))
      // Keep the recovery watchers alive until the saved selection has been
      // applied once; otherwise a cold entry with page-level rules only never
      // gets another chance to run the full pass that applies them.
      || initialApplyIsPending()
      // Same reason for the repair ladder: those passes are full scans driven by
      // late DOM growth, and they need the observer to notice that growth.
      || ruleRepairIsPending();
  }

  function needsDynamicCatalogRefresh() {
    return state.panelOpen || state.picker;
  }

  function captionStructureCompatible(current, saved) {
    if (!isDynamicCaptionControl(current) || !isDynamicCaptionControl(saved)) return false;
    const a = current.caption || {};
    const b = saved.caption || {};
    const as = a.shape || {};
    const bs = b.shape || {};
    const textOnly = as.textOnly === true && bs.textOnly === true;
    const slotTolerance = textOnly ? 3 : 2;
    if (!Array.isArray(a.slot) || !Array.isArray(b.slot)
      || a.slot.length < 2 || b.slot.length < 2
      || Math.abs((a.slot[0] || 0) - (b.slot[0] || 0)) > slotTolerance
      || Math.abs((a.slot[1] || 0) - (b.slot[1] || 0)) > slotTolerance) return false;
    if (as.layout && bs.layout && as.layout !== bs.layout
      && !(as.layout === 'row' && bs.layout === 'wide')
      && !(as.layout === 'wide' && bs.layout === 'row')) return false;
    if (as.lane && bs.lane && !captionLaneCompatible(as.lane, bs.lane)) return false;
    if (as.icon !== undefined && bs.icon !== undefined && as.icon !== bs.icon) return false;
    if (as.link !== undefined && bs.link !== undefined && as.link !== bs.link) return false;
    if (as.textOnly !== undefined && bs.textOnly !== undefined && as.textOnly !== bs.textOnly) return false;
    if (textOnly && Math.abs((as.lineCount || 1) - (bs.lineCount || 1)) > 1) return false;
    if (Math.abs((as.interactive || 0) - (bs.interactive || 0)) > 2) return false;
    if (Math.abs((as.children || 0) - (bs.children || 0)) > 3) return false;
    if (Math.abs((as.widthRatio || 0) - (bs.widthRatio || 0)) > (textOnly ? 5 : 7)) return false;
    if (Math.abs((as.heightRatio || 0) - (bs.heightRatio || 0)) > (textOnly ? 4 : 7)) return false;
    return true;
  }

  function captionLaneCompatible(current, saved) {
    const parse = value => {
      const parts = String(value || '').split(':');
      return {
        direction: parts[0] || '',
        index: Number(parts[1]),
        count: Number(parts[2]),
      };
    };
    const a = parse(current);
    const b = parse(saved);
    if (!a.direction || !b.direction || a.direction !== b.direction) return false;
    if (Number.isFinite(a.index) && Number.isFinite(b.index) && Math.abs(a.index - b.index) > 1) return false;
    return true;
  }

  function isLegacyRightRule(fingerprint) {
    if (!fingerprint || isDynamicRuleFingerprint(fingerprint)) return false;
    if (fingerprint.rail && fingerprint.rail.side !== 'right') return false;
    const slotX = Array.isArray(fingerprint.slot) ? fingerprint.slot[0] : -1;
    const slotY = Array.isArray(fingerprint.slot) ? fingerprint.slot[1] : -1;
    const kind = fingerprint.controlKind || inferControlKind(fingerprintText(fingerprint));
    const compact = fingerprint.width >= 24 && fingerprint.width <= 120
      && fingerprint.height >= 24 && fingerprint.height <= 144;
    const numericOnly = (fingerprint.textHints || []).length > 0
      && (fingerprint.textHints || []).every(token => /^\d+(?:\.\d+)?[万千百十亿kKmM%]*$/.test(token));
    return Boolean(
      (fingerprint.zone === 'right' || fingerprint.region === 'right' || slotX >= 7)
      && (RIGHT_PLAYER_CONTROL_KINDS.has(kind) || (compact && numericOnly && slotY >= 1 && slotY <= 9)),
    );
  }

  function isLegacyCaptionRule(fingerprint) {
    return Boolean(fingerprint && !isDynamicRuleFingerprint(fingerprint)
      && (fingerprint.zone === 'caption' || fingerprint.region === 'caption')
      && fingerprint.rail?.side === 'caption'
      && fingerprint.icon
      && (fingerprint.textHints || []).length <= 3);
  }

  function saveRules() {
    const value = JSON.stringify(state.rules);
    try {
      GM_setValue(STORE_KEY, value);
    } catch (_) {
      try { localStorage.setItem(STORE_KEY, value); } catch (_) { /* storage is optional */ }
    }
    try { syncPureCssEngine(); } catch (_) {}
    try { syncPromoCategoryEngine(); } catch (_) {}
  }

  async function copyText(value) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch (_) { /* fall through to userscript clipboard */ }
    try {
      const area = document.createElement('textarea');
      area.value = value;
      area.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      area.remove();
      return copied;
    } catch (_) {
      return false;
    }
  }

  async function copyDiagnostics() {
    const output = JSON.stringify({
      url: location.href,
      generatedAt: new Date().toISOString(),
      ruleSummary: {
        total: state.rules.length,
        enabled: state.rules.filter(rule => rule.enabled).length,
        staleUnmatched: state.staleUnmatchedRules.length,
        pendingDynamic: state.pendingDynamicRules.length,
      },
      // 0.12.0: which coordinate space each candidate was measured in, plus the
      // frame baseline used by the stability gate. A dominant `player` count with
      // a stable baseline is the healthy state on a video page.
      geometry: {
        deferrals: state.geometryDeferCount,
        baseline: state.lastGeoRect,
        spaces: [...state.candidates.values()].reduce((acc, candidate) => {
          const key = candidate.fingerprint?.geometrySpace || 'viewport';
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {}),
        grouped: [...state.candidates.values()].filter(candidate => candidate.fingerprint?.group).length,
        // 0.15.0: which overlay roots the contract anchors found right now.
        anchors: (() => {
          const active = visibleVideoRects().find(video => video.active);
          return {
            rail: Boolean(active && railContainerFor(active)),
            caption: Boolean(active && captionRootFor(active)),
          };
        })(),
        withVideoSlot: [...state.candidates.values()].filter(candidate => candidate.fingerprint?.vslot).length,
      },
      // 0.13.0: is the overlay opacity verified, and what is missing.
      opacity: {
        caption: clampOpacity(state.opacity.caption),
        right: clampOpacity(state.opacity.right),
        targets: 0, // opacity is driven by persistent CSS, not per-node marks
        missing: [],
        retryPending: false,
        retryRound: 0,
        lastReason: 'pure-css',
        verifiedAt: '',
      },
      // 0.12.1: is a verdict still being re-checked, and why.
      settlement: {
        initialApplyPending: initialApplyIsPending(),
        repairPending: ruleRepairIsPending(),
        repairRound: state.repairRound,
        lastRepairReason: state.lastRepairReason,
        lastRepairAt: state.lastRepairAt ? new Date(state.lastRepairAt).toISOString() : '',
      },
      candidates: [...state.candidates.values()].map(candidate => ({
        label: candidate.label,
        hidden: Boolean(candidate.hidden),
        matched: candidate.match ? Math.round(candidate.match.score * 100) : 0,
        fingerprint: candidate.fingerprint,
      })),
    }, null, 2);
    const copied = await copyText(output);
    showToast(copied ? 'DOM 诊断信息已复制' : '复制失败，请检查剪贴板权限');
  }

  function textOf(element, limit = 80) {
    // `innerText` can force layout on a live player. Dynamic matching has
    // geometry and semantic fingerprints already, so use textContent there
    // and reserve rendered-text extraction for a manual/full inventory scan.
    const raw = state.scanDynamicOnly ? element.textContent : (element.innerText || element.textContent);
    return (raw || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, limit);
  }

  function isVisible(element) {
    return isVisibleWithMinimum(element, MIN_BOX);
  }

  function isVisibleWithMinimum(element, minimum) {
    if (!(element instanceof Element) || element.closest(`[${UI_ATTR}]`)) return false;
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width < minimum || rect.height < minimum) return false;
    // CSS visibility alone treats off-screen prefetched slides as visible.
    // Require the element's own box to intersect the viewport by at least
    // `minimum` on both axes so below-fold neighbours are not collected.
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const visibleW = Math.min(rect.right, vw) - Math.max(rect.left, 0);
    const visibleH = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
    return visibleW >= minimum && visibleH >= minimum;
  }

  function looksLikeGeneratedToken(value) {
    if (value.length < 10 || /[-_:.\s]/.test(value)) return false;
    const mixedCase = /[A-Z]/.test(value) && /[a-z]/.test(value);
    const hasDigit = /\d/.test(value);
    return mixedCase && hasDigit;
  }

  function stableAttr(element) {
    // data-popupid is a per-render popover ID that changes on every mount.
    const names = ['data-e2e', 'data-testid', 'data-test', 'aria-label', 'aria-labelledby', 'title'];
    for (const name of names) {
      const value = element.getAttribute(name);
      if (value && value.length < 120 && !looksLikeGeneratedToken(value) && stableValueCount(name, value) === 1) return `${name}=${value}`;
    }
    return '';
  }

  function stableAnchor(element) {
    const own = stableAttr(element);
    if (own) return own;
    const anchors = new Set();
    for (const child of element.querySelectorAll('[data-e2e],[data-testid],[data-test],[aria-label],[aria-labelledby],[title]')) {
      const value = stableAttr(child);
      if (value) anchors.add(value);
      if (anchors.size > 1) return '';
    }
    return anchors.values().next().value || '';
  }

  function stableValueCount(name, value) {
    if (!state.stableCounts) state.stableCounts = new Map();
    const key = `${name}=${value}`;
    if (state.stableCounts.has(key)) return state.stableCounts.get(key);
    // Dynamic player controls are normally identified by their rail/shape,
    // not a page-global ARIA/title uniqueness query. Leave expensive stable
    // attribute indexing to manual/full scans, where it improves recovery of
    // static navigation items without competing with playback input.
    if (state.scanDynamicOnly) {
      state.stableCounts.set(key, 2);
      return 2;
    }
    if (!state.stableAttrCounts) state.stableAttrCounts = new Map();
    let counts = state.stableAttrCounts.get(name);
    if (!counts) {
      counts = new Map();
      for (const item of document.querySelectorAll(`[${name}]`)) {
        if (item.closest?.(`[${UI_ATTR}]`)) continue;
        const itemValue = item.getAttribute(name);
        if (!itemValue) continue;
        counts.set(itemValue, Math.min(2, (counts.get(itemValue) || 0) + 1));
      }
      state.stableAttrCounts.set(name, counts);
    }
    const count = counts.get(value) || 0;
    state.stableCounts.set(key, count);
    return count;
  }

  function hrefPattern(href) {
    if (!href) return '';
    try {
      const url = new URL(href, location.href);
      return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\d{6,}/g, ':id').slice(0, 100)}`;
    } catch (_) {
      return href.split('?')[0].replace(/\d{6,}/g, ':id').slice(0, 100);
    }
  }

  function regionFor(rect, element) {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    let inTopRow = false;
    let inBottomRow = false;
    let parent = element?.parentElement;
    for (let depth = 0; parent && depth < 3; depth += 1, parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const parentRect = parent.getBoundingClientRect();
      if (['flex', 'inline-flex'].includes(style.display)) {
        inTopRow = style.flexDirection !== 'column' && parent.children.length >= 2;
        inBottomRow = style.flexDirection !== 'column' && parent.children.length >= 2 && parentRect.bottom > height * 0.68;
        break;
      }
      if (['grid', 'inline-grid'].includes(style.display)) {
        inTopRow = parent.children.length >= 2;
        inBottomRow = parent.children.length >= 2 && parentRect.bottom > height * 0.68;
        break;
      }
    }
    if (rect.top < height * 0.18 && rect.height <= 140 && rect.width <= 360 && (rect.left >= width * 0.18 || inTopRow)) return 'top';
    if (inBottomRow && rect.bottom > height * 0.68) return 'bottom';
    if (rect.left < width * 0.18) return 'left';
    if (rect.right > width * 0.82) return 'right';
    if (rect.bottom > height * 0.84) return 'bottom';
    return 'center';
  }

  function railLayoutChildren(parent, minimum = 8) {
    if (!(parent instanceof Element)) return [];
    return [...parent.children].filter(child => {
      if (child.hasAttribute?.(HIDDEN_ATTR) || child.querySelector?.(`[${HIDDEN_ATTR}]`)) return true;
      return isVisibleWithMinimum(child, minimum);
    });
  }

  function layoutDirection(style) {
    if (style.display === 'grid' || style.display === 'inline-grid') return 'grid';
    return ['column', 'column-reverse'].includes(style.flexDirection) ? 'column' : 'row';
  }

  function railSideFor(rect, direction) {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const playerRightRail = direction === 'column' && visibleVideoRects().some(video => {
      const player = playerBoundsForVideo(video);
      const verticalOverlap = Math.max(0, Math.min(rect.bottom, player.bottom) - Math.max(rect.top, player.top));
      return verticalOverlap >= Math.min(120, Math.max(48, player.height * 0.30))
        && rect.right >= player.right - 110
        && rect.left <= player.right + 120
        && rect.left >= player.left + player.width * 0.58;
    });
    if (rect.top < height * 0.24 && rect.height <= 150 && direction !== 'column') return 'top';
    if ((rect.right > width * 0.76 || playerRightRail) && rect.width <= 260 && rect.top > height * 0.10 && rect.bottom > height * 0.32) return 'right';
    if (rect.left < width * 0.22 && rect.bottom > height * 0.82 && rect.width <= 240 && rect.height <= 120) return 'left-bottom';
    if (rect.bottom > height * 0.82 && rect.height <= 150 && direction !== 'column') return 'bottom';
    return '';
  }

  function playerFrameForVideoElement(video, videoRect) {
    if (!(video instanceof Element) || !videoRect) return null;
    const viewportWidth = window.innerWidth || 1;
    const viewportHeight = window.innerHeight || 1;
    let node = video.parentElement;
    let best = null;
    for (let depth = 0; node && node !== document.body && depth < 13; depth += 1, node = node.parentElement) {
      const rect = node.getBoundingClientRect();
      const containsVideo = rect.left <= videoRect.left + 24
        && rect.right >= videoRect.right - 24
        && rect.top <= videoRect.top + 36
        && rect.bottom >= videoRect.bottom - 36;
      const staysInViewport = rect.left >= -48 && rect.right <= viewportWidth + 48
        && rect.top >= -80 && rect.bottom <= viewportHeight + 80;
      const largeEnough = rect.width >= videoRect.width * 1.05
        && rect.height >= videoRect.height * 0.82;
      const notPageShell = !(rect.left <= 2 && rect.right >= viewportWidth - 2
        && !['absolute', 'fixed', 'sticky'].includes(getComputedStyle(node).position));
      if (!containsVideo || !staysInViewport || !largeEnough || !notPageShell) continue;
      const leftExtension = Math.max(0, videoRect.left - rect.left);
      const rightExtension = Math.max(0, rect.right - videoRect.right);
      const requiredSideSpace = Math.min(96, videoRect.width * 0.14);
      if (leftExtension < requiredSideSpace || rightExtension < requiredSideSpace) continue;
      const area = rect.width * rect.height;
      // Select the closest stage that has room for both the lower-left
      // overlay and the right action rail. The page shell can also contain a
      // video, but it is broader than the actual player stage.
      if (!best || area < best.area) {
        best = {
          element: node,
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          area,
        };
      }
    }
    return best;
  }

  function playerBoundsForVideo(video) {
    const frame = video?.frame;
    return frame && frame.width >= 120 && frame.height >= 120 ? frame : video;
  }

  // ===========================================================================
  // PLAYER GEOMETRY LAYER (0.12.0)
  //
  // Every positional field stored on a rule used to be viewport-relative: `slot`
  // is a 10x10 viewport grid and `region` is a set of viewport bands. Douyin
  // moves the player inside the viewport constantly - swipe animation, feed
  // scrolling, the comment panel, DPI zoom, an opening side sheet - so the same
  // control measured a moment later produced a different `slot`/`region`. A rule
  // written during such a transition then either stopped matching or matched a
  // different control of the new video.
  //
  // This layer adds a second, stable coordinate space next to the old one:
  //   * controls inside the active player frame are tagged `geometrySpace:
  //     'player'` and carry `pslot` (0..20 grid) plus `pregion`, both normalised
  //     by the frame instead of the viewport;
  //   * everything outside the frame - the top bar, the page-level left nav, the
  //     footer - keeps the viewport space it always had, because for page chrome
  //     the viewport *is* the correct reference.
  // Matching never compares a player slot with a viewport slot, so a rule can not
  // silently migrate between the two spaces.
  // ===========================================================================

  function snapshotPlayerRect(record) {
    const rect = record ? playerBoundsForVideo(record) : null;
    if (!rect || rect.width < 120 || rect.height < 120) return null;
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
      at: Date.now(),
    };
  }

  function rectInsidePlayer(rect, geo) {
    if (!rect || !geo) return false;
    return rect.left >= geo.left - PLAYER_SPACE_SLACK_X
      && rect.right <= geo.right + PLAYER_SPACE_SLACK_X
      && rect.top >= geo.top - PLAYER_SPACE_SLACK_Y
      && rect.bottom <= geo.bottom + PLAYER_SPACE_SLACK_Y;
  }

  function playerOverlapRatio(rect, geo) {
    if (!rect || !geo) return 0;
    const overlapX = Math.min(rect.right, geo.right) - Math.max(rect.left, geo.left);
    const overlapY = Math.min(rect.bottom, geo.bottom) - Math.max(rect.top, geo.top);
    if (overlapX <= 0 || overlapY <= 0) return 0;
    return (overlapX * overlapY) / Math.max(1, rect.width * rect.height);
  }

  // 0..20 grid normalised by the frame, mirroring the caption/promo slot range so
  // both can be compared directly.
  function playerSlotFor(rect, geo) {
    const x = Math.round(((rect.left - geo.left) / Math.max(1, geo.width)) * 20);
    const y = Math.round(((rect.top - geo.top) / Math.max(1, geo.height)) * 20);
    return [Math.max(-4, Math.min(24, x)), Math.max(-4, Math.min(24, y))];
  }

  function playerRegionFor(rect, geo) {
    const centerX = (rect.left + rect.width / 2 - geo.left) / Math.max(1, geo.width);
    const centerY = (rect.top + rect.height / 2 - geo.top) / Math.max(1, geo.height);
    if (centerY < 0.16) return 'top';
    if (centerX > 0.80) return 'right';
    if (centerX < 0.10) return 'left';
    if (centerY > 0.72) return 'bottom';
    return 'center';
  }

  // Coordinate space of one measured box. Called once per fingerprint and reads
  // only the frame captured by the running pass.
  // 0.14.0: an overlay control can sit just outside the detected frame (the
  // action rail often does). Treat anything hugging the active video as
  // player-local so it still gets a stable, video-relative slot.
  function rectNearVideo(rect, video) {
    if (!rect || !video) return false;
    const overlapY = Math.min(rect.bottom, video.bottom) - Math.max(rect.top, video.top);
    if (overlapY < Math.min(rect.height, 40) * 0.5) return false;
    return rect.left >= video.left - 48 && rect.right <= video.right + 170
      && rect.top >= video.top - 70 && rect.bottom <= video.bottom + 70;
  }

  // ===========================================================================
  // CONTAINER SLOT ANCHOR (0.14.0)
  //
  // Measured on the live page: every douyin control sits in a small flex/grid
  // container whose children are stable - the action rail has 8, the top bar row
  // has 7, the lower-left shortcut rail has 4 - and each child carries a distinct
  // icon. Counting the sibling index inside that container therefore identifies
  // the control even when the player moves, the feed scrolls, or the whole node
  // is rebuilt; the viewport slot cannot, because it changes on every swipe.
  //
  // The ordinal is never used alone: it is only accepted together with a matching
  // icon, because a container can gain or lose a child (an activity entry, a
  // zero-sized placeholder) and shift every following index by one.
  // ===========================================================================
  function groupContextFor(fingerprint) {
    if (!fingerprint) return null;
    const player = isPlayerScopedFingerprint(fingerprint);
    const side = fingerprint.rail?.side || '';
    if (player) {
      const family = isDynamicRuleFingerprint(fingerprint)
        ? ({ 'player-right': 'right', 'player-caption': 'caption', 'player-promo': 'promo' })[fingerprint.dynamic]
        : side;
      return ['right', 'left-bottom', 'caption', 'promo'].includes(family)
        ? { scope: 'player', family } : null;
    }
    const family = side || fingerprint.zone || fingerprint.region || '';
    // Older right/quick-rail rules may predate explicit player ownership.
    // Missing evidence is unknown, so retain their normal migration path.
    const pageKnown = fingerprint.rail?.player === false || ['top', 'left', 'bottom'].includes(family);
    if (!pageKnown) return null;
    return ['top', 'left', 'left-bottom', 'right', 'bottom'].includes(family)
      ? { scope: 'page', family } : null;
  }

  function groupAnchorFor(element, fingerprint = {}) {
    const context = groupContextFor(fingerprint);
    if (!context) return null;
    let node = element;
    for (let depth = 0; node && node.parentElement && node.parentElement !== document.body && depth < 3; depth += 1, node = node.parentElement) {
      const parent = node.parentElement;
      const size = parent.children.length;
      if (size < 4 || size > 12) continue;
      const style = getComputedStyle(parent);
      if (!['flex', 'inline-flex', 'grid', 'inline-grid'].includes(style.display)) continue;
      let index = -1;
      for (let i = 0; i < parent.children.length; i += 1) {
        if (parent.children[i] === node) { index = i; break; }
      }
      if (index < 0) continue;
      const icon = svgSignature(node);
      if (!icon) continue;
      // The same icon and ordinal can occur in unrelated bars. Identify the
      // entire ordered icon group, including empty slots and layout direction.
      const icons = [...parent.children].map(child => svgSignature(child));
      if (icons.filter(Boolean).length < Math.max(3, Math.ceil(size * 0.6))) continue;
      const containerSignature = `icons-${hash(JSON.stringify([style.display, style.flexDirection || 'row', icons]))}`;
      return { size, index, icon, ...context, containerSignature };
    }
    return null;
  }

  function iconHashesFor(fingerprint) {
    if (!fingerprint) return [];
    const hashes = [
      ...(Array.isArray(fingerprint.iconHashes) ? fingerprint.iconHashes : []),
      fingerprint.icon,
      fingerprint.group?.icon,
    ].filter(Boolean);
    return [...new Set(hashes)];
  }

  function iconMatches(a, b) {
    const left = iconHashesFor(a);
    if (!left.length) return false;
    const right = iconHashesFor(b);
    return left.some(hash => right.includes(hash));
  }

  // Structure may tolerate geometry drift only within a known control family.
  // Legacy groups without scope/container evidence use the ordinary matcher.
  function hasStructuralIdentity(current, saved) {
    if (!current?.group || !saved?.group) return false;
    if (!matchingHardConstraints(current, saved)) return false;
    const a = groupContextFor(current);
    const b = groupContextFor(saved);
    if (!a || !b || a.scope !== b.scope || a.family !== b.family) return false;
    if (current.group.scope !== a.scope || saved.group.scope !== b.scope) return false;
    if (current.group.family !== a.family || saved.group.family !== b.family) return false;
    if (!current.group.containerSignature
      || current.group.containerSignature !== saved.group.containerSignature) return false;
    if (current.group.size !== saved.group.size) return false;
    if (current.group.index !== saved.group.index) return false;
    return iconMatches(current, saved);
  }

  function geometrySpaceFor(rect) {
    const geo = state.playerGeo;
    const video = state.playerGeoVideo;
    if (!rect || (!geo && !video)) {
      return { space: 'viewport', pslot: null, pregion: '', vslot: null, vregion: '', vslotSpace: '' };
    }
    const insideFrame = Boolean(geo && rectInsidePlayer(rect, geo));
    const nearVideo = Boolean(video && rectNearVideo(rect, video));
    if (!insideFrame && !nearVideo) {
      return { space: 'viewport', pslot: null, pregion: '', vslot: null, vregion: '', vslotSpace: '' };
    }
    return {
      space: 'player',
      pslot: insideFrame ? playerSlotFor(rect, geo) : null,
      pregion: insideFrame ? playerRegionFor(rect, geo) : '',
      vslot: nearVideo ? playerSlotFor(rect, video) : null,
      vregion: nearVideo ? playerRegionFor(rect, video) : '',
      vslotSpace: nearVideo ? 'video' : '',
    };
  }

  // Records the frame of this pass and reports whether it is still moving.
  // Deferring while it moves is what stops a swipe animation from being written
  // into the rule store as "the layout of the video".
  function probePlayerGeometry(record) {
    const rect = snapshotPlayerRect(record);
    // 0.14.0: keep the raw <video> rect as well. The frame heuristic above can
    // fail on some layouts, and the video is the one box that always moves with
    // the overlay, so it is the canonical origin for player-space slots.
    const video = record ? {
      left: record.left, top: record.top, right: record.right,
      bottom: record.bottom, width: record.width, height: record.height, at: Date.now(),
    } : null;
    if (!rect) {
      state.lastGeoRect = null;
      return { geo: null, video, settling: false };
    }
    const previous = state.lastGeoRect;
    state.lastGeoRect = rect;
    let settling = false;
    if (previous && rect.at - previous.at <= GEOMETRY_BASELINE_TTL_MS) {
      settling = Math.abs(previous.left - rect.left) > GEOMETRY_STABLE_PX
        || Math.abs(previous.top - rect.top) > GEOMETRY_STABLE_PX
        || Math.abs(previous.width - rect.width) > GEOMETRY_STABLE_PX
        || Math.abs(previous.height - rect.height) > GEOMETRY_STABLE_PX;
    }
    return { geo: rect, video, settling };
  }

  function invalidatePlayerGeometry() {
    // The frame cache keeps one pass internally consistent; outside a pass it
    // must be dropped as soon as the layout can have moved.
    if (state.scanning) return;
    state.playerRects = null;
    state.playerRectsAt = 0;
  }

  function playerGeometryIsFresh(geo) {
    return Boolean(geo) && Date.now() - (geo.at || 0) < GEOMETRY_BASELINE_TTL_MS;
  }

  function isPlayerScopedFingerprint(fingerprint) {
    return Boolean(fingerprint?.geometrySpace === 'player'
      || fingerprint?.rail?.player === true
      || isDynamicRuleFingerprint(fingerprint));
  }

  // Ownership guard: a player rule may only hide a control of the *active*
  // player. A prefetched neighbour exposes the same obfuscated nodes a few
  // hundred pixels away, and its geometry can be closer to a saved slot than the
  // real control's is.
  function candidateBelongsToActivePlayer(candidate) {
    const geo = state.playerGeo;
    if (!geo || !playerGeometryIsFresh(geo)) return true;
    const element = candidate?.element;
    if (!(element instanceof Element) || !element.isConnected) return false;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return true;
    return playerOverlapRatio(rect, geo) >= PLAYER_OWNERSHIP_RATIO;
  }

  // Menu grouping: semantic zone first (it is what the user selected), then the
  // stable player region, then the viewport fallback.
  function displayRegionFor(fingerprint) {
    const railSide = fingerprint?.rail?.side || '';
    if (railSide === 'left-bottom') return 'left-bottom';
    if (fingerprint?.dynamic === 'player-caption' || fingerprint?.dynamic === 'player-promo') return 'caption';
    // Unverified geometry labels (pregion/zone='caption') can come from QR cards
    // or ads passing through the lower-left band. Never group those into 简介区.
    const verifiedCaption = isDynamicCaptionControl(fingerprint) || isDynamicPromoControl(fingerprint);
    const cleanRegion = value => (value === 'caption' && !verifiedCaption ? '' : value);
    if (railSide === 'right') return 'right';
    if (fingerprint?.geometrySpace === 'player' && cleanRegion(fingerprint.pregion)) return cleanRegion(fingerprint.pregion);
    return cleanRegion(fingerprint?.zone) || cleanRegion(fingerprint?.region) || 'center';
  }

  // Two consecutive passes must agree before a menu entry changes group. Without
  // this, a control sitting on a region boundary jumps between groups every time
  // the layout shifts by a pixel.
  function commitDisplayRegion(candidate) {
    const current = displayRegionFor(candidate.fingerprint);
    if (state.zoneVotes.size > 400) state.zoneVotes.clear();
    const previous = state.zoneVotes.get(candidate.id);
    if (!previous) {
      state.zoneVotes.set(candidate.id, { region: current, pending: '', pendingCount: 0 });
      candidate.displayRegion = current;
      return current;
    }
    if (previous.region === current) {
      previous.pending = '';
      previous.pendingCount = 0;
      candidate.displayRegion = current;
      return current;
    }
    if (previous.pending === current) previous.pendingCount += 1;
    else {
      previous.pending = current;
      previous.pendingCount = 1;
    }
    if (previous.pendingCount >= ZONE_VOTE_SAMPLES) {
      previous.region = current;
      previous.pending = '';
      previous.pendingCount = 0;
    }
    candidate.displayRegion = previous.region;
    return previous.region;
  }

  function candidateRegion(candidate) {
    return candidate.displayRegion || displayRegionFor(candidate.fingerprint);
  }

  function visibleAreaForRect(rect) {
    if (!rect) return 0;
    return Math.max(0, Math.min(rect.right, window.innerWidth || 1) - Math.max(rect.left, 0))
      * Math.max(0, Math.min(rect.bottom, window.innerHeight || 1) - Math.max(rect.top, 0));
  }

  function activeVideoIsStable(videos, active) {
    if (!active) return false;
    const activeArea = visibleAreaForRect(active);
    const renderedArea = Math.max(1, active.width * active.height);
    if (activeArea / renderedArea < PROMO_ACTIVE_AREA_RATIO) return false;
    const competitors = videos
      .filter(video => video !== active)
      .map(visibleAreaForRect)
      .filter(area => area >= 4000)
      .sort((a, b) => b - a);
    if (!competitors.length) return true;
    const totalVisible = activeArea + competitors.reduce((sum, area) => sum + area, 0);
    return activeArea >= competitors[0] * PROMO_DOMINANCE_RATIO
      && activeArea / Math.max(1, totalVisible) >= 0.62;
  }

  function visibleVideoRects() {
    // A scan can ask for the active player geometry dozens of times while
    // walking anonymous overlay nodes. Reuse the same result briefly outside
    // a scan as well; the next scan refreshes it, and the short TTL avoids
    // stale swipe geometry.
    if (Array.isArray(state.playerRects)) {
      if (state.scanning || Date.now() - state.playerRectsAt < PLAYER_RECT_CACHE_MS) {
        return state.playerRects;
      }
    }
    const viewportWidth = window.innerWidth || 1;
    const viewportHeight = window.innerHeight || 1;
    const raw = [...document.querySelectorAll('video')].map(video => {
      let rect = video.getBoundingClientRect();
      // During xgplayer cold start (isloading) or off-screen pooling the <video>
      // element itself can report a 0x0 box even while its player stage is fully
      // mounted on screen. Borrow the stage container's box in that case.
      if (rect.width < 120 || rect.height < 120) {
        const stage = video.closest('.xg-video-container, .douyin-player-video-container, .xgplayer, .douyin-player') || video.parentElement;
        if (stage instanceof Element) {
          const stageRect = stage.getBoundingClientRect();
          if (stageRect.width >= 120 && stageRect.height >= 120) rect = stageRect;
        }
      }
      const visibleW = Math.max(0, Math.min(rect.right, viewportWidth) - Math.max(rect.left, 0));
      const visibleH = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
      return {
        element: video,
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
        visibleArea: visibleW * visibleH,
        visibleHeight: visibleH,
      };
      }).filter(rect => rect.width >= 120 && rect.height >= 120 && rect.right > 0 && rect.bottom > 0
        && rect.left < viewportWidth && rect.top < viewportHeight
        // Reject a few-pixel sliver of a prefetched neighbour at the fold edge.
        && rect.visibleHeight >= 80 && rect.visibleArea >= 4000)
      .sort((a, b) => b.visibleArea - a.visibleArea)
      .slice(0, state.scanDynamicOnly ? 3 : 8)
      .map(item => ({
        ...item,
        frame: playerFrameForVideoElement(item.element, item),
      }));
    if (!raw.length) {
      state.playerRects = [];
      state.playerRectsAt = Date.now();
      return state.playerRects;
    }
    const viewportArea = Math.max(1, (window.innerWidth || 1) * (window.innerHeight || 1));
    const scored = raw.map((item, index) => {
      const video = item.element;
      const area = item.width * item.height;
      const style = getComputedStyle(video);
      let activity = area / viewportArea;
      const centerDistance = Math.hypot(
        (item.left + item.width / 2) - (window.innerWidth || 1) / 2,
        (item.top + item.height / 2) - (window.innerHeight || 1) / 2,
      ) / Math.max(1, Math.hypot(window.innerWidth || 1, window.innerHeight || 1));
      activity -= centerDistance * 1.4;
      if (!video.paused && video.readyState >= 2) activity += 2.5;
      if (video.currentTime > 0.25) activity += 0.5;
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) activity -= 5;
      let node = video;
      for (let depth = 0; node && depth < 5; depth += 1, node = node.parentElement) {
        const descriptor = [
          node.id || '',
          typeof node.className === 'string' ? node.className : '',
          node.getAttribute?.('data-e2e') || '',
          node.getAttribute?.('data-testid') || '',
          node.getAttribute?.('aria-current') || '',
          node.getAttribute?.('aria-hidden') || '',
        ].join(' ');
        if (/aria-hidden/i.test(descriptor) && node.getAttribute('aria-hidden') === 'true') activity -= 2;
        if (/active|current|playing|visible|selected/i.test(descriptor)) activity += 0.35;
        if (/prefetch|preload|next-video|feed-item-next/i.test(descriptor)) activity -= 0.6;
      }
      return { ...item, activity, area, index };
    });
    const active = [...scored].sort((a, b) => b.activity - a.activity || b.area - a.area || a.index - b.index)[0];
    const stableActive = activeVideoIsStable(scored, active);
    const rects = scored.map(item => ({
      ...item,
      active: item === active && stableActive,
      dominant: item === active && stableActive,
    }));
    state.playerRects = rects;
    state.playerRectsAt = Date.now();
    return rects;
  }

  function rectIsNearActiveVideo(rect) {
    if (!rect) return false;
    return visibleVideoRects().filter(video => video.active).some(video => {
      const player = playerBoundsForVideo(video);
      const verticalOverlap = Math.max(0, Math.min(rect.bottom, player.bottom) - Math.max(rect.top, player.top));
      const requiredOverlap = Math.min(96, Math.max(42, Math.min(rect.height, player.height) * 0.28));
      const horizontalNear = rect.right >= player.left + player.width * 0.42
        && rect.left <= player.right + Math.min(150, (window.innerWidth || 1) * 0.12);
      const verticalNear = rect.bottom >= player.top - 80 && rect.top <= player.bottom + 80;
      return verticalOverlap >= requiredOverlap && horizontalNear && verticalNear;
    });
  }

  // Find the actual peer item in an edge control rail. The visible icon is
  // often nested several levels below this direct flex/grid child.
  function compactRailFor(element) {
    if (!(element instanceof Element)) return null;
    if (state.scanning && state.railCache.has(element)) return state.railCache.get(element);
    let node = element;
    let best = null;
    const maxDepth = state.scanDynamicOnly ? 8 : 14;
    for (let depth = 0; node && node.parentElement && node.parentElement !== document.body && depth < maxDepth; depth += 1) {
      const parent = node.parentElement;
      const style = getComputedStyle(parent);
      if (!['flex', 'inline-flex', 'grid', 'inline-grid'].includes(style.display)) {
        node = parent;
        continue;
      }
      // Keep script-hidden siblings in the ordinal list. Using only visible
      // children makes #2 become index 0 after #1 is hidden, so an old #1 rule
      // is then incorrectly reapplied to #2/#3.
      const children = railLayoutChildren(parent, 8);
      const visibleChildren = children.filter(child => isVisibleWithMinimum(child, 8));
      const direction = layoutDirection(style);
      const parentRect = parent.getBoundingClientRect();
      const side = railSideFor(parentRect, direction);
      const index = children.indexOf(node);
      const nodeRect = node.getBoundingClientRect();
      if (!side || index < 0 || children.length < 3 || children.length > 16 || nodeRect.width > 420 || nodeRect.height > 180) {
        node = parent;
        continue;
      }
      const comparable = visibleChildren.filter(child => {
        const rect = child.getBoundingClientRect();
        const widthRatio = Math.max(nodeRect.width, rect.width) / Math.max(1, Math.min(nodeRect.width, rect.width));
        const heightRatio = Math.max(nodeRect.height, rect.height) / Math.max(1, Math.min(nodeRect.height, rect.height));
        return widthRatio <= 4 && heightRatio <= 4;
      }).length + children.filter(child => child !== node
        && (child.hasAttribute?.(HIDDEN_ATTR) || child.querySelector?.(`[${HIDDEN_ATTR}]`))).length;
      if (comparable < 2) {
        node = parent;
        continue;
      }
      const score = 30 + comparable * 2 + Math.min(children.length, 8) + depth * 0.6;
      if (!best || score > best.score) {
        best = {
          item: node,
          side,
          direction,
          index,
          count: children.length,
          player: hasPlayerContext(node),
          score,
        };
      }
      node = parent;
    }
    if (state.scanning) state.railCache.set(element, best);
    return best;
  }

  function hasPlayerContext(element) {
    if (!(element instanceof Element)) return false;
    if (state.scanning && state.playerContextCache.has(element)) return state.playerContextCache.get(element);
    let result = false;
    let node = element;
    const maxDepth = state.scanDynamicOnly ? 8 : 12;
    for (let depth = 0; node && node !== document.body && depth < maxDepth; depth += 1, node = node.parentElement) {
      const nodeRect = node.getBoundingClientRect();
      const boundedToPlayer = nodeRect.width <= (window.innerWidth || 1) * 0.98
        && nodeRect.height <= (window.innerHeight || 1) * 1.08
        && rectIsNearActiveVideo(nodeRect);
      if (node.tagName?.toLowerCase() === 'video' || (node.querySelector?.('video') && boundedToPlayer)) {
        result = true;
        break;
      }
    }
    if (!result) {
      const rect = element.getBoundingClientRect();
      // Some Douyin builds mount the rail beside the video instead of inside
      // the same wrapper. The bounded geometry check keeps that fallback
      // limited to a vertical rail adjacent to a visible player.
      result = rectIsNearActiveVideo(rect);
    }
    if (result) result = rectIsNearActiveVideo(element.getBoundingClientRect());
    if (state.scanning) state.playerContextCache.set(element, result);
    return result;
  }

  function isActionRailItemByStructure(element) {
    if (!(element instanceof Element)) return false;
    let node = element;
    for (let d = 0; node && node.parentElement && node.parentElement !== document.body && d < 6; d += 1) {
      const parent = node.parentElement;
      if (parent.children.length >= 4 && parent.children.length <= 12) {
        if (parent.querySelector('[data-e2e="video-player-digg"],[data-e2e="video-player-collect"],[data-e2e="video-play-more"]')) return true;
      }
      node = parent;
    }
    return false;
  }

  function railFingerprint(element) {
    const rail = compactRailFor(element);
    if (!rail) return null;
    return {
      side: rail.side,
      direction: rail.direction,
      index: rail.index,
      count: rail.count,
      player: rail.player || isActionRailItemByStructure(element) || (rail.side === 'right' && rectIsNearActiveVideo(rail.item.getBoundingClientRect())),
    };
  }

  function svgSignature(element) {
    if (!(element instanceof Element)) return '';
    if (state.scanning && state.iconHashCache?.has(element)) return state.iconHashCache.get(element);
    const graphics = [...element.querySelectorAll('svg')].slice(0, 3);
    if (!graphics.length) {
      if (state.scanning) state.iconHashCache.set(element, '');
      return '';
    }
    const source = graphics.map(svg => {
      const parts = [`svg:${svg.getAttribute('viewBox') || ''}:${svg.getAttribute('role') || ''}`];
      for (const node of [...svg.querySelectorAll('path,circle,rect,line,polyline,polygon,use')].slice(0, 10)) {
        const tag = node.tagName.toLowerCase();
        const geometry = ['d', 'points', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'href', 'xlink:href']
          .map(name => node.getAttribute(name) || '')
          .join(',');
        parts.push(`${tag}:${geometry.slice(0, 480)}`);
      }
      return parts.join('|');
    }).join('||');
    const signature = source ? `svg-${hash(source)}` : '';
    if (state.scanning) state.iconHashCache.set(element, signature);
    return signature;
  }

  function controlKindFor(element, rail) {
    const classText = typeof element.className === 'string' ? element.className : '';
    const marker = element.querySelector?.('[data-e2e*="video-play-more"],[id*="video-play-more"],[class*="video-play-more"]');
    const ownAttributes = ['aria-label', 'title', 'data-e2e', 'data-testid', 'data-test', 'data-popupid', 'id']
      .map(name => element.getAttribute(name) || '');
    if (state.scanDynamicOnly) {
      // Player-right actions expose enough semantic evidence on the item or
      // its marker. Avoid three broad descendant selector walks per icon
      // during a feed transition.
      return inferControlKind([textOf(element, 100), classText, typeof marker?.className === 'string' ? marker.className : '', ...ownAttributes].join(' '));
    }
    const descendantAttributes = [...element.querySelectorAll('[aria-label],[title],[data-e2e],[data-testid],[data-test],[data-popupid], [id]')]
      .slice(0, 18)
      .flatMap(node => ['aria-label', 'title', 'data-e2e', 'data-testid', 'data-test', 'data-popupid', 'id']
        .map(name => node.getAttribute(name) || ''));
    const semanticClasses = [...element.querySelectorAll('[class]')]
      .slice(0, 24)
      .map(node => node.getAttribute('class') || '')
      .filter(value => /video|like|comment|favor|collect|share|douyin|more/i.test(value));
    const markerClass = typeof marker?.className === 'string' ? marker.className : marker?.getAttribute?.('class') || '';
    const descriptor = [textOf(element, 100), classText, markerClass, ...ownAttributes, ...descendantAttributes, ...semanticClasses].join(' ');
    const kind = inferControlKind(descriptor);
    if (kind) return kind;
    if (rail?.side === 'right' && rail.player) return '';
    return '';
  }

  function isCompactFooterControl(element) {
    const rail = compactRailFor(element);
    return Boolean(rail && rail.side === 'left-bottom' && rail.count >= 3 && rail.count <= 8 && rail.item === element);
  }

  // Some Douyin layouts mount the four lower-left shortcut buttons in a
  // viewport-level `#panel-menu` that sits just outside the video's frame.
  // It is still a compact control rail, but `hasPlayerContext()` cannot prove
  // ownership from the video rectangle alone. Require the complete rail
  // shape before allowing this narrow geometry-only fallback.
  function isViewportLeftBottomQuickRail(rail) {
    if (!rail?.item || rail.side !== 'left-bottom' || rail.count < 3 || rail.count > 8) return false;
    const parent = rail.item.parentElement;
    if (!(parent instanceof Element)) return false;
    const parentRect = parent.getBoundingClientRect();
    const viewportWidth = window.innerWidth || 1;
    const viewportHeight = window.innerHeight || 1;
    if (parentRect.left > viewportWidth * 0.22
      || parentRect.bottom < viewportHeight * 0.82
      || parentRect.width > 260
      || parentRect.height > 120) return false;
    const children = railLayoutChildren(parent, 8);
    if (children.length !== rail.count) return false;
    return children.every(child => {
      const rect = child.getBoundingClientRect();
      return rect.width >= 18 && rect.width <= 80
        && rect.height >= 18 && rect.height <= 80
        && hasQuickRailVisual(child)
        && textOf(child, 40).length === 0;
    });
  }

  function isLegalFooter(element) {
    if (isCompactFooterControl(element)) return false;
    const footer = element.closest('footer,[role="contentinfo"]');
    if (!footer) return false;
    const rect = footer.getBoundingClientRect();
    // Player overlays are occasionally implemented with footer-like wrappers.
    // Keep their lower-left controls eligible; only reject a page-level footer.
    const viewport = { width: window.innerWidth || 1, height: window.innerHeight || 1 };
    if (footer.querySelector('video') || (rect.top < viewport.height * 0.78 && rect.left < viewport.width * 0.58)) return false;
    return rect.height > 120 || textOf(footer, 500).length > 220;
  }

  function bucket(value, size) {
    return Math.round(value / size) * size;
  }

  function interactiveCount(element) {
    if (!(element instanceof Element)) return 0;
    if (state.scanning && state.interactiveCache.has(element)) return state.interactiveCache.get(element);
    const count = element.querySelectorAll('a,button,[role="button"],[role="tab"],[role="menuitem"],input,textarea,[tabindex]:not([tabindex="-1"])').length;
    if (state.scanning) state.interactiveCache.set(element, count);
    return count;
  }

  function isAtomicSeed(element) {
    if (isPlayerChromeElement(element)) return false;
    if (!isVisible(element)) return false;
    const tag = element.tagName.toLowerCase();
    if (['html', 'body', 'main', 'footer', 'svg', 'path', 'img', 'span', 'p', 'i'].includes(tag) && !stableAttr(element)) return false;
    const semantic = ['a', 'button', 'input', 'textarea'].includes(tag) || element.matches('[role="button"],[role="tab"],[role="menuitem"],[tabindex]:not([tabindex="-1"])');
    const stable = Boolean(stableAttr(element));
    const style = getComputedStyle(element);
    const pointer = style.cursor === 'pointer' || typeof element.onclick === 'function';
    const rect = element.getBoundingClientRect();
    if (rect.width > 420 || rect.height > 180) return false;
    if (element.children.length > 6 || interactiveCount(element) > 5) return false;
    if (tag === 'div' && !stable && element.querySelector('a,button')) return false;
    if (semantic || stable) return true;
    if (pointer && tag === 'div' && rect.width <= 140 && rect.height <= 140) return true;
    return pointer && ['li', 'label'].includes(tag) && textOf(element).length > 0;
  }

  function isAtomicRoot(element, minimum = MIN_BOX) {
    if (!isVisibleWithMinimum(element, minimum)) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width > 420 || rect.height > 180) return false;
    if (element.children.length > 8 || interactiveCount(element) > 5) return false;
    return true;
  }

  function normalizeAtomicSeed(element) {
    const actionableParent = element.closest('a,button,[role="button"],[role="tab"],[role="menuitem"]');
    let normalized = element;
    if (actionableParent && actionableParent !== element) {
      const parentRect = actionableParent.getBoundingClientRect();
      const parentArea = Math.max(1, parentRect.width * parentRect.height);
      // The clickable ancestor is the layout item users perceive. This is
      // deliberately independent of icon/text child size.
      if (parentRect.width <= 420 && parentRect.height <= 180 && parentArea <= 60000 && interactiveCount(actionableParent) <= 5) {
        normalized = actionableParent;
      }
    }
    return nearestLayoutItem(normalized);
  }

  function hasIconGraphic(element) {
    if (!(element instanceof Element)) return false;
    if (state.scanning && state.iconGraphicCache.has(element)) return state.iconGraphicCache.get(element);
    const tag = element.tagName.toLowerCase();
    const result = tag === 'svg' || tag === 'img' || Boolean(element.querySelector('svg,img,[class*="icon"],[class*="Icon"]'));
    if (state.scanning) state.iconGraphicCache.set(element, result);
    return result;
  }

  function hasQuickRailVisual(element) {
    if (!(element instanceof Element)) return false;
    if (hasIconGraphic(element)) return true;
    try {
      const style = getComputedStyle(element);
      if ((style.backgroundImage && style.backgroundImage !== 'none')
        || (style.maskImage && style.maskImage !== 'none')
        || (style.webkitMaskImage && style.webkitMaskImage !== 'none')) return true;
      const before = getComputedStyle(element, '::before');
      const after = getComputedStyle(element, '::after');
      if ([before, after].some(pseudo => pseudo.content && pseudo.content !== 'none' && pseudo.content !== 'normal')) return true;
    } catch (_) { /* pseudo styles are optional */ }
    return false;
  }

  // The lower-left quick rail contains icon-only anonymous divs. It is safe
  // to accept them only after proving they belong to the compact 3-8 item rail.
  function isIconEdgeSeed(element) {
    if (!(element instanceof Element) || element.closest(`[${UI_ATTR}]`) || !isVisibleWithMinimum(element, 18)) return false;
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const rail = compactRailFor(element);
    const root = rail?.item;
    if (!root || rail.side !== 'left-bottom' || rail.count < 3 || rail.count > 8) return false;
    if (!rail.player
      && !captionVideoForRect(root.getBoundingClientRect())?.active
      && !isViewportLeftBottomQuickRail(rail)) return false;
    const rect = root.getBoundingClientRect();
    if (rect.left > width * 0.18 || rect.bottom < height * 0.88 || rect.top > height * 1.01) return false;
    if (rect.width > 80 || rect.height > 80 || !hasQuickRailVisual(root)) return false;
    return textOf(root, 40).length === 0 || Boolean(stableAttr(root));
  }

  function collectLeftBottomPlayerRailSeeds() {
    const seeds = new Set();
    const v = visibleVideoRects().find(item => item.active) || visibleVideoRects()[0];
    if (!v) return [];
    const pb = playerBoundsForVideo(v);
    const roots = [];
    for (const r of playerSearchRoots(v)) {
      if (r && r !== v.element && !roots.includes(r)) roots.push(r);
    }
    let budget = 1600;
    for (const root of roots) {
      if (!root.isConnected) continue;
      const nodes = [root, ...root.querySelectorAll('div, section, ul')];
      for (const el of nodes) {
        if (budget-- <= 0) break;
        if (isPlayerChromeElement(el) || el.closest('[' + UI_ATTR + ']')) continue;
        const st = getComputedStyle(el);
        if (!['flex', 'inline-flex', 'grid', 'inline-grid'].includes(st.display)) continue;
        if (st.flexDirection === 'column') continue;
        const r = el.getBoundingClientRect();
        if (r.width < 90 || r.height < 24 || r.height > 130) continue;
        if (r.left < pb.left - 24 || r.left > pb.left + pb.width * 0.42 || r.top < pb.top + pb.height * 0.62 || r.bottom > pb.bottom + 24) continue;
        const kids = [...el.children];
        if (kids.length < 2 || kids.length > 7) continue;
        const iconKids = kids.filter(k => isVisibleWithMinimum(k, 8) && (hasIconGraphic(k) || k.querySelector('svg,img') || textOf(k, 30).length <= 24));
        if (iconKids.length < 2 || iconKids.length !== kids.length) continue;
        for (const k of kids) { if (isVisibleWithMinimum(k, 8)) seeds.add(k); }
      }
    }
    return [...seeds];
  }

  function collectIconEdgeSeeds(options = {}) {
    const dynamicOnly = options.dynamicOnly === true;
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const roots = new Set();
    const xs = dynamicOnly
      ? Array.from({ length: 4 }, (_, index) => width * (0.01 + index * 0.030))
      : Array.from({ length: 12 }, (_, index) => width * (0.008 + index * 0.012));
    const ys = dynamicOnly
      ? [height * 0.93, height * 0.975]
      : [height * 0.89, height * 0.92, height * 0.945, height * 0.97, height * 0.99];
    for (const x of xs) {
      for (const y of ys) {
        const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
        for (const found of stack.slice(0, dynamicOnly ? 5 : 10)) {
          let current = found;
          for (let depth = 0; current && current !== document.body && depth < (dynamicOnly ? 4 : 6); depth += 1, current = current.parentElement) {
            if (isIconEdgeSeed(current)) roots.add(normalizeAtomicSeed(current));
          }
        }
      }
    }
    return [...roots].filter(Boolean);
  }

  function isRightRailIconSeed(element) {
    if (!(element instanceof Element) || element.closest(`[${UI_ATTR}]`) || !isVisibleWithMinimum(element, 16)) return false;
    const rail = compactRailFor(element);
    const root = rail?.item;
    if (!root || rail.side !== 'right' || !['column', 'grid'].includes(rail.direction) || rail.count < 3 || rail.count > 16) return false;
    const rect = root.getBoundingClientRect();
    if (!(rail.player || rectIsNearActiveVideo(rect))) return false;
    if (rect.width > 180 || rect.height > 150) return false;
    const tag = root.tagName.toLowerCase();
    const semantic = ['a', 'button'].includes(tag) || root.matches('[role="button"],[role="tab"],[role="menuitem"],[tabindex]:not([tabindex="-1"])');
    return semantic || Boolean(stableAttr(root)) || hasIconGraphic(root) || textOf(root, 50).length > 0;
  }

  function collectRightRailSeeds(options = {}) {
    const dynamicOnly = options.dynamicOnly === true;
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const roots = new Set();
    const points = new Map();
    const addPoint = (x, y) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      points.set(`${Math.round(x)}:${Math.round(y)}`, { x, y });
    };
    const viewportXs = (dynamicOnly ? [0.88, 0.97] : [0.78, 0.88, 0.97]).map(fraction => width * fraction);
    const viewportYs = dynamicOnly
      ? Array.from({ length: 5 }, (_, index) => height * (0.22 + index * 0.13))
      : Array.from({ length: 14 }, (_, index) => height * (0.12 + index * 0.06));
    for (const x of viewportXs) for (const y of viewportYs) addPoint(x, y);
    // When the player is centered, its right rail can sit far left of the
    // viewport edge. Sample relative to each visible video as well.
    for (const video of visibleVideoRects().filter(item => item.active).slice(0, 1)) {
      const player = playerBoundsForVideo(video);
      const xs = dynamicOnly
        ? [player.right - 8, player.right + 24, player.left + player.width * 0.88]
        : [player.right - 4, player.right - 18, player.right + 18, player.right + 48, player.left + player.width * 0.88];
      const steps = dynamicOnly
        ? Array.from({ length: 6 }, (_, index) => player.top + player.height * (0.18 + index * 0.13))
        : Array.from({ length: 16 }, (_, index) => player.top + player.height * (0.08 + index * 0.060));
      for (const x of xs) for (const y of steps) addPoint(x, y);
    }
    const checked = new Set();
    for (const { x, y } of points.values()) {
      const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
      for (const found of stack.slice(0, dynamicOnly ? 5 : 10)) {
        let current = found;
        for (let depth = 0; current && current !== document.body && depth < (dynamicOnly ? 5 : 8); depth += 1, current = current.parentElement) {
          if (checked.has(current)) continue;
          checked.add(current);
          if (isRightRailIconSeed(current)) roots.add(normalizeAtomicSeed(current));
        }
      }
    }
    return [...roots].filter(Boolean);
  }

  function nearestLayoutItem(element) {
    const rail = compactRailFor(element);
    if (rail?.item) return rail.item;
    let node = element;
    const maxDepth = state.scanDynamicOnly ? 8 : 12;
    for (let depth = 0; node && node.parentElement && node.parentElement !== document.body && depth < maxDepth; depth += 1) {
      const parent = node.parentElement;
      const display = getComputedStyle(parent).display;
      const isLayoutParent = ['flex', 'inline-flex', 'grid', 'inline-grid'].includes(display);
      const enclosingAction = parent.closest('a,button,[role="button"],[role="tab"],[role="menuitem"]');
      const isInsideActionChildLayout = enclosingAction && enclosingAction !== parent;
      if (isLayoutParent && !isInsideActionChildLayout && parent.children.length >= 3) {
        const rect = node.getBoundingClientRect();
        const area = Math.max(1, rect.width * rect.height);
        if (rect.width <= 420 && rect.height <= 180 && area >= 160) {
          const siblings = [...parent.children].filter(child => child !== node && isVisibleWithMinimum(child, 12));
          const comparable = siblings.filter(child => {
            const childRect = child.getBoundingClientRect();
            const widthRatio = Math.max(rect.width, childRect.width) / Math.max(1, Math.min(rect.width, childRect.width));
            const heightRatio = Math.max(rect.height, childRect.height) / Math.max(1, Math.min(rect.height, childRect.height));
            return widthRatio <= 3.5 && heightRatio <= 3.5;
          }).length;
          if (comparable >= 2) return node;
        }
      }
      node = parent;
    }
    return element;
  }

  function captionVideoForRect(rect) {
    if (!rect) return null;
    const allVideos = visibleVideoRects();
    const videos = allVideos.filter(video => video.active);
    if (!videos.length) return null;
    let best = null;
    for (const video of videos) {
      const player = playerBoundsForVideo(video);
      const verticalOverlap = Math.max(0, Math.min(rect.bottom, player.bottom) - Math.max(rect.top, player.top));
      const lowerHalf = rect.top >= player.top + player.height * 0.42 && rect.top <= player.bottom + 24;
      const leftOverlay = rect.left >= player.left - Math.min(100, player.width * 0.08)
        && rect.left <= player.left + player.width * 0.58
        && rect.right <= player.left + player.width * 0.84;
      const bounded = rect.width <= Math.min(560, player.width * 0.46) && rect.height <= Math.min(220, player.height * 0.44);
      if (verticalOverlap < Math.min(50, Math.max(24, rect.height * 0.45)) || !lowerHalf || !leftOverlay || !bounded) continue;
      const score = verticalOverlap + (leftOverlay ? 80 : 0) + (lowerHalf ? 40 : 0);
      if (!best || score > best.score) best = { ...video, player, score };
    }
    return best;
  }

  function isPlayerChromeElement(element) {
    if (!(element instanceof Element)) return false;
    // Native closest() walks the full ancestor chain in C++ and is not limited
    // to 5 hops (clarity menu items sit deeper inside xg-right-grid).
    try {
      if (element.closest('xg-controls, .xgplayer-controls, .xg-inner-controls, .xg-left-grid, .xg-center-grid, .xg-right-grid, .xgplayer-time, .xgplayer-playclarity-setting, .xgplayer-playback-setting, .xgplayer-texttrack, .xgplayer-progress, .xgplayer-playswitch, [class*="danmakuInputContainer"], [id*="danmakuInputContainer"], [class*="chapterContainer"]')) return true;
    } catch (_) { /* fall through to attribute walk */ }
    let node = element;
    while (node && node !== document.body) {
      const tag = node.tagName?.toLowerCase() || '';
      const descriptor = [tag, node.id || '', typeof node.className === 'string' ? node.className : ''].join(' ');
      if (/(?:^|[\s_-])(xgplayer-controls|xg-inner-controls|xg-left-grid|xg-center-grid|xg-right-grid|xgplayer-time|danmakuContainer|danmakuInputContainer|chapterContainer|chapter-control|time-control)(?:$|[\s_-])/i.test(descriptor)) return true;
      node = node.parentElement;
    }
    return false;
  }

  function isPlayerCaptionStructure(element) {
    if (!(element instanceof Element)) return false;
    let node = element;
    for (let depth = 0; node && node !== document.body && depth < 12; depth += 1, node = node.parentElement) {
      const tag = node.tagName?.toLowerCase() || '';
      const classText = typeof node.className === 'string' ? node.className : '';
      const descriptor = `${tag} ${node.id || ''} ${classText}`;
      if (/(?:video-info-detail|xgplayer-video-info-wrap|player-position-box-bottom|video-position-box-bottom|video-info-wrap)/i.test(descriptor)) return true;
    }
    return false;
  }

  // The ordinary video description has an icon/text/link-rich wrapper that
  // can look exactly like a sponsored card to the anonymous structural
  // matcher. Keep the broad `player-position-box-bottom` hint for caption
  // discovery, but explicitly identify the description subtree so promo
  // detection cannot promote it to `player-promo`.
  function hasCaptionTagLink(element) {
    if (!(element instanceof Element)) return false;
    const links = element.matches('a[href]') ? [element] : [...element.querySelectorAll('a[href]')].slice(0, 12);
    return links.some(link => /(?:\/search\/|aweme_id=|gid=)/i.test(link.getAttribute('href') || '')
      && /^#|搜索|话题/.test(textOf(link, 80)));
  }

  function captionOverlayCandidate(element, rect = element?.getBoundingClientRect?.()) {
    if (!(element instanceof Element) || !rect) return false;
    if (isPlayerChromeElement(element)) return false;
    // QR / app-download cards occasionally pop over the lower-left band; they
    // are square cards, not video caption text or hashtag chips.
    const shortText = textOf(element, 20);
    if ((shortText === '二维码' || shortText.includes('扫码')) && rect.height >= 100 && rect.width <= rect.height * 1.35) return false;
    const video = captionVideoForRect(rect);
    if (!video?.active) return false;
    const rail = compactRailFor(element);
    // The icon-only lower-left quick rail shares the same screen band as the
    // description. Keep those buttons in the left group; text-bearing chips
    // such as #csgo/#cs2 remain eligible for caption discovery.
    if (rail?.side === 'left-bottom' && !textOf(element, 120) && hasIconGraphic(element)) return false;
    const player = playerBoundsForVideo(video);
    const lower = rect.top >= player.top + player.height * 0.42
      && rect.bottom <= player.bottom + 42;
    const left = rect.left >= player.left - 48
      && rect.left <= player.left + player.width * 0.62
      && rect.right <= player.left + player.width * 0.86;
    const bounded = rect.width <= Math.min(620, player.width * 0.60)
      && rect.height <= Math.min(260, player.height * 0.48);
    return lower && left && bounded;
  }

  function captionLaneFor(element, video) {
    if (!(element instanceof Element) || !video) return '';
    const player = playerBoundsForVideo(video);
    let node = element;
    for (let depth = 0; node && node !== document.body && depth < 8; depth += 1, node = node.parentElement) {
      const parent = node.parentElement;
      if (!parent) break;
      const style = getComputedStyle(parent);
      if (!['flex', 'inline-flex', 'grid', 'inline-grid'].includes(style.display)) continue;
      const parentRect = parent.getBoundingClientRect();
      const inPlayer = parentRect.left >= player.left - 36
        && parentRect.right <= player.right + 36
        && parentRect.bottom >= player.top + player.height * 0.42
        && parentRect.top <= player.bottom + 30
        && !parent.querySelector('video');
      if (!inPlayer) continue;
      // Preserve the original lane ordinal when another caption chip is
      // hidden; otherwise #cs2 can inherit #csgo's index on the next match.
      const children = railLayoutChildren(parent, 8);
      const index = children.indexOf(node);
      if (index < 0 || children.length < 2 || children.length > 20) continue;
      return `${layoutDirection(style)}:${index}:${children.length}`;
    }
    return '';
  }

  function captionShapeFor(element, video) {
    if (!(element instanceof Element) || !video) return null;
    if (state.scanning && state.captionShapeCache.has(element)) return state.captionShapeCache.get(element);
    const rect = element.getBoundingClientRect();
    const player = playerBoundsForVideo(video);
    const style = getComputedStyle(element);
    const hasLink = Boolean(element.matches('a,button,[role="button"],[role="link"]')
      || element.querySelector('a[href],button,[role="button"],[role="link"]')
      || style.cursor === 'pointer'
      || typeof element.onclick === 'function');
    const aspect = rect.width / Math.max(1, rect.height);
    const lineHeight = Number.parseFloat(style.lineHeight);
    const lineCount = Number.isFinite(lineHeight) && lineHeight > 0
      ? Math.max(1, Math.min(5, Math.round(rect.height / lineHeight)))
      : Math.max(1, Math.min(5, Math.round(rect.height / 22)));
    const shape = {
      layout: aspect >= 3.2 ? 'wide' : aspect >= 1.45 ? 'row' : 'compact',
      icon: hasIconGraphic(element),
      link: hasLink,
      lane: captionLaneFor(element, video),
      interactive: Math.min(interactiveCount(element), 8),
      children: Math.min(element.children.length, 8),
      textOnly: !hasIconGraphic(element) && !hasLink && interactiveCount(element) === 0,
      lineCount,
      widthRatio: Math.round((rect.width / Math.max(1, player.width)) * 20),
      heightRatio: Math.round((rect.height / Math.max(1, player.height)) * 20),
      positioned: ['absolute', 'fixed', 'sticky'].includes(style.position),
    };
    if (state.scanning) state.captionShapeCache.set(element, shape);
    return shape;
  }

  // A mounted game/app card is the first item in the player's lower overlay
  // (the ordinary author/description content follows it).  This structural
  // check keeps an avatar + title + hashtag wrapper from being promoted to a
  // promo merely because it also contains an image and a link.  It does not
  // depend on Douyin's generated class names; stable player geometry and the
  // local sibling order are the identity signals.
  function hasDelegatedPlayerAction(element, video) {
    if (!(element instanceof Element) || !video) return false;
    let node = element;
    const cardRect = element.getBoundingClientRect();
    const player = playerBoundsForVideo(video);
    for (let depth = 0; node && node !== document.body && depth < 4; depth += 1, node = node.parentElement) {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      const bounded = rect.left >= player.left - 60
        && rect.right <= player.right + 80
        && rect.top >= player.top + player.height * 0.40
        && rect.bottom <= player.bottom + 40
        && rect.width <= Math.min(680, player.width * 0.70)
        && rect.height <= Math.min(220, player.height * 0.44);
      if (!bounded) continue;
      const pointer = style.cursor === 'pointer' || typeof node.onclick === 'function';
      const actionRole = node.matches('a,button,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])');
      const sameCard = rect.left <= cardRect.left + 8 && rect.right >= cardRect.right - 8
        && rect.top <= cardRect.top + 8 && rect.bottom >= cardRect.bottom - 8;
      if (sameCard && (pointer || actionRole)) return true;
    }
    return false;
  }

  // Keep the card shell, even when the hit-tested node is an inner icon or
  // anchor. The generic normalizer intentionally descends into actionable
  // children, which is correct for navigation buttons but would leave the
  // card background and hit area behind when an ad is hidden.
  // Kept as a compatibility alias for older call sites. New promo discovery
  // uses `isPromoRoot`/`normalizePromoRoot` explicitly.
  function isCaptionAtomicSeed(element) {
    if (!(element instanceof Element) || element.closest(`[${UI_ATTR}]`) || !isVisibleWithMinimum(element, 12)) return false;
    const rect = element.getBoundingClientRect();
    const video = captionVideoForRect(rect);
    const player = video && playerBoundsForVideo(video);
    if (!video || !player || rect.width > Math.min(520, player.width * 0.46) || rect.height > Math.min(190, player.height * 0.44)) return false;
    if (isPlayerChromeElement(element)) return false;
    const rail = compactRailFor(element);
    if (rail?.side === 'left-bottom' && !textOf(element, 120) && hasIconGraphic(element)) return false;
    const tag = element.tagName.toLowerCase();
    const stable = Boolean(stableAttr(element));
    const style = getComputedStyle(element);
    const semantic = ['a', 'button', 'input', 'textarea'].includes(tag) || element.matches('[role="button"],[role="tab"],[role="menuitem"],[tabindex]:not([tabindex="-1"])');
    const pointer = style.cursor === 'pointer' || typeof element.onclick === 'function';
    const label = textOf(element, 120);
    if (!(semantic || stable || pointer)) return false;
    // A caption wrapper can contain several independent links. Retain its
    // atomic descendants instead of turning the entire description into one row.
    if (!semantic && !stable && ['div', 'section'].includes(tag) && (element.children.length > 2 || (element.children.length > 1 && rect.width > 220) || interactiveCount(element) > 3)) return false;
    return label.length > 0 || semantic || stable;
  }

  function captionContentMetrics(element, minimum = 8) {
    if (!(element instanceof Element) || element.closest(`[${UI_ATTR}]`) || !isVisibleWithMinimum(element, minimum)) return null;
    const actionParent = element.closest('a,button,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])');
    if (actionParent && actionParent !== element) return null;
    if (element.parentElement && getComputedStyle(element.parentElement).cursor === 'pointer') return null;
    const rect = element.getBoundingClientRect();
    const video = captionVideoForRect(rect);
    if (!video || !video.active || element.querySelector('video')) return null;
    const player = playerBoundsForVideo(video);
    if (rect.width > Math.min(560, player.width * 0.52)
      || rect.height > Math.min(120, player.height * 0.24)
      || rect.width < 18) return null;
    const text = textOf(element, 220);
    if (text.length < 2) return null;
    const style = getComputedStyle(element);
    const actionable = element.matches('a,button,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])')
      || element.querySelector('a,button,[role="button"],[role="link"],[tabindex]:not([tabindex="-1"])')
      || style.cursor === 'pointer'
      || typeof element.onclick === 'function';
    if (actionable || stableAttr(element) || hasIconGraphic(element)) return null;
    const nestedBlocks = element.querySelectorAll('div,p,section,article,ul,ol').length;
    if (nestedBlocks > 2 || element.children.length > 5 || interactiveCount(element) > 0) return null;
    const lineHeight = Number.parseFloat(style.lineHeight);
    const lineCount = Number.isFinite(lineHeight) && lineHeight > 0
      ? Math.max(1, Math.min(5, Math.round(rect.height / lineHeight)))
      : Math.max(1, Math.min(5, Math.round(rect.height / 22)));
    return { element, rect, video, player, text, lineCount };
  }

  function normalizeCaptionContentRoot(element) {
    const first = captionContentMetrics(element, 6);
    if (!first) return null;
    let best = first;
    let node = element.parentElement;
    for (let depth = 0; node && node !== document.body && depth < 3; depth += 1, node = node.parentElement) {
      const metrics = captionContentMetrics(node, 8);
      if (!metrics) break;
      const sameText = metrics.text === first.text;
      const modest = metrics.rect.width <= first.rect.width * 1.35
        && metrics.rect.height <= first.rect.height * 1.8;
      if (!sameText || !modest) break;
      best = metrics;
    }
    return best.element;
  }

  function collectCaptionContentSeeds(options = {}) {
    const dynamicOnly = options.dynamicOnly === true;
    const roots = new Set();
    const points = new Map();
    const addPoint = (x, y) => {
      if (x < 0 || y < 0 || x >= (window.innerWidth || 1) || y >= (window.innerHeight || 1)) return;
      points.set(`${Math.round(x)}:${Math.round(y)}`, { x, y });
    };
    for (const video of visibleVideoRects().filter(item => item.active).slice(0, 1)) {
      const player = playerBoundsForVideo(video);
      const xs = (dynamicOnly ? [0.05, 0.15, 0.28, 0.42] : [0.03, 0.10, 0.20, 0.32, 0.46])
        .map(f => player.left + player.width * f);
      const ys = (dynamicOnly ? [0.58, 0.68, 0.78, 0.88] : [0.60, 0.68, 0.76, 0.84, 0.92])
        .map(f => player.top + player.height * f);
      for (const x of xs) for (const y of ys) addPoint(x, y);
    }
    for (const { x, y } of points.values()) {
      const stack = typeof document.elementsFromPoint === 'function'
        ? document.elementsFromPoint(x, y)
        : [document.elementFromPoint(x, y)];
      for (const found of stack.slice(0, dynamicOnly ? 5 : 10)) {
        let node = found;
        for (let depth = 0; node && node !== document.body && depth < (dynamicOnly ? 4 : 8); depth += 1, node = node.parentElement) {
          const root = normalizeCaptionContentRoot(node);
          if (root) roots.add(root);
        }
      }
    }
    return [...roots].filter(Boolean);
  }

  function collectCaptionSeeds(options = {}) {
    const dynamicOnly = options.dynamicOnly === true;
    const roots = new Set();
    const points = new Map();
    const addPoint = (x, y) => {
      if (x < 0 || y < 0 || x >= (window.innerWidth || 1) || y >= (window.innerHeight || 1)) return;
      points.set(`${Math.round(x)}:${Math.round(y)}`, { x, y });
    };
    // The description is an overlay relative to the active player. Sampling
    // each video first keeps it discoverable when the player is centered,
    // resized, or moved by a responsive layout.
    // Caption controls are player-local. Sampling only the stable active
    // player avoids probing the page-wide viewport grid and prefetched videos.
    for (const video of visibleVideoRects().filter(item => item.active).slice(0, 1)) {
      const player = playerBoundsForVideo(video);
      const xs = dynamicOnly
        ? [player.left + player.width * 0.05, player.left + player.width * 0.15, player.left + player.width * 0.28, player.left + player.width * 0.42]
        : [player.left + 8, player.left + player.width * 0.06, player.left + player.width * 0.16, player.left + player.width * 0.30, player.left + player.width * 0.48];
      const ys = dynamicOnly
        ? [player.top + player.height * 0.58, player.top + player.height * 0.68, player.top + player.height * 0.78, player.top + player.height * 0.88]
        : [player.top + player.height * 0.58, player.top + player.height * 0.68, player.top + player.height * 0.78, player.top + player.height * 0.88, player.bottom - 8];
      for (const x of xs) for (const y of ys) addPoint(x, y);
    }
    const checked = new Set();
    for (const { x, y } of points.values()) {
      const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
      for (const found of stack.slice(0, dynamicOnly ? 5 : 8)) {
        let current = found;
        for (let depth = 0; current && current !== document.body && depth < (dynamicOnly ? 3 : 4); depth += 1, current = current.parentElement) {
          if (checked.has(current)) continue;
          checked.add(current);
          if (isCaptionAtomicSeed(current)) roots.add(normalizeAtomicSeed(current));
        }
      }
    }
    return [...roots].filter(Boolean);
  }

  function isEdgeAtomicSeed(element, region) {
    if (!(element instanceof Element) || element.closest(`[${UI_ATTR}]`) || !isVisibleWithMinimum(element, 16)) return false;
    if (isPlayerChromeElement(element)) return false;
    const rect = element.getBoundingClientRect();
    // Player caption links/tags occupy the same viewport band as the global
    // left/bottom edges. Let caption discovery own them; otherwise the edge
    // sampler creates a second, wrong-region candidate for every hashtag.
    // A class name such as `player-position-box-bottom` is only a hint. The
    // geometry must also place this exact node inside the active player's
    // lower-left overlay before the edge sampler gives it to caption logic.
    if (captionOverlayCandidate(element, rect)) return false;
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const inRegion = region === 'top'
      ? rect.top < height * 0.24 && rect.bottom < height * 0.32
      : region === 'left'
        ? rect.left < width * 0.24 && rect.right < width * 0.32 && rect.top > height * 0.14 && rect.bottom < height * 0.92
        : region === 'right'
          ? rect.right > width * 0.76 && rect.left > width * 0.68 && rect.top > height * 0.14 && rect.bottom < height * 0.92
          : rect.bottom > height * 0.78 && rect.top > height * 0.68;
    if (!inRegion || rect.width > 380 || rect.height > 150) return false;
    const tag = element.tagName.toLowerCase();
    const stable = Boolean(stableAttr(element));
    const style = getComputedStyle(element);
    const semantic = ['a', 'button', 'input', 'textarea'].includes(tag) || element.matches('[role="button"],[role="tab"],[role="menuitem"],[tabindex]:not([tabindex="-1"])');
    const pointer = style.cursor === 'pointer' || typeof element.onclick === 'function';
    if (!(semantic || stable || pointer)) return false;
    if (!semantic && !stable && ['div', 'section', 'nav', 'aside'].includes(tag) && (element.children.length > 2 || interactiveCount(element) > 3)) return false;
    return textOf(element, 120).length > 0 || semantic || stable;
  }

  function collectEdgeSeeds() {
    const width = window.innerWidth || 1;
    const height = window.innerHeight || 1;
    const regions = {
      top: { xs: Array.from({ length: 25 }, (_, i) => width * (0.02 + i * 0.04)), ys: [height * 0.06, height * 0.12, height * 0.20] },
      left: { xs: [width * 0.03, width * 0.10, width * 0.18], ys: Array.from({ length: 12 }, (_, i) => height * (0.10 + i * 0.07)) },
      right: { xs: [width * 0.82, width * 0.90, width * 0.97], ys: Array.from({ length: 12 }, (_, i) => height * (0.10 + i * 0.07)) },
      bottom: { xs: Array.from({ length: 13 }, (_, i) => width * (0.08 + i * 0.07)), ys: [height * 0.82, height * 0.90, height * 0.97] },
    };
    const roots = new Set();
    for (const [region, points] of Object.entries(regions)) {
      const checked = new Set();
      for (const x of points.xs) {
        for (const y of points.ys) {
          const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
          for (const found of stack.slice(0, 6)) {
            let current = found;
            for (let depth = 0; current && current !== document.body && depth < 3; depth += 1, current = current.parentElement) {
              // Adjacent grid points hit the same ancestors repeatedly; test each once per region.
              if (checked.has(current)) continue;
              checked.add(current);
              if (isPlayerChromeElement(current)) continue;
              if (captionOverlayCandidate(current)) continue;
              if (isEdgeAtomicSeed(current, region)) roots.add(normalizeAtomicSeed(current));
            }
          }
        }
      }
    }
    return [...roots].filter(Boolean);
  }

  function buildFingerprint(element) {
    const rect = element.getBoundingClientRect();
    const ownHref = element.getAttribute('href') ? [hrefPattern(element.getAttribute('href'))] : [];
    const links = [...ownHref, ...[...element.querySelectorAll('a[href]')].slice(0, 12).map(link => hrefPattern(link.getAttribute('href')))].filter(Boolean);
    const directChildren = [...element.children].slice(0, 12).map(child => child.tagName.toLowerCase());
    const style = getComputedStyle(element);
    const ancestors = [];
    let parent = element.parentElement;
    for (let i = 0; i < 3 && parent && parent !== document.body; i += 1, parent = parent.parentElement) {
      const attr = stableAttr(parent);
      ancestors.push(attr || `${parent.tagName.toLowerCase()}:${Math.min(interactiveCount(parent), 20)}`);
    }
    const rail = railFingerprint(element);
    // 0.12.0: dual coordinate space. `slot`/`region` stay viewport-relative for
    // page chrome and for every rule saved by an older release; `pslot`/
    // `pregion` are added when this control really sits inside the player frame.
    const sphere = geometrySpaceFor(rect);
    // One signature computation per pass: svg hashing walks up to 24 path nodes.
    const iconSignature = svgSignature(element);
    const region = regionFor(rect, element);
    const groupAnchor = groupAnchorFor(element, { rail, region, geometrySpace: sphere.space });
    return normalizeRuleFingerprint({
      tag: element.tagName.toLowerCase(),
      role: element.getAttribute('role') || '',
      stable: stableAttr(element),
      anchor: stableAnchor(element),
      icon: iconSignature,
      controlKind: controlKindFor(element, rail),
      rail,
      links: [...new Set(links)].sort().slice(0, 8),
      directChildren,
      interactive: 1,
      region,
      position: ['fixed', 'sticky', 'absolute'].includes(style.position) ? style.position : 'flow',
      width: bucket(rect.width, 24),
      height: bucket(rect.height, 24),
      slot: [Math.round((rect.left / Math.max(1, innerWidth)) * 10), Math.round((rect.top / Math.max(1, innerHeight)) * 10)],
      geometrySpace: sphere.space,
      pslot: sphere.pslot,
      pregion: sphere.pregion,
      vslot: sphere.vslot,
      vregion: sphere.vregion,
      vslotSpace: sphere.vslotSpace,
      group: groupAnchor,
      iconHashes: [...new Set([iconSignature, groupAnchor?.icon].filter(Boolean))],
      ancestors,
      textHints: textOf(element, 100).split(/[\s|·、,，]+/).filter(token => token.length >= 2).slice(0, 6),
    }, textOf(element, 100), { verifiedPlayer: rail?.side === 'right' && rail.player === true });
  }

  function labelFor(element, fingerprint, index) {
    if (isDynamicPromoControl(fingerprint)) return '视频挂载广告';
    if (isDynamicCaptionControl(fingerprint)) {
      if (fingerprint.caption?.shape?.textOnly) {
        const slot = fingerprint.caption?.slot || [];
        return `视频文案 (${slot[0] ?? '-'},${slot[1] ?? '-'})`;
      }
      const lane = fingerprint.caption?.shape?.lane || '';
      const slot = fingerprint.caption?.slot || [];
      const laneParts = String(lane).split(':');
      const directionLabels = { row: '横向', column: '纵向', grid: '网格', wide: '横向' };
      const coordinate = directionLabels[laneParts[0]] || (slot[1] >= 14 ? '下方' : '简介');
      const ordinal = Number.isFinite(Number(laneParts[1]))
        ? ` #${Number(laneParts[1]) + 1}`
        : (Number.isInteger(fingerprint.rail?.index) ? ` #${fingerprint.rail.index + 1}` : '');
      return `视频简介控件 (${coordinate}${ordinal})`;
    }
    const kindLabels = CONTROL_KIND_LABELS;
    // Prefer semantic control names over changing numeric like/comment counts.
    if (fingerprint.controlKind && kindLabels[fingerprint.controlKind]) return kindLabels[fingerprint.controlKind];
    const text = textOf(element, 42);
    if (text) return text;
    const accessible = element.getAttribute('aria-label') || element.getAttribute('title') || element.getAttribute('data-e2e');
    if (accessible && !looksLikeGeneratedToken(accessible)) return accessible.slice(0, 42);
    if (fingerprint.rail?.side === 'left-bottom') return `左下快捷 #${fingerprint.rail.index + 1}`;
    if (fingerprint.rail?.side === 'right') return `右侧控件 #${fingerprint.rail.index + 1}`;
    const attr = fingerprint.stable.split('=').slice(1).join('=').trim();
    if (attr) return attr.length > 36 ? `${attr.slice(0, 36)}…` : attr;
    if (fingerprint.region !== 'center') return `${fingerprint.region} 模块 #${index}`;
    return `页面模块 #${index}`;
  }

  function markPlayerCaptionFingerprint(fingerprint, element) {
    const rect = element?.getBoundingClientRect?.();
    const video = rect && captionVideoForRect(rect);
    if (!rect || !video) return fingerprint;
    const player = playerBoundsForVideo(video);
    const direction = fingerprint.rail?.direction || 'row';
    const coordinate = direction === 'column'
      ? (rect.top - player.top) / Math.max(1, player.height)
      : (rect.left - player.left) / Math.max(1, player.width);
    const relativeIndex = Math.max(0, Math.min(24, Math.round(coordinate * 24)));
    const xSlot = Math.max(0, Math.min(20, Math.round(((rect.left - player.left) / Math.max(1, player.width)) * 20)));
    const ySlot = Math.max(0, Math.min(20, Math.round(((rect.top - player.top) / Math.max(1, player.height)) * 20)));
    fingerprint.zone = 'caption';
    fingerprint.region = 'caption';
    fingerprint.dynamic = 'player-caption';
    fingerprint.dynamicVerified = true;
    fingerprint.caption = {
      slot: [xSlot, ySlot],
      shape: captionShapeFor(element, video),
    };
    fingerprint.rail = {
      side: 'caption',
      direction,
      index: relativeIndex,
      count: Number.isInteger(fingerprint.rail?.count) ? fingerprint.rail.count : undefined,
      player: true,
    };
    return fingerprint;
  }

  function collectCandidates(options = {}) {
    const dynamicOnly = options.dynamicOnly === true;
    const semanticSelector = 'a,button,input,textarea,[role="button"],[role="tab"],[role="menuitem"],[tabindex]:not([tabindex="-1"]),[data-e2e],[data-testid],[data-test],[data-popupid],[aria-label],[aria-labelledby],[title],[data-index],[class*="player"],[class*="icon"],[class*="btn"],[class*="button"]';
    // A swipe only needs player-local controls. The old path walked up to 900
    // page-wide semantic nodes and measured each one, which could monopolize
    // the main thread for seconds while the feed was animating.
    const seeds = dynamicOnly
      ? []
      : [...document.querySelectorAll(semanticSelector)].filter(isAtomicSeed).slice(0, 900);
    const roots = new Map();
    const addRoot = (root, zone = '', priority = 0, savedRule = null) => {
      if (!root) return;
      let rootRect = root.getBoundingClientRect?.();
      let rail = compactRailFor(root);
      if (rail?.side === 'left-bottom' && rail.item && rail.item !== root) {
        root = rail.item;
        rootRect = root.getBoundingClientRect?.();
        rail = compactRailFor(root) || rail;
      }
      if (rail?.side === 'right' && rail.item && rail.item !== root) {
        const itemRect = rail.item.getBoundingClientRect();
        if (itemRect.width >= 16 && itemRect.width <= 180 && itemRect.height >= 16 && itemRect.height <= 150 && !rail.item.querySelector('video')) {
          root = rail.item;
          rootRect = root.getBoundingClientRect?.();
          rail = compactRailFor(root) || rail;
        }
      }
      const textContent = textOf(root, 120);
      const leftBottomQuick = rail?.side === 'left-bottom'
        && rail.item === root
        && rail.count >= 3
        && rail.count <= 8
        && !textContent
        && (rail.player || (rootRect && captionVideoForRect(rootRect)?.active));
      const captionGeometry = Boolean(rootRect && captionOverlayCandidate(root, rootRect));
      if (isPlayerCaptionStructure(root) && !captionGeometry && hasCaptionTagLink(root)) return;
      const captionRoot = !leftBottomQuick && captionGeometry
        && isCaptionAtomicSeed(root);
      const playerCaption = !leftBottomQuick && captionGeometry && isPlayerCaptionStructure(root)
        && (rail?.side !== 'left-bottom' || textContent.length > 0 || !hasIconGraphic(root));
      if (playerCaption) {
        zone = 'caption';
        priority = Math.max(priority, 3);
      }
      if (captionRoot) {
        zone = 'caption';
        priority = Math.max(priority, 3);
      }
      const verifiedCaptionZone = playerCaption || captionRoot;
      const hintedZone = zone === 'caption' && !verifiedCaptionZone ? '' : zone;
      const inferredZone = leftBottomQuick
        ? 'left-bottom'
        : verifiedCaptionZone
          ? 'caption'
          : hintedZone || (rail?.side === 'right' ? 'right' : '');
      const existing = roots.get(root);
      if (existing) {
        const preserveLeftBottom = existing.fingerprint?.rail?.side === 'left-bottom'
          && inferredZone === 'caption'
          && !playerCaption
          && !captionRoot;
        if (inferredZone && !preserveLeftBottom
          && (priority >= (existing.priority || 0) || inferredZone === 'caption')) {
          existing.zone = inferredZone;
          existing.fingerprint.zone = inferredZone;
          if (inferredZone === 'caption') existing.fingerprint.region = 'caption';
          if (inferredZone === 'caption' && !leftBottomQuick) markPlayerCaptionFingerprint(existing.fingerprint, root);
        }
        existing.priority = Math.max(existing.priority || 0, priority);
        if (savedRule) existing.savedRule = savedRule;
        return;
      }
      const fingerprint = buildFingerprint(root);
      if (inferredZone) fingerprint.zone = inferredZone;
      if (inferredZone === 'caption') fingerprint.region = 'caption';
      if (inferredZone === 'caption' && !leftBottomQuick) markPlayerCaptionFingerprint(fingerprint, root);
      roots.set(root, { element: root, fingerprint, zone: inferredZone, priority, savedRule });
    };
    if (!dynamicOnly) {
      for (const seed of seeds) {
        if (isPlayerChromeElement(seed)) continue;
        const root = normalizeAtomicSeed(seed);
        if (!root || isPlayerChromeElement(root) || !isAtomicRoot(root) || isLegalFooter(root)) continue;
        addRoot(root);
      }
    }

    const needsDynamicCatalog = !dynamicOnly || state.dynamicCatalogRequested || state.picker;
    const needsCaption = !dynamicOnly || needsDynamicCatalog || clampOpacity(state.opacity.caption) < 100
      || state.rules.some(rule => rule?.enabled
        && (isDynamicCaptionControl(rule.fingerprint) || isLegacyCaptionRule(rule.fingerprint)));
    const needsLeftBottom = !dynamicOnly || needsDynamicCatalog || state.rules.some(rule => rule?.enabled
      && rule.fingerprint?.rail?.side === 'left-bottom');
    const needsRight = !dynamicOnly || needsDynamicCatalog || clampOpacity(state.opacity.right) < 100
      || state.rules.some(rule => rule?.enabled
        && (isDynamicRightControl(rule.fingerprint) || isLegacyRightRule(rule.fingerprint)));

    // The lower-left video description is often rendered as anonymous,
    // pointer-enabled div/span nodes. Sample that bounded viewport region so
    // those controls remain discoverable without walking every body element.
    if (needsCaption) {
      for (const seed of collectCaptionSeeds({ dynamicOnly })) {
        const root = normalizeAtomicSeed(seed);
        if (!root || !isAtomicRoot(root, 12) || isLegalFooter(root)) continue;
        addRoot(root, 'caption', 2);
      }
    }

    // Plain author/description lines have no stable label or click target.
    // Their rule is structural: active-player slot, text-block shape and
    // local caption lane. The text itself is deliberately excluded.
    if (needsCaption) {
      for (const seed of collectCaptionContentSeeds({ dynamicOnly })) {
        if (!seed || isLegalFooter(seed)) continue;
        addRoot(seed, 'caption', 1);
      }
    }


    if (!dynamicOnly) {
      for (const seed of collectEdgeSeeds()) {
        const root = normalizeAtomicSeed(seed);
        if (!root || !isAtomicRoot(root, 16) || isLegalFooter(root)) continue;
        addRoot(root, '', 2);
      }
    }

    if (needsLeftBottom) {
      for (const root of collectLeftBottomPlayerRailSeeds()) {
        if (isAtomicRoot(root, 16) && !isLegalFooter(root)) addRoot(root, 'left-bottom', 4);
      }
      for (const seed of collectIconEdgeSeeds({ dynamicOnly })) {
        const root = normalizeAtomicSeed(seed);
        if (!root || !isAtomicRoot(root, 16) || isLegalFooter(root)) continue;
        addRoot(root, 'left-bottom', 4);
      }
    }

    // Video action buttons can be anonymous wrappers. Discover the whole
    // vertical player rail so new video instances are seen after a swipe.
    if (needsRight) {
      // 0.15.0: the anchored column is complete, so its children are seeds even
      // when the coarse sampling grid missed a button in this pass.
      const railVideo = visibleVideoRects().find(video => video.active);
      const anchoredRail = railContainerFor(railVideo);
      if (anchoredRail) {
        for (const child of [...anchoredRail.children].slice(0, 12)) {
          const root = child instanceof Element ? normalizeAtomicSeed(child) : null;
          if (!root || !isAtomicRoot(root, 16) || isLegalFooter(root)) continue;
          addRoot(root, 'right', 4);
        }
      }
      for (const seed of collectRightRailSeeds({ dynamicOnly })) {
        const root = normalizeAtomicSeed(seed);
        // When a verified active rail exists, ignore point-sampled buttons from
        // prefetched neighbouring rails so each video rail is listed once.
        if (anchoredRail && root && !anchoredRail.contains(root)) continue;
        if (!root || !isAtomicRoot(root, 16) || isLegalFooter(root)) continue;
        addRoot(root, 'right', 3);
      }
    }

    // Rehydrate saved stable anchors so hidden items keep their switch after reload.
    // The dynamic path already samples the active player; querying every saved
    // anchor would reintroduce a page-wide scan during a swipe.
    if (!dynamicOnly) for (const rule of state.rules) {
      const stable = rule.fingerprint?.anchor || rule.fingerprint?.stable || '';
      const separator = stable.indexOf('=');
      if (separator < 1) continue;
      const name = stable.slice(0, separator);
      const value = stable.slice(separator + 1);
      const anchored = [...document.querySelectorAll(`[${name}]`)]
        .filter(item => item.getAttribute(name) === value && !item.closest(`[${UI_ATTR}]`));
      const rootsForAnchor = [...new Set(anchored.map(normalizeAtomicSeed).filter(Boolean))]
        .filter(root => isAtomicRoot(root, 12))
        .filter(root => {
          if (anchored.length <= 1) return true;
          const fingerprint = buildFingerprint(root);
          const kind = rule.fingerprint.controlKind;
          if (kind && fingerprint.controlKind && kind !== fingerprint.controlKind) return false;
          return locationIsCompatible(fingerprint, rule.fingerprint);
        });
      // A duplicated data attribute is not a safe anchor by itself. Only
      // rehydrate a unique match, or a uniquely semantic player control.
      if (rootsForAnchor.length === 1) addRoot(rootsForAnchor[0], rule.fingerprint.zone || '', 4, rule);
    }

    // Prefer the smallest comparable layout item. Sorting ancestors first can
    // cause a page-level wrapper to swallow several independent buttons.
    const byArea = [...roots.values()].sort((a, b) => {
      const ar = a.element.getBoundingClientRect();
      const br = b.element.getBoundingClientRect();
      return (ar.width * ar.height) - (br.width * br.height);
    });
    const kept = [];
    for (const item of byArea) {
      const containing = kept.find(existing => item.element.contains(existing.element));
      if (containing) continue;
      const contained = kept.find(existing => existing.element.contains(item.element));
      if (contained) kept.splice(kept.indexOf(contained), 1);
      kept.push(item);
    }
    const limited = kept.sort((a, b) => b.priority - a.priority || (a.element.getBoundingClientRect().top - b.element.getBoundingClientRect().top) || (a.element.getBoundingClientRect().left - b.element.getBoundingClientRect().left)).slice(0, dynamicOnly ? MAX_DYNAMIC_CANDIDATES : MAX_CANDIDATES);
    const ordered = limited.sort((a, b) => {
      const ar = a.element.getBoundingClientRect();
      const br = b.element.getBoundingClientRect();
      return ar.top - br.top || ar.left - br.left;
    });

    return ordered.map((item, index) => ({
      id: candidateId(item.element, item.fingerprint),
      element: item.element,
      fingerprint: item.fingerprint,
      label: item.savedRule?.label || labelFor(item.element, item.fingerprint, index + 1),
    }));
  }

  function hash(value) {
    let result = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      result ^= value.charCodeAt(i);
      result = Math.imul(result, 16777619);
    }
    return (result >>> 0).toString(36);
  }

  function fingerprintKey(fingerprint) {
    return JSON.stringify({
      stable: fingerprint.stable,
      anchor: fingerprint.anchor,
      icon: fingerprint.icon,
      controlKind: fingerprint.controlKind,
      rail: fingerprint.rail,
      links: fingerprint.links,
      region: fingerprint.region,
      position: fingerprint.position,
      interactive: fingerprint.interactive,
      directChildren: fingerprint.directChildren,
      slot: fingerprint.slot,
    });
  }

  function candidateId(element, fingerprint) {
    let id = state.elementIds.get(element);
    if (!id) {
      id = `candidate-${hash(fingerprintKey(fingerprint))}-${state.nextElementId++}`;
      state.elementIds.set(element, id);
    }
    return id;
  }

  function anchorsFor(fingerprint) {
    return [fingerprint?.stable, fingerprint?.anchor].filter(Boolean);
  }

  function sameRailSide(a, b) {
    return Boolean(
      a?.rail?.side
      && b?.rail?.side
      && a.rail.side === b.rail.side
      && (!a.rail.direction || !b.rail.direction || a.rail.direction === b.rail.direction),
    );
  }

  function sameRailPosition(a, b) {
    if (!sameRailSide(a, b)) return false;
    if (Number.isInteger(a?.rail?.index) && Number.isInteger(b?.rail?.index)) {
      if (a.rail.side === 'left-bottom') return a.rail.index === b.rail.index;
      return Math.abs(a.rail.index - b.rail.index) <= 1;
    }
    if (a.rail.side === 'left-bottom') return false;
    return true;
  }

  function railIndexIsNear(a, b) {
    return Number.isInteger(a?.rail?.index) && Number.isInteger(b?.rail?.index)
      && (a.rail.side === 'left-bottom' || b.rail.side === 'left-bottom'
        ? a.rail.side === b.rail.side && a.rail.index === b.rail.index
        : Math.abs(a.rail.index - b.rail.index) <= 2);
  }

  function railIndexIsAdjacent(a, b) {
    return Number.isInteger(a?.rail?.index) && Number.isInteger(b?.rail?.index)
      && (a.rail.side === 'left-bottom' || b.rail.side === 'left-bottom'
        ? a.rail.side === b.rail.side && a.rail.index === b.rail.index
        : Math.abs(a.rail.index - b.rail.index) <= 1);
  }

  function textHintsOverlap(a, b) {
    const hints = new Set(a?.textHints || []);
    return [...(b?.textHints || [])].some(token => {
      if (token.length < 2 || /^\d+(?:\.\d+)?[万千百十亿kKmM%]*$/.test(token)) return false;
      if (!hints.has(token)) return false;
      // Canonical action words must agree with the semantic kind. This keeps
      // a stale label from matching a neighboring player action.
      const tokenKind = inferControlKind(token);
      if (tokenKind && a?.controlKind && a.controlKind !== tokenKind) return false;
      if (tokenKind && b?.controlKind && b.controlKind !== tokenKind) return false;
      return true;
    });
  }

  function isDynamicRightControl(fingerprint) {
    return Boolean(
      (fingerprint?.dynamic === 'player-right' && fingerprint.dynamicVerified === true)
      || (fingerprint?.rail?.side === 'right'
        && fingerprint.rail.player === true
        && fingerprint.dynamicVerified === true),
    );
  }

  function dynamicControlEvidence(a, b) {
    const sameAnchor = anchorsFor(a).some(anchor => anchorsFor(b).includes(anchor));
    const sameIcon = Boolean(a?.icon && b?.icon && a.icon === b.icon);
    const sameKind = Boolean(a?.controlKind && b?.controlKind && a.controlKind === b.controlKind);
    // Text is only a fallback when the same non-numeric token is present on
    // both sides. Counts, usernames and changing descriptions must never
    // become a cross-video identity by themselves.
    const sameLegacyName = textHintsOverlap(a, b) && railIndexIsAdjacent(a, b);
    const sameExactSlot = Number.isInteger(a?.rail?.index) && Number.isInteger(b?.rail?.index)
      && a.rail.index === b.rail.index;
    return { sameAnchor, sameIcon, sameKind, sameLegacyName, sameExactSlot };
  }

  function hasDynamicControlIdentity(fingerprint) {
    if (isDynamicCaptionControl(fingerprint)) {
      const slot = fingerprint.caption?.slot;
      const shape = fingerprint.caption?.shape;
      return Boolean(Array.isArray(slot) && slot.length >= 2 && shape && shape.layout);
    }
    if (isDynamicPromoControl(fingerprint)) {
      const slot = fingerprint.promo?.slot;
      const shape = fingerprint.promo?.shape;
      return Boolean(Array.isArray(slot) && slot.length >= 2 && shape
        && shape.layout && shape.icon && shape.text);
    }
    const meaningfulText = (fingerprint?.textHints || []).some(token => {
      return token.length >= 2 && !/^\d+(?:\.\d+)?[万千百十亿kKmM%]*$/.test(token);
    });
    return Boolean(fingerprint?.icon || fingerprint?.controlKind || anchorsFor(fingerprint).length || meaningfulText);
  }

  function matchingHardConstraints(current, saved) {
    if (!current || !saved) return false;
    if (current.controlKind && saved.controlKind && current.controlKind !== saved.controlKind) {
      // Caption kinds can be inferred from changing content ("关注", "评论").
      // Only two verified, structurally compatible caption slots may ignore
      // that difference. Promo kinds are canonicalised to player-promo, so a
      // conflicting promo kind is not a content change and remains invalid.
      const changingCaptionText = isDynamicCaptionControl(current) && isDynamicCaptionControl(saved)
        && captionStructureCompatible(current, saved);
      if (!changingCaptionText) return false;
    }
    const scopeOf = fingerprint => {
      const context = groupContextFor(fingerprint);
      const scope = isPlayerScopedFingerprint(fingerprint) ? 'player'
        : fingerprint.rail?.player === false || context?.scope === 'page' ? 'page' : '';
      const group = fingerprint.group;
      if (group?.scope && group.family && group.containerSignature
        && scope && group.scope !== scope) return 'invalid';
      return scope;
    };
    const currentScope = scopeOf(current);
    const savedScope = scopeOf(saved);
    if (currentScope === 'invalid' || savedScope === 'invalid') return false;
    // Missing scope on a legacy rule is unknown; an explicit conflict is not.
    if (currentScope && savedScope && currentScope !== savedScope) return false;
    if ((isLeftBottomFingerprint(current) || isLeftBottomFingerprint(saved))
      && !leftBottomIdentityCompatible(current, saved)) return false;
    if (isDynamicRuleFingerprint(saved)) {
      if (saved.dynamic === 'player-caption') return captionStructureCompatible(current, saved);
      if (saved.dynamic === 'player-promo') return false;
      if (saved.dynamic === 'player-right') return isDynamicRightControl(current);
    }
    return true;
  }

  function locationIsCompatible(current, saved) {
    if (!matchingHardConstraints(current, saved)) return false;
    const sameAnchor = anchorsFor(current).some(anchor => anchorsFor(saved).includes(anchor));
    // Scoped container evidence can forgive movement after identity guards pass.
    if (hasStructuralIdentity(current, saved)) return true;
    // Keep each lower-left quick action tied to its original sibling ordinal.
    // Do this before generic zone/slot checks because hiding a preceding item
    // changes the remaining buttons' viewport coordinates.
    if (isLeftBottomFingerprint(current) || isLeftBottomFingerprint(saved)) {
      return leftBottomIdentityCompatible(current, saved);
    }
    // A unique stable anchor can survive a responsive move from top/side/bottom
    // without becoming a different control. Dynamic player rules still need
    // their specific active-player context below.
    if (isDynamicRuleFingerprint(saved)) {
      const matchingPlayerContext = saved.dynamic === 'player-caption'
        ? captionStructureCompatible(current, saved)
        : saved.dynamic === 'player-promo'
          ? false
          : isDynamicRightControl(current);
      if (!matchingPlayerContext) return false;
      // Dynamic player rules are scoped by the active player slot. Their
      // changing text, generated classes and page-level region must not be
      // used as identity evidence.
      return true;
    }
    if (current?.geometrySpace === 'player' && saved?.geometrySpace === 'player') {
      // Both sides were measured against a player frame, so their viewport zone
      // and viewport region are drift artefacts and must not reject the rule.
      if (current.rail?.side && saved.rail?.side && current.rail.side !== saved.rail.side && !sameAnchor) return false;
      if (current.pregion && saved.pregion && current.pregion !== saved.pregion && !sameAnchor
        && !(sameRailSide(current, saved) && railIndexIsNear(current, saved))) return false;
      return true;
    }
    if (current?.zone && saved?.zone && current.zone !== saved.zone && !sameAnchor) return false;
    if (current?.rail?.side && saved?.rail?.side && current.rail.side !== saved.rail.side && !sameAnchor) return false;
    if (current?.region && saved?.region && current.region !== saved.region && !sameRailSide(current, saved) && !sameAnchor) return false;
    return true;
  }

  function matchScore(current, saved) {
    const a = current || {};
    const b = saved || {};
    if (!locationIsCompatible(a, b)) return 0;
    const evidence = dynamicControlEvidence(a, b);
    // The saved side must have been verified as a player control. A legacy
    // right-side rule may have `rail.player` from an older heuristic, but it
    // must go through the unique migration path before becoming dynamic.
    const dynamic = isDynamicPlayerControl(a) && isDynamicRuleFingerprint(b)
      && ((b.dynamic === 'player-caption' && captionStructureCompatible(a, b))
        || (b.dynamic === 'player-promo' && false)
        || (b.dynamic === 'player-right' && isDynamicRightControl(a)));
    if (a.controlKind && b.controlKind && a.controlKind !== b.controlKind
      && b.dynamic !== 'player-caption' && b.dynamic !== 'player-promo') return 0;
    if (dynamic) {
      if (b.dynamic === 'player-promo') return 0.96;
      if (b.dynamic === 'player-caption') {
        const exactSlot = a.caption?.slot?.[0] === b.caption?.slot?.[0]
          && a.caption?.slot?.[1] === b.caption?.slot?.[1];
        const sameLane = Boolean(a.caption?.shape?.lane && b.caption?.shape?.lane
          && captionLaneCompatible(a.caption.shape.lane, b.caption.shape.lane));
        const sameIcon = Boolean(a.caption?.shape?.icon && b.caption?.shape?.icon
          && a.icon && b.icon && a.icon === b.icon);
        if (sameIcon) return 0.985;
        if (exactSlot && sameLane) return 0.97;
        if (sameLane) return 0.93;
        return 0.88;
      }
      if (!sameRailSide(a, b) && !(isDynamicCaptionControl(a) && isDynamicCaptionControl(b))) return 0;
      // A matching icon or stable command name identifies the control across
      // a new video instance even if its height and sibling count change.
      if (evidence.sameKind) return 0.96;
      if (evidence.sameIcon && (evidence.sameExactSlot || railIndexIsAdjacent(a, b))) return 0.97;
      return 0;
    }
    let score = 0;
    let weight = 0;
    const compare = (condition, points, applicable = true) => { if (!applicable) return; weight += points; if (condition) score += points; };
    compare(evidence.sameAnchor, 0.32, Boolean(anchorsFor(a).length || anchorsFor(b).length));
    compare(Boolean(a.icon && b.icon && a.icon === b.icon), 0.14, Boolean(a.icon || b.icon));
    compare(Boolean(a.controlKind && a.controlKind === b.controlKind), 0.12, Boolean(a.controlKind || b.controlKind));
    compare(Boolean(a.role && a.role === b.role), 0.05, Boolean(a.role || b.role));
    compare(Boolean(a.region && a.region === b.region), 0.10);
    compare(Boolean(a.zone && b.zone && a.zone === b.zone), 0.12, Boolean(a.zone || b.zone));
    compare(sameRailSide(a, b), 0.12, Boolean(a.rail || b.rail));
    compare(railIndexIsNear(a, b), 0.12, Boolean(a.rail?.side && b.rail?.side));
    compare(Boolean(a.position && a.position === b.position), 0.08);
    compare(Math.abs((a.interactive || 0) - (b.interactive || 0)) <= 2, 0.10);
    compare(Math.abs((a.width || 0) - (b.width || 0)) <= 48, 0.06);
    compare(Math.abs((a.height || 0) - (b.height || 0)) <= 48, 0.06);
    const aLinks = new Set(a.links || []);
    const bLinks = new Set(b.links || []);
    compare([...aLinks].some(link => bLinks.has(link)), 0.15, aLinks.size > 0 && bLinks.size > 0);
    compare(textHintsOverlap(a, b), 0.16, (a.textHints || []).length > 0 && (b.textHints || []).length > 0);
    const aChildren = (a.directChildren || []).join(',');
    const bChildren = (b.directChildren || []).join(',');
    compare(Boolean(aChildren && aChildren === bChildren), 0.08, Boolean(aChildren || bChildren));
    // Positional evidence must come from the same coordinate space. Preference
    // order (0.14.0): video-relative slot, then frame-relative slot (0.12 rules),
    // then the viewport slot (page chrome and pre-0.12 rules). Mixing spaces
    // would reward exactly the drift these releases remove.
    const slotTier = (() => {
      if (a.vslot && b.vslot
        && a.vslotSpace === 'video' && b.vslotSpace === 'video') return 'video';
      if (a.pslot && b.pslot) return 'frame';
      if (!a.pslot && !b.pslot) return 'viewport';
      return '';
    })();
    const slotOf = fp => (slotTier === 'video' ? fp.vslot
      : slotTier === 'frame' ? fp.pslot
        : slotTier === 'viewport' ? fp.slot : null);
    const regionOf = fp => (slotTier === 'video' ? fp.vregion
      : slotTier === 'frame' ? fp.pregion : fp.region);
    const aSlot = slotOf(a) || [];
    const bSlot = slotOf(b) || [];
    const slotRegion = regionOf(a);
    const otherSlotRegion = regionOf(b);
    const sameSlot = aSlot.length === 2 && bSlot.length === 2 && aSlot[0] === bSlot[0] && aSlot[1] === bSlot[1];
    const nearbySameRegion = slotRegion === otherSlotRegion && aSlot.length === 2 && bSlot.length === 2
      && Math.abs(aSlot[0] - bSlot[0]) <= 1 && Math.abs(aSlot[1] - bSlot[1]) <= 1;
    compare(sameSlot || nearbySameRegion, 0.15, Boolean(slotTier) && aSlot.length === 2 && bSlot.length === 2);
    return weight ? score / weight : 0;
  }

  function usableMatch(match) {
    if (!match) return false;
    const current = match.candidate || null;
    const saved = match.rule?.fingerprint || null;
    if (!matchingHardConstraints(current, saved) || !locationIsCompatible(current, saved)) return false;
    // Only geometry may be forgiven by a scoped, unambiguous group identity.
    if (hasStructuralIdentity(current, saved)) return true;
    if (match.score < 0.78) return false;
    if (!current || !saved || !locationIsCompatible(current, saved)) return Boolean(current && saved ? false : true);
    if ((isLeftBottomFingerprint(current) || isLeftBottomFingerprint(saved))
      && !leftBottomIdentityCompatible(current, saved)) return false;
    const evidence = dynamicControlEvidence(current, saved);
    if (current.controlKind && saved.controlKind && current.controlKind !== saved.controlKind
      && saved.dynamic !== 'player-caption' && saved.dynamic !== 'player-promo') return false;
    if (isDynamicPlayerControl(current) && isDynamicRuleFingerprint(saved)
      && ((saved.dynamic === 'player-caption' && captionStructureCompatible(current, saved))
        || (saved.dynamic === 'player-promo' && false)
        || (saved.dynamic === 'player-right' && isDynamicRightControl(current)))) {
      if (!hasDynamicControlIdentity(current) || !hasDynamicControlIdentity(saved)) return false;
      if (saved.dynamic === 'player-promo') return false;
      if (saved.dynamic === 'player-caption') return captionStructureCompatible(current, saved);
      const sameContext = sameRailSide(current, saved)
        || (saved.dynamic === 'player-caption' && captionStructureCompatible(current, saved));
      return sameContext
        && (saved.dynamic === 'player-caption'
          ? captionStructureCompatible(current, saved)
          : (evidence.sameAnchor || evidence.sameKind || (evidence.sameIcon && (evidence.sameExactSlot || railIndexIsAdjacent(current, saved)))));
    }
    // Repeated SVG icons are common on Douyin. Outside a verified player
    // track, an icon alone is insufficient; require a local rail/slot or a
    // semantic/anchor/link match before restoring a saved rule.
    const sameLocalLayout = sameRailPosition(current, saved)
      || (current.zone && saved.zone && current.zone === saved.zone
        && current.slot?.length === 2 && saved.slot?.length === 2
        && (current.rail?.side === 'left-bottom' || saved.rail?.side === 'left-bottom'
          ? leftBottomIdentityCompatible(current, saved)
            : Math.abs(current.slot[0] - saved.slot[0]) <= 1
              && Math.abs(current.slot[1] - saved.slot[1]) <= 1));
    if (evidence.sameAnchor || ((evidence.sameKind || evidence.sameIcon) && sameLocalLayout)) return true;
    const links = new Set(current.links || []);
    if ([...(saved.links || [])].some(link => links.has(link))) return true;
    if (textHintsOverlap(current, saved)) return true;
    const sameShape = JSON.stringify(current.directChildren || []) === JSON.stringify(saved.directChildren || []);
    const sameSlot = current.slot?.length === 2 && saved.slot?.length === 2
      && (current.rail?.side === 'left-bottom' || saved.rail?.side === 'left-bottom'
        ? leftBottomIdentityCompatible(current, saved)
        : Math.abs(current.slot[0] - saved.slot[0]) <= 1 && Math.abs(current.slot[1] - saved.slot[1]) <= 1);
    const sameSize = Math.abs((current.width || 0) - (saved.width || 0)) <= 24 && Math.abs((current.height || 0) - (saved.height || 0)) <= 24;
    return sameShape && sameSlot && sameSize;
  }

  function anchorMatchForRule(candidate, rule) {
    if (state.scanning && candidate?.element instanceof Element && rule?.id) {
      const cached = state.anchorMatchCache.get(candidate.element);
      if (cached?.has(rule.id)) return cached.get(rule.id);
    }
    const fingerprint = rule?.fingerprint;
    if (!fingerprint || !locationIsCompatible(candidate.fingerprint, fingerprint)) {
      if (state.scanning && candidate?.element instanceof Element && rule?.id) {
        const cached = state.anchorMatchCache.get(candidate.element) || new Map();
        cached.set(rule.id, false);
        state.anchorMatchCache.set(candidate.element, cached);
      }
      return false;
    }
    let result = false;
    for (const stable of anchorsFor(fingerprint)) {
      const separator = stable.indexOf('=');
      if (separator < 1) continue;
      const name = stable.slice(0, separator);
      const value = stable.slice(separator + 1);
      if (!/^(data-[a-zA-Z0-9_:\-]+|aria-[a-zA-Z0-9_:\-]+|title)$/.test(name)) continue;
      // `stableValueCount` is cached for the current scan. Avoid allocating
      // and filtering the full document query for every candidate/rule pair;
      // repeated anchors cannot be used as a safe shortcut anyway.
      if (stableValueCount(name, value) > 1) continue;
      // A repeated anchor is not a stable identity. Let the normal dynamic
      // fingerprint matcher decide only when the anchor is unique; otherwise
      // this shortcut must not hide every repeated instance on the page.
      const anchors = [];
      if (candidate.element.getAttribute(name) === value) anchors.push(candidate.element);
      for (const child of candidate.element.querySelectorAll(`[${name}]`)) {
        if (child.getAttribute(name) === value) anchors.push(child);
      }
      if (anchors.some(anchor => normalizeAtomicSeed(anchor) === candidate.element)) {
        result = true;
        break;
      }
    }
    if (state.scanning && candidate?.element instanceof Element && rule?.id) {
      const cached = state.anchorMatchCache.get(candidate.element) || new Map();
      cached.set(rule.id, result);
      state.anchorMatchCache.set(candidate.element, cached);
    }
    return result;
  }

  function findRuleMatch(candidate, options = {}) {
    // 0.13.1: isExpectedDynamicRule() takes the *rule* (it reads rule.fingerprint
    // itself). Passing the fingerprint made the predicate always false, so a
    // player-local pass never kept a single rule and nothing was re-hidden after
    // a swipe - only a full pass could apply rules. Present since 0.11.x.
    const rules = (options.dynamicOnly
      ? state.rules.filter(rule => isExpectedDynamicRule(rule))
      : state.rules).filter(rule => !isPromoRule(rule));
    // Ownership guard (0.12.0): a player-scoped rule may only consume a control
    // of the active player. Page-level rules are deliberately exempt - the top
    // bar and the page-level left nav live outside the frame by design.
    const playerOwned = candidateBelongsToActivePlayer(candidate);
    const matches = rules
      .filter(rule => playerOwned || !isPlayerScopedFingerprint(rule.fingerprint))
      .filter(rule => locationIsCompatible(candidate.fingerprint, rule.fingerprint))
      .map(rule => {
        const anchored = anchorMatchForRule(candidate, rule);
        const sharedAnchor = anchorsFor(candidate.fingerprint).some(anchor => anchorsFor(rule.fingerprint).includes(anchor));
        return {
          candidate: candidate.fingerprint,
          rule,
          score: anchored ? 0.995 : sharedAnchor ? 0 : matchScore(candidate.fingerprint, rule.fingerprint),
          anchorVerified: anchored,
        };
      })
      .filter(match => usableMatch(match))
      .sort((a, b) => {
        const enabledDelta = Number(Boolean(b.rule.enabled)) - Number(Boolean(a.rule.enabled));
        return enabledDelta || b.score - a.score;
      });
    return matches[0];
  }

  function dynamicMatchesForCandidate(candidate) {
    if (!candidate || !isDynamicPlayerControl(candidate.fingerprint)) return [];
    return state.rules
      .filter(rule => rule.enabled && !isPromoRule(rule) && isDynamicRuleFingerprint(rule.fingerprint)
        && locationIsCompatible(candidate.fingerprint, rule.fingerprint))
      .map(rule => ({
        candidate: candidate.fingerprint,
        rule,
        score: matchScore(candidate.fingerprint, rule.fingerprint),
      }))
      .filter(match => usableMatch(match))
      .sort((a, b) => b.score - a.score);
  }

  function rejectAmbiguousStructuralMatches(candidates) {
    const byRule = new Map();
    for (const candidate of candidates) {
      const rule = candidate.match?.rule;
      if (!rule) continue;
      const list = byRule.get(rule.id) || [];
      list.push(candidate);
      byRule.set(rule.id, list);
    }
    for (const list of byRule.values()) {
      if (list.length < 2 || !list.some(candidate => hasStructuralIdentity(candidate.fingerprint, candidate.match.rule.fingerprint))) continue;
      // Two containers can genuinely share the same ordered icon set. A saved
      // group rule must never hide both merely because the signature repeats.
      for (const candidate of list) candidate.match = null;
    }
  }

  // Enrichment is idempotent: missing video/group evidence is not a change.
  // Automatic metadata updates must not rewrite the user's toggle timestamp.
  function enrichRuleFingerprint(saved, current, options = {}) {
    if (!saved || !current) return false;
    let changed = false;
    const group = current.group;
    const savedGroup = saved.group;
    if (options.group !== false && group?.scope && group.family && group.containerSignature
      && (!savedGroup?.scope || !savedGroup.family || !savedGroup.containerSignature)) {
      saved.group = { ...group };
      changed = true;
    }
    if (options.video !== false && current.vslotSpace === 'video' && Array.isArray(current.vslot)
      && current.vslot.length === 2 && current.vslot.every(Number.isFinite)
      && (saved.vslotSpace !== 'video' || !saved.vslot)) {
      saved.vslot = [...current.vslot];
      saved.vregion = current.vregion || '';
      saved.vslotSpace = 'video';
      changed = true;
    }
    const savedHashes = [...new Set([
      ...(Array.isArray(saved.iconHashes) ? saved.iconHashes : []),
      saved.icon,
      saved.group?.icon,
    ].filter(Boolean))].slice(0, 4);
    const newHashes = [...new Set([
      ...(Array.isArray(current.iconHashes) ? current.iconHashes : []),
      current.icon,
      current.group?.icon,
    ].filter(Boolean))].filter(value => !savedHashes.includes(value));
    // Icon history is a set for matching. Seeing a known variant again must
    // not reorder it and turn each alternating icon into a storage write.
    const hashes = [...newHashes, ...savedHashes].slice(0, 4);
    if (options.group !== false && hashes.length && JSON.stringify(hashes) !== JSON.stringify(saved.iconHashes || [])) {
      saved.iconHashes = hashes;
      changed = true;
    }
    return changed;
  }

  function applySavedRules(options = {}) {
    const dynamicOnly = options.dynamicOnly === true;
    const allCandidates = [...state.candidates.values()];
    // During a feed transition only the active-player candidates can have
    // changed. Re-running anchor queries and rule scoring for every retained
    // page-level candidate was a second, independent source of long input
    // stalls. Preserve the previous static matches and process only the new
    // player-local set on the lightweight path.
    const candidates = dynamicOnly
      ? (Array.isArray(options.candidates)
        ? options.candidates.filter(candidate => isSwipeDynamicFingerprint(candidate.fingerprint))
        : allCandidates.filter(candidate => isSwipeDynamicFingerprint(candidate.fingerprint)))
      : allCandidates;
    const preservedDynamicCandidates = dynamicOnly && Array.isArray(options.preservedCandidates)
      ? options.preservedCandidates.filter(candidate => candidate.element?.isConnected && candidate.hidden)
      : [];
    const matchedRuleIds = new Set();
    if (dynamicOnly) {
      const knownRuleIds = new Set(state.rules.map(rule => rule.id));
      for (const candidate of allCandidates) {
        if (isSwipeDynamicFingerprint(candidate.fingerprint)) continue;
        const rule = candidate.match?.rule;
        if (rule?.id && knownRuleIds.has(rule.id)) matchedRuleIds.add(rule.id);
      }
      for (const candidate of preservedDynamicCandidates) {
        const rule = candidate.match?.rule;
        if (rule?.enabled && rule.id && knownRuleIds.has(rule.id)) matchedRuleIds.add(rule.id);
      }
    }
    const legacyRules = state.rules.filter(rule => isLegacyRightRule(rule.fingerprint));
    const legacyRuleIds = new Set(legacyRules.map(rule => rule.id));
    const legacyCaptionRules = state.rules.filter(rule => isLegacyCaptionRule(rule.fingerprint));
    const legacyCaptionRuleIds = new Set(legacyCaptionRules.map(rule => rule.id));
    const legacyEvidence = new Map();
    const legacyCaptionEvidence = new Map();
    for (const candidate of candidates) {
      // Evaluate legacy geometry against every candidate before selecting the
      // winning rule. A winner-only list can hide an ambiguous legacy rule
      // when another rule happens to score slightly higher for one candidate.
      for (const rule of legacyRules) {
        const score = anchorMatchForRule(candidate, rule)
          ? 0.995
          : matchScore(candidate.fingerprint, rule.fingerprint);
        const evidence = { candidate: candidate.fingerprint, rule, score };
        const fingerprint = candidate.fingerprint;
        if (score >= 0.9
          && usableMatch(evidence)
          && fingerprint?.rail?.side === 'right'
          && fingerprint.rail.player === true
          && hasDynamicControlIdentity(fingerprint)) {
          const list = legacyEvidence.get(rule.id) || [];
          if (!list.some(item => item.candidate === candidate)) list.push({ candidate, match: evidence });
          legacyEvidence.set(rule.id, list);
        }
      }
      for (const rule of legacyCaptionRules) {
        const saved = rule.fingerprint || {};
        const current = candidate.fingerprint || {};
        const sameIcon = Boolean(saved.icon && current.icon && saved.icon === current.icon);
        const sameSlot = Array.isArray(saved.slot) && Array.isArray(current.slot)
          && Math.abs((saved.slot[0] || 0) - (current.slot[0] || 0)) <= 1
          && Math.abs((saved.slot[1] || 0) - (current.slot[1] || 0)) <= 1;
        const sameRail = sameRailPosition(current, saved);
        // Legacy caption rules have no player-relative shape metadata. Migrate
        // only on icon + local rail + slot geometry; never on old text hints.
        const score = sameIcon && sameSlot && sameRail ? 0.9 : 0;
        const evidence = { candidate: candidate.fingerprint, rule, score };
        if (score >= 0.84
          && isDynamicCaptionControl(candidate.fingerprint)
          && hasDynamicControlIdentity(candidate.fingerprint)) {
          const list = legacyCaptionEvidence.get(rule.id) || [];
          if (!list.some(item => item.candidate === candidate)) list.push({ candidate, match: evidence });
          legacyCaptionEvidence.set(rule.id, list);
        }
      }
      const match = findRuleMatch(candidate, { dynamicOnly });
      candidate.match = usableMatch(match) ? match : null;
      // Menu grouping is derived here, once per pass, so renderPanel never
      // re-derives a region from a half-updated fingerprint.
      commitDisplayRegion(candidate);
    }
    let migrated = false;
    const legacyReady = new Map();
    for (const rule of state.rules) {
      if (!rule.enabled || !legacyRuleIds.has(rule.id)) continue;
      const matches = legacyEvidence.get(rule.id) || [];
      // The old rule had only geometry. Upgrade it only when that geometry
      // identifies one currently visible player action unambiguously.
      if (matches.length !== 1) continue;
      const { candidate } = matches[0];
      rule.fingerprint = normalizeRuleFingerprint(candidate.fingerprint, candidate.label || rule.label, { verifiedPlayer: true });
      rule.label = candidate.label || rule.label;
      rule.updatedAt = new Date().toISOString();
      candidate.match = { candidate: candidate.fingerprint, rule, score: matches[0].match.score };
      legacyReady.set(rule.id, candidate);
      migrated = true;
    }
    for (const rule of state.rules) {
      if (!rule.enabled || !legacyCaptionRuleIds.has(rule.id)) continue;
      const matches = legacyCaptionEvidence.get(rule.id) || [];
      if (matches.length !== 1) continue;
      const { candidate } = matches[0];
      rule.fingerprint = normalizeRuleFingerprint(candidate.fingerprint, candidate.label || rule.label, { verifiedCaption: true });
      rule.label = candidate.label || rule.label;
      rule.updatedAt = new Date().toISOString();
      candidate.match = { candidate: candidate.fingerprint, rule, score: matches[0].match.score };
      legacyReady.set(rule.id, candidate);
      migrated = true;
    }
    // A page can keep a prefetched neighboring video in the DOM. A dynamic
    // rule is allowed to hide only one confidently identified current-player
    // control in a scan; if the slot is ambiguous, leave all matches visible
    // instead of hiding a neighboring control.
    const dynamicMatches = new Map();
    for (const candidate of candidates) {
      const rule = candidate.match?.rule;
      if (!rule || !['player-caption', 'player-promo', 'player-right'].includes(rule.fingerprint?.dynamic)) continue;
      const list = dynamicMatches.get(rule.id) || [];
      list.push(candidate);
      dynamicMatches.set(rule.id, list);
    }
    for (const [ruleId, matches] of dynamicMatches) {
      if (matches.length === 1) continue;
      for (const candidate of matches) {
        if (candidate.match?.rule?.id === ruleId) candidate.match = null;
      }
    }
    // Also reject a candidate that is almost equally compatible with two
    // different dynamic rules. Keeping only findRuleMatch()'s winner would
    // make the result depend on rule order after a React re-render.
    const conflictingCandidates = new Set();
    for (const candidate of candidates) {
      const matches = dynamicMatchesForCandidate(candidate);
      if (matches.length < 2) continue;
      const bestScore = matches[0].score;
      if (matches.filter(match => bestScore - match.score <= 0.08).length > 1) conflictingCandidates.add(candidate);
    }
    for (const candidate of conflictingCandidates) candidate.match = null;

    // Apply the same fail-closed rule to the icon-only lower-left rail. A
    // prefetched neighboring player can expose a second #1 with the same
    // anonymous structure; never let one saved #1 rule hide both instances.
    const leftBottomMatches = new Map();
    for (const candidate of candidates) {
      const rule = candidate.match?.rule;
      if (!rule || !isLeftBottomFingerprint(candidate.fingerprint)
        || !isLeftBottomFingerprint(rule.fingerprint)
        || candidate.fingerprint.rail?.player !== true
        || rule.fingerprint.rail?.player !== true) continue;
      const list = leftBottomMatches.get(rule.id) || [];
      list.push(candidate);
      leftBottomMatches.set(rule.id, list);
    }
    for (const [ruleId, matches] of leftBottomMatches) {
      if (matches.length <= 1) continue;
      for (const candidate of matches) {
        if (candidate.match?.rule?.id === ruleId) candidate.match = null;
      }
    }
    rejectAmbiguousStructuralMatches(candidates);
    const toHide = [];
    for (const candidate of candidates) {
      const match = candidate.match;
      if (!match) continue;
      const rule = match.rule;
      if ((legacyRuleIds.has(rule.id) || legacyCaptionRuleIds.has(rule.id))
        && legacyReady.get(rule.id) !== candidate) {
        candidate.match = null;
        continue;
      }
      matchedRuleIds.add(rule.id);
      if (rule.enabled) toHide.push(candidate);
    }
    // Apply all display changes after matching is complete. This lets the
    // browser perform one layout update instead of forcing a reflow between
    // neighboring player controls.
    if (masterHideEnabled && !previewShowAll) for (const candidate of toHide) hideCandidate(candidate);
    // Candidate discovery samples only the controls that are relevant to the
    // enabled rules. Existing hidden controls that were not sampled this pass
    // remain hidden rather than flashing back while a player is being reused.
    for (const candidate of preservedDynamicCandidates) {
      if (candidate.hidden) continue;
      const rule = candidate.match?.rule;
      if (masterHideEnabled && !previewShowAll && rule?.enabled) hideCandidate(candidate);
    }
    // 0.14.0: upgrade rules that were saved before the container anchor existed.
    // Only a rule matched by exactly one candidate is rewritten, so an ambiguous
    // match can never overwrite a working identity with a neighbour's.
    {
      const enrich = new Map();
      for (const candidate of candidates) {
        const rule = candidate.match?.rule;
        if (!rule || !rule.enabled || !rule.fingerprint || !candidate.fingerprint) continue;
        const list = enrich.get(rule.id) || [];
        list.push(candidate);
        enrich.set(rule.id, list);
      }
      for (const [ruleId, list] of enrich) {
        if (list.length !== 1) continue;
        const rule = state.rules.find(item => item.id === ruleId);
        const fingerprint = list[0].fingerprint;
        if (!rule || !fingerprint) continue;
        if (enrichRuleFingerprint(rule.fingerprint, fingerprint, {
          group: true,
          video: true,
        })) migrated = true;
      }
    }
    if (migrated) saveRules();
    const stats = {
      candidates: candidates.length,
      matched: matchedRuleIds.size,
      matchedIds: Array.from(matchedRuleIds),
      authoritative: options.authoritative === true,
      coldEntry: options.coldEntry === true,
    };
    state.lastMatchStats = stats;
    // Publish the orphan counters only for a verdict that can be trusted.
    // A pass that ran before the player mounted saw the page shell only, and a
    // player-local pass samples a deliberate subset; their "nothing matched"
    // result is timing noise that used to be painted as the "旧规则当前未匹配"
    // warning the instant the panel was opened. A mounted player whose
    // controls are still hydrating is equally ambiguous, so during the cold-
    // entry window an all-orphan verdict needs proof: it must have matched at
    // least one rule.
    if (stats.authoritative && (!stats.coldEntry || stats.matched > 0)) {
      state.unmatchedRules = state.rules.filter(rule => rule.enabled && !isPromoRule(rule) && !matchedRuleIds.has(rule.id));
      state.staleUnmatchedRules = state.unmatchedRules.filter(rule => !isExpectedDynamicRule(rule));
      state.pendingDynamicRules = state.unmatchedRules.filter(rule => isExpectedDynamicRule(rule));
    }
  }

  function hideCandidate(candidate) {
    if (!candidate || !candidate.element || !candidate.element.isConnected) return;
    candidate.element.setAttribute(HIDDEN_ATTR, candidate.id);
    candidate.hidden = true;
  }

  function showCandidate(candidate) {
    if (!candidate || !candidate.element) return;
    candidate.element.removeAttribute(HIDDEN_ATTR);
    // Only restore inline style on legacy nodes that carry our original-style backup attribute.
    if (candidate.element.hasAttribute(ORIGINAL_STYLE_ATTR)) {
      const originalStyle = candidate.element.getAttribute(ORIGINAL_STYLE_ATTR) || '';
      candidate.element.removeAttribute(ORIGINAL_STYLE_ATTR);
      if (originalStyle) candidate.element.setAttribute('style', originalStyle);
    }
    candidate.hidden = false;
  }

  function recoverManagedNodes() {
    for (const element of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) {
      if (element.hasAttribute(ORIGINAL_STYLE_ATTR)) {
        const original = element.getAttribute(ORIGINAL_STYLE_ATTR) || '';
        element.removeAttribute(ORIGINAL_STYLE_ATTR);
        if (original) element.setAttribute('style', original);
      }
      element.removeAttribute(HIDDEN_ATTR);
    }
    for (const c of state.candidates.values()) {
      if (c.element && !c.element.hasAttribute(HIDDEN_ATTR)) c.hidden = false;
    }
  }

  // Single rule mutation pipeline: persist (non-preview) -> recover -> optional candidate refresh -> match -> CSS/promo -> render.
  function commitRuleChanges(options = {}) {
    const recover = options.recover === true;
    const compact = options.compact === true;
    const refreshCandidates = options.refreshCandidates === true;
    const apply = options.apply !== false;
    if (!previewShowAll) {
      saveRules(); // persists once and syncs pure CSS + promo category engines
    } else {
      try { syncPureCssEngine(); } catch (_) {}
      try { syncPromoCategoryEngine(); } catch (_) {}
    }
    if (recover) { try { recoverManagedNodes(); } catch (_) {} }
    if (compact) { try { compactCurrentRules(); } catch (_) {} }
    if (refreshCandidates) { try { for (const c of collectCandidates({ dynamicOnly: false })) state.candidates.set(c.id, c); } catch (_) {} }
    if (apply) { try { applySavedRules({ authoritative: false }); } catch (_) {} }
    try { enforceRightRules(); } catch (_) {}
    try { refreshDynamicTracking(); } catch (_) {}
    state.renderSignature = '';
    if (options.render !== false) renderPanel();
  }
  function toggleCandidate(candidate, enabled) {
    if (candidate && candidate.fingerprint && (candidate.fingerprint.controlKind === 'player-promo' || candidate.fingerprint.dynamic === 'player-promo' || candidate.fingerprint.promo)) { setPromoRuleEnabled(enabled); return; }
    const changedAt = new Date().toISOString();
    if (enabled) {
      const match = findRuleMatch(candidate);
      if (usableMatch(match) && !(match.rule && isLegacyRightRule(match.rule.fingerprint))) {
        const rule = match.rule;
        rule.enabled = true;
        rule.fingerprint = normalizeRuleFingerprint(candidate.fingerprint, candidate.label || rule.label);
        rule.label = candidate.label || rule.label;
        rule.updatedAt = changedAt;
        candidate.match = { rule, candidate: rule.fingerprint, score: match.score || 1 };
      } else {
        const fingerprint = normalizeRuleFingerprint(candidate.fingerprint, candidate.label);
        const rule = {
          id: `rule-${Date.now()}-${hash(candidate.id)}`,
          label: candidate.label,
          enabled: true,
          persistent: true,
          manual: true,
          fingerprint,
          createdAt: changedAt,
          updatedAt: changedAt,
        };
        state.rules.push(rule);
        candidate.match = { rule, candidate: fingerprint, score: 1 };
      }
      hideCandidate(candidate);
    } else {
      showCandidate(candidate);
      const existingMatch = candidate.match && candidate.match.rule && state.rules.some(rule => rule.id === candidate.match.rule.id) ? candidate.match : null;
      const match = existingMatch || findRuleMatch(candidate);
      if (usableMatch(match) && !(match.rule && isLegacyRightRule(match.rule.fingerprint))) {
        match.rule.enabled = false;
        match.rule.updatedAt = changedAt;
      }
    }
    commitRuleChanges({ compact: true, apply: true });
  }

  // ---- 视频挂载广告：类别级持续约束引擎（不依赖全量扫描，不受单卡创意差异影响） ----
  const CAT_PROMO_ATTR = 'data-dac-promo-cat';
  let promoCatRunning = false;
  let promoCatTimer = 0;
  let schedulePromoCategorySweepFn = null;
  let promoSweepTimer = 0;
  let sharedObserverObserving = false;

  function isPromoContextAllowed() {
    return !__isLiveRoutePath();
  }

  function hasEnabledPromoRule() {
    return Boolean(isPromoContextAllowed() && masterHideEnabled && !previewShowAll && state.rules.some(rule => rule && rule.enabled && isPromoRule(rule)));
  }

  function setPromoRuleEnabled(enabled) {
    state.rules = compactPromoRulesList(state.rules);
    const nowIso = new Date().toISOString();
    let promo = state.rules.find(isPromoRule);
    if (enabled) {
      if (!promo) {
        promo = {
          id: 'rule-promo-category', label: '视频挂载广告', enabled: true, persistent: true, manual: true,
          createdAt: nowIso, updatedAt: nowIso,
          fingerprint: {
            controlKind: 'player-promo', dynamic: 'player-promo', dynamicVerified: true, zone: 'caption', region: 'caption',
            rail: { side: 'promo', direction: 'row', index: 0, count: 1, player: true },
            promo: { slot: [2, 15], active: true }
          }
        };
        state.rules.push(promo);
      } else {
        promo.enabled = true;
        promo.updatedAt = nowIso;
      }
    } else {
      for (const r of state.rules) { if (isPromoRule(r)) { r.enabled = false; r.updatedAt = nowIso; } }
    }
    commitRuleChanges({ recover: !previewShowAll, apply: !previewShowAll });
  }

  function ensurePromoCategoryStyle() {
    let st = document.querySelector('style[data-dac-ui="cat-promo-style"]');
    if (!st) {
      st = document.createElement('style');
      st.setAttribute('data-dac-ui', 'cat-promo-style');
      st.textContent = '[' + CAT_PROMO_ATTR + '] { display: none !important; }';
      (document.head || document.documentElement).appendChild(st);
    }
  }

  function catPromoText(el) { return String(el && el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90); }

  function catPromoHasBadContent(el) {
    if (!(el instanceof Element)) return true;
    try {
      if (el.matches('video, [data-e2e="video-desc"], [data-e2e="video-info"], .account')) return true;
      if (el.querySelector('video, [data-e2e="video-desc"], .account')) return true;
    } catch (_) {}
    if (hasCaptionTagLink(el)) return true;
    const txt = catPromoText(el);
    if (!txt || txt.length > 75 || txt.startsWith('@') || txt.startsWith('#')) return true;
    return false;
  }

  function catPromoGeometryOk(el, player) {
    const r = el.getBoundingClientRect();
    if (r.width < 100 || r.height < 28) return false;
    if (r.width > Math.min(620, player.width * 0.48) || r.height > Math.min(160, player.height * 0.26)) return false;
    if (r.left < player.left - 24 || r.left > player.left + player.width * 0.55 || r.right > player.right + 60) return false;
    if (r.top < player.top + player.height * 0.42 || r.top > player.top + player.height * 0.88 || r.bottom > player.bottom + 24) return false;
    if (isPlayerChromeElement(el)) return false;
    return true;
  }

  function catPromoLooksLikeCard(el, player, videoRecord) {
    if (!(el instanceof Element) || el.closest('[' + UI_ATTR + ']')) return false;
    if (!catPromoGeometryOk(el, player) || catPromoHasBadContent(el)) return false;
    if (!isVisibleWithMinimum(el, 20)) return false;
    let hasBg = false;
    try { hasBg = getComputedStyle(el).backgroundImage !== 'none'; } catch (_) {}
    const hasGraphic = Boolean(el.querySelector('img, svg, canvas')) || hasIconGraphic(el) || hasBg;
    if (!hasGraphic) return false;
    const tag = el.tagName.toLowerCase();
    let ptr = false;
    try { ptr = getComputedStyle(el).cursor === 'pointer'; } catch (_) {}
    const clickable = tag === 'a' || tag === 'button' || el.matches('[role="button"],[role="link"]')
      || Boolean(el.querySelector('a[href], button, [role="button"]')) || ptr || (videoRecord && hasDelegatedPlayerAction(el, videoRecord));
    if (!clickable) return false;
    // Do not hide bare avatar/profile rows that only have a portrait + nickname
    if (el.querySelector('a[href*="/user/"]') && el.children.length <= 2 && !el.querySelector('button')) return false;
    return true;
  }

  function normalizeCatPromoShell(el, player, videoRecord) {
    let best = el;
    let node = el.parentElement;
    for (let d = 0; node && d < 2; d++, node = node.parentElement) {
      if (!catPromoLooksLikeCard(node, player, videoRecord)) break;
      if (node.children.length > 6) break;
      const br = node.getBoundingClientRect(), r = best.getBoundingClientRect();
      if (br.width * br.height > r.width * r.height * 1.85) break;
      best = node;
    }
    return best;
  }

  function reconcilePromoCategory() {
    if (promoCatRunning) return;
    const active = hasEnabledPromoRule();
    if (!active && !state.promoCategoryHits) return; // zero work when nothing marked & rule off
    promoCatRunning = true;
    try {
      const markedBefore = new Set(document.querySelectorAll('[' + CAT_PROMO_ATTR + ']'));
      if (!active) {
        for (const el of markedBefore) el.removeAttribute(CAT_PROMO_ATTR);
        state.promoCategoryHits = 0;
        if (state.panelOpen) schedulePanelRefresh(80);
        return;
      }
      ensurePromoCategoryStyle();
      const allVids = visibleVideoRects();
      const activeVids = allVids.filter(v => v.active);
      const targetVideos = activeVids.length ? [activeVids[0]] : (allVids.length === 1 ? allVids : []);
      const desired = new Set();
      for (const v of targetVideos) {
        const player = playerBoundsForVideo(v);
        const rawRoots = [];
        for (const r of playerSearchRoots(v)) {
          if (!(r instanceof Element) || r.tagName === 'VIDEO' || rawRoots.includes(r)) continue;
          const rr = r.getBoundingClientRect();
          if (rr.width > player.width * 1.6 || rr.height > player.height * 1.8) continue;
          rawRoots.push(r);
        }
        for (const w of document.querySelectorAll('.xgplayer-video-info-wrap, #video-info-wrap')) {
          const wr = w.getBoundingClientRect();
          if (wr.bottom > player.top + player.height * 0.3 && wr.top < player.bottom && !rawRoots.includes(w)) rawRoots.push(w);
        }
        // Keep only outermost roots so nested ancestors never re-query the same subtree
        const scopeRoots = rawRoots.filter(r => !rawRoots.some(other => other !== r && other.contains(r)));
        const primaryPool = new Set();
        const divPool = new Set();
        for (const root of scopeRoots) {
          if (!root || !root.isConnected) continue;
          for (const el of root.querySelectorAll('a[href], button, [role="button"], [role="link"]')) primaryPool.add(el);
          if (catPromoGeometryOk(root, player)) primaryPool.add(root);
          for (const el of root.querySelectorAll('div')) divPool.add(el);
        }
        const consumePool = (pool, maxCount) => {
          let checked = 0;
          for (const el of pool) {
            if (++checked > maxCount) break;
            if (markedBefore.has(el)) continue;
            if (!catPromoLooksLikeCard(el, player, v)) continue;
            desired.add(normalizeCatPromoShell(el, player, v));
          }
        };
        consumePool(primaryPool, 1600);
        consumePool(divPool, 3600);
      }
      // Merge nested chosen shells: keep outer shell when close in area
      const chosen = [];
      const sorted = [...desired].sort((a, b) => {
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return ra.width * ra.height - rb.width * rb.height;
      });
      for (const el of sorted) {
        if (chosen.some(other => other.contains(el))) continue;
        for (let i = chosen.length - 1; i >= 0; i--) {
          if (el.contains(chosen[i])) chosen.splice(i, 1);
        }
        chosen.push(el);
      }
      const finalSet = new Set(chosen);
      let added = 0, removed = 0;
      for (const el of finalSet) {
        if (!markedBefore.has(el)) { el.setAttribute(CAT_PROMO_ATTR, '1'); added++; }
      }
      for (const el of markedBefore) {
        if (finalSet.has(el)) continue;
        // Keep hidden cards stable (0x0 rect self-unhide flicker guard), but release a node if React reused it
        // for non-card content (lost its icon graphic or gained description/hashtag structure).
        const keep = el.isConnected && !catPromoHasBadContent(el) && Boolean(el.querySelector('img, svg, canvas'));
        if (!keep) { el.removeAttribute(CAT_PROMO_ATTR); removed++; }
      }
      const count = Math.max(0, markedBefore.size - removed + added);
      if (state.promoCategoryHits !== count) {
        state.promoCategoryHits = count;
        if (state.panelOpen) { state.renderSignature = ''; schedulePanelRefresh(120); }
      }
    } catch (_) {} finally {
      promoCatRunning = false;
    }
  }

  function syncPromoCategoryEngine() {
    if (hasEnabledPromoRule()) ensurePromoCategoryStyle();
    reconcilePromoCategory();
  }

  // Check whether any enabled non-CSS rule currently has no connected hidden instance
  // (e.g. React replaced the node or reset inline display). Used to schedule a bounded full pass.
  // Lightweight reconciliation for non-CSS rules without forcing periodic full scans:
  // re-hide connected matched nodes via pure attribute, and run a bounded full scan only
  // when previously hidden nodes were detached from the DOM (React remount/replacement).
  function reconcileNonCssHiddenState() {
    if (!masterHideEnabled || previewShowAll || state.scanning) return;
    const now = Date.now();
    if (state.nonCssUrl !== location.href) { state.nonCssUrl = location.href; state.nonCssFullCount = 0; state.nonCssFullAt = 0; }
    const toRehide = [];
    let detachedHidden = false;
    for (const r of state.rules) {
      if (!r || !r.enabled || isPromoRule(r) || rightRuleKindOf(r)) continue;
      let connectedMatch = 0, hiddenConnected = 0, disconnectedMatch = 0;
      for (const c of state.candidates.values()) {
        if (!c || !c.match || !c.match.rule || c.match.rule.id !== r.id) continue;
        if (!c.element || !c.element.isConnected) { disconnectedMatch++; continue; }
        connectedMatch++;
        if (c.element.hasAttribute(HIDDEN_ATTR)) hiddenConnected++;
        else toRehide.push(c);
      }
      if (disconnectedMatch > 0 && hiddenConnected === 0 && connectedMatch === 0) detachedHidden = true;
    }
    for (const c of toRehide) { try { hideCandidate(c); } catch (_) {} }
    if (detachedHidden && now - (state.nonCssFullAt || 0) > 4000 && (state.nonCssFullCount || 0) < 6) {
      state.nonCssFullAt = now;
      state.nonCssFullCount = (state.nonCssFullCount || 0) + 1;
      scheduleScan(80, 'full');
    }
  }

  function startPromoCategoryEngine() {
    ensurePromoCategoryStyle();
    syncPromoCategoryEngine();
    ensureSharedDomObserver();
    if (promoCatTimer) return;
    schedulePromoCategorySweepFn = (delay = 200) => {
      if (promoSweepTimer || !hasEnabledPromoRule()) return;
      promoSweepTimer = setTimeout(() => {
        promoSweepTimer = 0;
        reconcilePromoCategory();
      }, Math.max(0, delay));
    };
    promoCatTimer = setInterval(() => {
      try { if (hasEnabledPromoRule() || hasPlayerRescanNeed()) refreshActivePlayerAnchor(); } catch (_) {}
      try { reconcilePromoCategory(); } catch (_) {}
      try { reconcileNonCssHiddenState(); } catch (_) {}
    }, 1200);
    state.watcherIntervals.push(promoCatTimer);
  }
  // ---- 右侧规则声明式执行器（与原生匹配并存，幂等对账，只管理自身标记的节点） ----
  const RIGHT_RULE_SET = new Set(Object.keys(RIGHT_KIND_DEFS));

  function rightRuleKindOf(rule) {
    if (!rule || !rule.fingerprint) return '';
    if (isPromoRule(rule)) return '';
    const fp = rule.fingerprint;
    if (isDynamicPromoControl(fp) || isDynamicCaptionControl(fp) || fp.dynamic === 'player-caption' || fp.rail?.side === 'left-bottom' || fp.rail?.side === 'caption' || fp.rail?.side === 'promo') return '';
    const inRightZone = fp.dynamic === 'player-right' || fp.rail?.side === 'right' || fp.zone === 'right' || fp.region === 'right';
    if (!inRightZone) return '';
    const k = fp.controlKind || inferControlKind(fingerprintText(fp, rule.label));
    if (RIGHT_RULE_SET.has(k)) return k;
    const lk = inferControlKind(rule.label || '');
    return RIGHT_RULE_SET.has(lk) ? lk : '';
  }

  function itemSemanticKind(item) {
    if (!(item instanceof Element)) return '';
    const hasCss = kind => { const sel = CSS_KIND_SELECTORS[kind]; return Boolean(sel && (item.matches(sel) || item.querySelector(sel))); };
    if (hasCss('like')) return 'like';
    if (hasCss('favorite')) return 'favorite';
    if (hasCss('share')) return 'share';
    if (hasCss('more')) return 'more';
    if (hasCss('comment')) return 'comment';
    const t = (item.textContent || '').trim();
    if (t.includes('听抖音') || t.includes('听视频')) return 'listen-douyin';
    if (t === '更多' || t.startsWith('更多')) return 'more';
    if (item.querySelector('[data-e2e="' + RIGHT_KIND_DEFS.follow.e2e + '"]') || t === '关注') return 'follow';
    const ck = controlKindFor(item, { side: 'right', direction: 'column', player: true });
    return RIGHT_RULE_SET.has(ck) ? ck : '';
  }

  function findVisibleActionRails() {
    const rails = new Set();
    const vh = window.innerHeight || 1;
    const vw = window.innerWidth || 1;
    const anchors = Array.from(document.querySelectorAll('[data-e2e="video-player-digg"],[data-e2e="video-player-collect"],[data-e2e="video-play-more"]'));
    for (const a of anchors) {
      if (a.closest('[' + UI_ATTR + ']')) continue;
      const r = a.getBoundingClientRect();
      if (r.width < 10 || r.height < 10 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
      let p = a.parentElement;
      for (let d = 0; p && d < 6 && p !== document.body; d += 1, p = p.parentElement) {
        if (p.children.length >= 4 && p.children.length <= 12) { rails.add(p); break; }
      }
    }
    return Array.from(rails);
  }

  // ---- 纯 CSS 常驻规则 + 绘制前微任务 Observer（0 闪烁声明式隐藏引擎） ----
  const CSS_KIND_SELECTORS = Object.fromEntries(Object.entries(RIGHT_KIND_DEFS).filter(([, def]) => def.selector).map(([kind, def]) => [kind, def.selector]));
  const ANON_HIDE_ATTR = 'data-dac-anon-hide';
  let cssEngineRunning = false;
  let anonSweepTimer = 0;

  function ensurePureCssHideStyle() {
    let style = document.querySelector('style[data-dac-ui="pure-css-hide"]');
    if (!style) {
      style = document.createElement('style');
      style.setAttribute('data-dac-ui', 'pure-css-hide');
      (document.head || document.documentElement).appendChild(style);
    }
    return style;
  }

  function activeEnabledKindSet() {
    const kinds = new Set();
    if (masterHideEnabled && !previewShowAll) {
      for (const rule of state.rules) {
        if (rule && rule.enabled) {
          const k = rightRuleKindOf(rule);
          if (k) kinds.add(k);
        }
      }
    }
    return kinds;
  }

  function markAnonItemsInRail(rail, kinds, desiredSet) {
    if (!(rail instanceof Element) || !rail.isConnected) return;
    for (const item of rail.children) {
      if (!(item instanceof Element)) continue;
      const k = itemSemanticKind(item);
      if (k && kinds.has(k)) {
        if (!item.hasAttribute(ANON_HIDE_ATTR)) item.setAttribute(ANON_HIDE_ATTR, '1');
        desiredSet.add(item);
      }
    }
  }

  function findRailContainersFromNode(node) {
    const rails = new Set();
    if (!(node instanceof Element)) return rails;
    if (node.hasAttribute && node.hasAttribute(UI_ATTR)) return rails;
    // 若新增子树自身就是右侧栏容器
    const insideAnchors = node.querySelectorAll ? node.querySelectorAll('[data-e2e="video-player-digg"],[data-e2e="video-play-more"]') : [];
    for (const a of insideAnchors) {
      let p = a.parentElement;
      for (let d = 0; p && d < 6 && p !== document.body; d += 1, p = p.parentElement) {
        if (p.children.length >= 4 && p.children.length <= 12) { rails.add(p); break; }
      }
    }
    // 若新增子节点落在现有右侧栏内，向上找所属栏
    let p = node.parentElement;
    for (let d = 0; p && d < 10 && p !== document.body; d += 1, p = p.parentElement) {
      if (p.children.length >= 4 && p.children.length <= 12 && p.querySelector('[data-e2e="video-player-digg"],[data-e2e="video-play-more"]')) {
        rails.add(p);
        break;
      }
    }
    return rails;
  }

  function reconcileAnonMarks(kinds) {
    if (cssEngineRunning) return;
    cssEngineRunning = true;
    try {
      const desired = new Set();
      const rails = findVisibleActionRails();
      for (const rail of rails) markAnonItemsInRail(rail, kinds, desired);
      // 释放不再属于当前期望集合的匿名隐藏标记
      const existing = document.querySelectorAll('[' + ANON_HIDE_ATTR + ']');
      for (const el of existing) {
        if (!desired.has(el)) {
          if (!el.isConnected || !kinds.has(itemSemanticKind(el))) el.removeAttribute(ANON_HIDE_ATTR);
          else if (rails.length === 0) el.removeAttribute(ANON_HIDE_ATTR);
        }
      }
    } finally {
      cssEngineRunning = false;
    }
  }

  function syncPureCssEngine() {
    const kinds = activeEnabledKindSet();
    const lines = [];
    for (const [kind, selector] of Object.entries(CSS_KIND_SELECTORS)) {
      if (kinds.has(kind)) lines.push(selector + ' { display: none !important; }');
    }
    // 匿名项使用独立属性标记，由 CSS 规则统一控制显隐；规则关闭时整条规则移除即瞬间恢复显示
    const hasAnon = (kinds.has('listen-douyin') || kinds.has('follow')) && masterHideEnabled;
    if (hasAnon) lines.push('[' + ANON_HIDE_ATTR + '] { display: none !important; }');
    const style = ensurePureCssHideStyle();
    const text = lines.join('\n');
    if (style.textContent !== text) style.textContent = text;
    reconcileAnonMarks(kinds);
  }

  function reconcileSingleRailAnon(rail, anonKinds) {
    if (!(rail instanceof Element) || !rail.isConnected) return;
    for (const item of rail.children) {
      if (!(item instanceof Element)) continue;
      const match = anonKinds.has(itemSemanticKind(item));
      const marked = item.hasAttribute(ANON_HIDE_ATTR);
      if (match && !marked) item.setAttribute(ANON_HIDE_ATTR, '1');
      else if (!match && marked) item.removeAttribute(ANON_HIDE_ATTR);
    }
  }

  function startCssHideEngine() {
    startPromoCategoryEngine();
    syncPureCssEngine();
    ensureSharedDomObserver();
    if (!anonSweepTimer) {
      anonSweepTimer = setInterval(() => { try { syncPureCssEngine(); } catch (_) {} }, 1000);
    }
  }

  function enforceRightRules() {
    syncPureCssEngine();
  }

  // ---- 可撤销的临时全部显示 ----
  const RESTORE_SNAPSHOT_SESSION_KEY = 'douyin-auto-cleaner:restore-snapshot:v1';
  let restoreSnapshot = loadRestoreSnapshot();
  let previewShowAll = false; // 非破坏性预览开关：预览期间不改写规则库中的启用勾选

  function loadRestoreSnapshot() {
    try {
      const raw = sessionStorage.getItem(RESTORE_SNAPSHOT_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.rules) ? parsed : null;
    } catch (_) { return null; }
  }

  function saveRestoreSnapshot(snap) {
    restoreSnapshot = snap;
    try {
      if (snap) sessionStorage.setItem(RESTORE_SNAPSHOT_SESSION_KEY, JSON.stringify(snap));
      else sessionStorage.removeItem(RESTORE_SNAPSHOT_SESSION_KEY);
    } catch (_) {}
  }

  function syncRestoreButtonUI() {
    const btn = state.shadow && state.shadow.querySelector('.restore');
    if (!btn) return;
    const has = previewShowAll || Boolean(restoreSnapshot);
    const label = has ? '恢复隐藏（含新选）' : '临时显示全部';
    if (btn.textContent !== label) btn.textContent = label;
    btn.title = has
      ? '结束临时显示：恢复原先勾选的隐藏项，并保留你在预览期间新勾选的隐藏项一起生效'
      : '临时把全部模块显示出来（之后点「恢复隐藏（含新选）」恢复原先隐藏并合并新增勾选）';
  }

  function invalidateRestoreSnapshot() {
    if (!restoreSnapshot) return;
    saveRestoreSnapshot(null);
    syncRestoreButtonUI();
  }

  function toggleReversibleRestoreAll() {
    if (!previewShowAll) {
      // 进入临时显示：仅做内存快照，不修改 localStorage 的 rule.enabled（预览期间完全不破坏原记忆）
      const snap = { at: Date.now(), rules: JSON.parse(JSON.stringify(state.rules)) };
      saveRestoreSnapshot(snap);
      previewShowAll = true;
      try { recoverManagedNodes(); } catch (_) {}
      try { syncPureCssEngine(); } catch (_) {}
      try { syncPromoCategoryEngine(); } catch (_) {}
      state.renderSignature = '';
      renderPanel();
      syncRestoreButtonUI();
      showToast('已临时全部显示，可继续勾选新模块；点「恢复隐藏（含新选）」一并生效');
      return;
    }
    // 退出临时显示：合并并集 = 原先记忆的启用项 OR 预览期间新增的启用项（只增不减，防止误丢记忆）
    if (restoreSnapshot && Array.isArray(restoreSnapshot.rules)) {
      const snapshotMap = new Map(restoreSnapshot.rules.map(r => [r.id, r]));
      const currentIds = new Set(state.rules.map(r => r.id));
      for (const rule of state.rules) {
        const snapRule = snapshotMap.get(rule.id);
        if (snapRule) {
          rule.enabled = Boolean(snapRule.enabled) || Boolean(rule.enabled);
          rule.updatedAt = new Date().toISOString();
        }
      }
      // 兜底：预览中若某原启用规则被合并去重而没了 id，按原快照深拷贝补回为启用
      for (const snapRule of restoreSnapshot.rules) {
        if (snapRule && snapRule.enabled && !currentIds.has(snapRule.id)) {
          const restored = JSON.parse(JSON.stringify(snapRule));
          restored.enabled = true;
          state.rules.push(restored);
        }
      }
    }
    previewShowAll = false;
    saveRestoreSnapshot(null);
    try { recoverManagedNodes(); } catch (_) {}
    saveRules(); // 一次性写入合并后的规则，并同步纯 CSS 引擎
    try { applySavedRules({ authoritative: false }); } catch (_) {}
    try { enforceRightRules(); } catch (_) {}
    state.renderSignature = '';
    renderPanel();
    scheduleScan(0, 'full');
    syncRestoreButtonUI();
    showToast('已恢复原先隐藏，并合并应用了新增勾选项');
  }

  function arrangeCleanerActionsBar() {
    if (!state.shadow) return;
    const actionsBar = state.shadow.querySelector('.actions');
    if (!actionsBar) return;
    // DOM order + CSS grid classes only (no inline gridColumn duplication).
    const row1 = [state.shadow.querySelector('.scan'), state.shadow.querySelector('.compact'), state.shadow.querySelector('.pick')].filter(Boolean);
    const row2 = [state.shadow.querySelector('.restore'), state.shadow.querySelector('.diagnostic')].filter(Boolean);
    for (const b of row1.concat(row2)) actionsBar.appendChild(b);
    syncRestoreButtonUI();
  }

  function startRightRuleEnforcer() {
    startCssHideEngine();
  }

  function scan(mode = 'full') {
    if (state.scanning || !document.body) return;
    // The open panel is a view of the candidate state, not a reason to turn a
    // player transition into a global scan. Full scans are explicit/manual.
    const dynamicOnly = mode === 'dynamic';
    // The cold-entry ladder issues full passes; keep them apart so a mutation
    // storm during hydration cannot turn the retry window into a scan loop.
    if (!dynamicOnly && state.initialApplyPending && state.lastScanAt
      && Date.now() - state.lastScanAt < INITIAL_APPLY_MIN_GAP_MS) {
      scheduleScan(INITIAL_APPLY_MIN_GAP_MS - (Date.now() - state.lastScanAt), 'full');
      return;
    }
    if (!dynamicOnly && initialApplyIsPending()) {
      state.initialApplyAttempts += 1;
      if (state.initialApplyAttempts >= INITIAL_APPLY_MAX_ATTEMPTS) finishInitialApply();
    }
    const dynamicCatalog = dynamicOnly && state.dynamicCatalogRequested;
    const previousCandidates = state.candidates;
    state.scanning = true;
    state.suppressResizeUntil = Date.now() + (dynamicOnly ? 180 : 350);
    try {
      state.stableCounts = new Map();
      state.stableAttrCounts = new Map();
      state.iconGraphicCache = new WeakMap();
      state.iconHashCache = new WeakMap();
      state.railRootCache = new WeakMap();
      state.captionRootCache = new WeakMap();
      state.interactiveCache = new WeakMap();
      state.captionShapeCache = new WeakMap();
      state.anchorMatchCache = new WeakMap();
      state.playerContextCache = new WeakMap();
      state.railCache = new WeakMap();
      state.playerRects = null;
      state.playerRectsAt = 0;
      state.scanDynamicOnly = dynamicOnly;
      if (!dynamicOnly) {
        // Restoring nodes hidden by a previous pass can change the layout, so it
        // has to happen before the player frame is measured for this pass. The
        // rect cache is already empty here, so the probe sees post-recovery
        // geometry.
        recoverManagedNodes();
      }
      // Resolve the player frame exactly once per pass: every fingerprint built
      // below is measured against it, and the same record feeds the rule
      // application. See PLAYER GEOMETRY LAYER (0.12.0).
      const activeRecord = visibleVideoRects().find(video => video.active) || null;
      const geometry = probePlayerGeometry(activeRecord);
      if (dynamicOnly && geometry.settling
        && state.geometryDeferCount < GEOMETRY_MAX_DEFERRALS) {
        // The frame is still moving (swipe animation, scroll, panel opening).
        // A fingerprint taken now would bake that offset into the rule store.
        state.geometryDeferCount += 1;
        setTimeout(() => scheduleDynamicRescan({ catalog: state.dynamicCatalogRequested, delay: GEOMETRY_DEFER_DELAY, signal: false }), 0);
        return;
      }
      state.playerGeo = geometry.geo;
      state.playerGeoVideo = geometry.video;
      const activeVideo = dynamicOnly ? activeRecord : null;
      // Do not touch a partially transitioned player. Keeping the existing
      // hidden node hidden is safer than momentarily showing it or matching a
      // neighboring prefetched player.
      if (dynamicOnly && !activeVideo) {
        state.noActiveVideoRetries = (state.noActiveVideoRetries || 0) + 1;
        if (state.noActiveVideoRetries <= 5) {
          setTimeout(() => scheduleDynamicRescan({ catalog: state.dynamicCatalogRequested, delay: 520, signal: false }), 0);
        }
        return;
      }
      state.noActiveVideoRetries = 0;
      if (dynamicOnly) state.activeVideoElement = activeVideo.element;
      const candidates = collectCandidates({ dynamicOnly });
      if (dynamicOnly) state.dynamicCatalogRequested = false;
      if (dynamicOnly) {
        // Keep page-level entries and the current player's hidden entries in
        // the menu. Ordinary dynamic scans deliberately sample only rule-
        // relevant zones, so replacing every dynamic entry here would make
        // unrelated menu switches disappear after a swipe.
        const activeRoots = playerSearchRoots(activeVideo);
        const preservedDynamic = [];
        const preserved = [...previousCandidates.values()].filter(candidate => {
          if (!candidate.element?.isConnected) return false;
          if (!isSwipeDynamicFingerprint(candidate.fingerprint)) return true;
          if (!activeRoots.some(root => root.contains(candidate.element))) return false;
          const keep = candidate.hidden || !dynamicCatalog;
          if (keep) preservedDynamic.push(candidate);
          return keep;
        });
        state.candidates = new Map([...preserved, ...candidates].map(candidate => [candidate.id, candidate]));
        state.activeDynamicCandidates = preservedDynamic;
      } else {
        state.candidates = new Map(candidates.map(candidate => [candidate.id, candidate]));
        state.activeDynamicCandidates = [];
      }
      state.activeVideoElement = dynamicOnly ? activeVideo.element : activeRecord?.element || null;
      const activeVideoRecord = activeRecord;
      state.activePlayerRoot = activeVideoRecord?.frame?.element || state.activeVideoElement?.parentElement || null;
      // Decide, before any rule is applied, whether this pass saw enough of the
      // page to say anything about the saved rules.
      const authoritative = !dynamicOnly && scanSawPlayer(candidates);
      const coldEntry = state.initialApplyPending;
      refreshResizeTargets();
      bindMediaWatchers();
      state.mediaSignature = liveMediaSignature();
      // Resolve opacity roots while all candidates still have their natural
      // geometry. Applying hide rules first would collapse a fully hidden rail
      // to zero-sized children and make its opacity root undiscoverable.
      applyOpacitySettings({ deep: !dynamicOnly, dynamicOnly, candidates });
      applySavedRules({
        dynamicOnly,
        coldEntry,
        candidates,
        preservedCandidates: state.activeDynamicCandidates,
        authoritative,
      });
      if (dynamicOnly) noteDynamicMatchGaps();
      // Close the cold-entry window on satisfaction, not on "something matched":
      // a page that has only mounted its player still owes the page-level rules
      // (top banner, lower-left shortcuts) that commit later. The pass must be
      // authoritative: a non-authoritative pass publishes no counters, and its
      // empty set is not evidence that nothing is missing.
      if (!dynamicOnly && state.initialApplyPending && authoritative && initialApplySatisfied()) {
        finishInitialApply();
      }
      const compacted = dynamicOnly ? 0 : compactCurrentRules();
      if (compacted) {
        // Re-evaluate against the compacted identities so duplicate legacy
        // rules cannot continue to contribute to the orphan count.
        applySavedRules({ authoritative, coldEntry });
      }
      // The verdict is final only after the compaction re-run above.
      noteRuleVerdict(dynamicOnly, authoritative);
      state.lastScanAt = Date.now();
      state.geometryDeferCount = 0;
      refreshDynamicTracking();
      // Overlay roots are new nodes after every swipe; re-verify while the
      // geometry of this pass is still warm.
      if (!dynamicOnly) renderPanel();
      else if (dynamicCatalog) schedulePanelRefresh();
    } catch (err) {
      const nowErr = Date.now();
      if (nowErr - (state.lastScanErrorLogAt || 0) > 10000) {
        state.lastScanErrorLogAt = nowErr;
        try { console.warn('[Douyin Optimizer] 扫描异常，已自动恢复已保存的隐藏状态：', err); } catch (_) {}
      }
      try { applySavedRules({ authoritative: false }); } catch (_) {}
      try { syncPureCssEngine(); } catch (_) {}
      try { syncPromoCategoryEngine(); } catch (_) {}
    } finally {
      state.scanning = false;
      state.scanDynamicOnly = false;
      try { enforceRightRules(); } catch (_) {}
      try { if (schedulePromoCategorySweepFn) schedulePromoCategorySweepFn(120); } catch (_) {}
      // Geometry is only valid for the pass that measured it.
      state.playerGeo = null;
      state.playerGeoVideo = null;
    }
  }

  function playerSearchRoots(video) {
    if (!video) return [];
    const roots = [];
    const add = node => {
      if (!(node instanceof Element) || roots.includes(node)) return;
      roots.push(node);
    };
    add(video.frame?.element);
    add(video.element);
    let node = video.element?.parentElement;
    for (let depth = 0; node && node !== document.body && depth < 5; depth += 1, node = node.parentElement) add(node);
    return roots;
  }

  // ===========================================================================
  // OVERLAY ROOT ANCHORS (0.15.0)
  //
  // Both overlay families expose a stable DOM contract, but the previous release
  // still discovered them by geometry sampling only. That fails exactly when it
  // matters: mid-transition, or when the candidate set was truncated so no seed
  // reached the sampler. Measured on the live page:
  //   * action rail - one of its buttons always carries a semantic marker
  //     (`video-player-digg`, `video-player-collect`, `video-play-more`), and the
  //     rail is the nearest flex/grid column above it with 8 icon children;
  //   * description - xgplayer's class names are NOT obfuscated
  //     (`video-info-detail`, `xgplayer-video-info-wrap`, ...), unlike the
  //     CSS-module hashes used elsewhere.
  // Anchors are tried first; geometry remains the fallback, and every anchored
  // root is re-validated against the player box before it is used.
  // ===========================================================================
  const RAIL_ANCHOR_SELECTOR = '[data-e2e="video-player-digg"],[data-e2e="video-player-collect"],[data-e2e="video-play-more"]';
  const CAPTION_ROOT_SELECTOR = '.video-info-detail,.xgplayer-video-info-wrap,.douyin-player-video-info-wrap,#video-info-wrap,[data-e2e="video-desc"],[data-e2e="detail-video-info"]';

  function overlayScopeForVideo(video) {
    if (!video?.active || !video.element?.isConnected) return null;
    const frame = video.frame?.element;
    if (frame?.isConnected && frame.contains(video.element)) {
      const videos = frame.querySelectorAll('video');
      if (videos.length === 1 && videos[0] === video.element) return frame;
    }
    // Stop before a feed ancestor containing prefetched neighbours. Geometry
    // alone cannot disambiguate two players during an overlapping transition.
    let scope = null;
    let node = video.element.parentElement;
    for (let depth = 0; node && node !== document.body && depth < 5; depth += 1, node = node.parentElement) {
      const videos = node.querySelectorAll('video');
      if (videos.length !== 1 || videos[0] !== video.element) break;
      scope = node;
    }
    return scope;
  }

  function overlayRootInScope(node, scope, video, kind) {
    if (!(node instanceof Element) || !node.isConnected || !scope?.contains(node)
      || node.contains(video.element) || node.closest(`[${UI_ATTR}]`)) return false;
    let current = node;
    while (current) {
      const style = getComputedStyle(current);
      if (style.display === 'none' || ['hidden', 'collapse'].includes(style.visibility)) return false;
      // A zero opacity requested by this script still describes a valid root.
      if (Number(style.opacity) === 0 && current.getAttribute(OPACITY_ATTR) !== kind) return false;
      if (current === scope) return true;
      current = current.parentElement;
    }
    return false;
  }

  function overlayRootRect(node, scope, video, kind) {
    const rect = node.getBoundingClientRect();
    if (rect.width >= 8 && rect.height >= 8) return rect;
    const evidence = state.overlayRootEvidence.get(node);
    if (!node.querySelector(`[${HIDDEN_ATTR}]`) || !evidence || evidence.kind !== kind
      || evidence.scope !== scope || evidence.parent !== node.parentElement) return null;
    const parentRect = node.parentElement?.getBoundingClientRect();
    if (!parentRect || Math.abs(parentRect.width - evidence.parentRect.width) > 2.5
      || Math.abs(parentRect.height - evidence.parentRect.height) > 2.5) return null;
    const dx = parentRect.left - evidence.parentRect.left;
    const dy = parentRect.top - evidence.parentRect.top;
    return {
      ...evidence.rect,
      left: evidence.rect.left + dx, right: evidence.rect.right + dx,
      top: evidence.rect.top + dy, bottom: evidence.rect.bottom + dy,
    };
  }

  function rememberOverlayRoot(node, scope, video, kind) {
    const rect = node.getBoundingClientRect();
    const parentRect = node.parentElement?.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8 || !parentRect) return;
    state.overlayRootEvidence.set(node, {
      kind, scope, parent: node.parentElement,
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height },
      parentRect: { left: parentRect.left, top: parentRect.top, width: parentRect.width, height: parentRect.height },
    });
  }

  function railContainerStructureValid(container) {
    const size = container.children.length;
    if (size < 4 || size > 12 || container.querySelector('video')) return false;
    const style = getComputedStyle(container);
    const flex = ['flex', 'inline-flex'].includes(style.display);
    const grid = ['grid', 'inline-grid'].includes(style.display);
    if (!flex && !grid) return false;
    if (flex && !['column', 'column-reverse'].includes(style.flexDirection)) return false;
    const children = [...container.children];
    const iconChildren = children.filter(child => child.matches?.('svg') || child.querySelector('svg')).length;
    if (iconChildren < Math.max(3, Math.ceil(size * 0.6))) return false;
    if (grid) {
      // A grid must actually form one column. Script-hidden children have no
      // box and are deliberately ignored for this orientation check.
      const boxes = children.map(child => child.getBoundingClientRect()).filter(rect => rect.width >= 8 && rect.height >= 8);
      if (boxes.length > 1) {
        const centers = boxes.map(rect => rect.left + rect.width / 2);
        if (Math.max(...centers) - Math.min(...centers) > Math.max(16, Math.min(...boxes.map(rect => rect.width)) * 0.5)) return false;
      } else if (String(style.gridTemplateColumns || '').trim().split(/\s+/).filter(Boolean).length !== 1) return false;
    }
    return true;
  }

  function railContainerFrom(node) {
    let current = node;
    for (let depth = 0; current && current !== document.body && depth < 6; depth += 1, current = current.parentElement) {
      const parent = current.parentElement;
      if (!parent) break;
      if (railContainerStructureValid(parent)) return parent;
    }
    return null;
  }

  // Reject a container that is not visibly the player's action column: a
  // page-level icon column would otherwise receive the dimming or the hides.
  function railContainerValid(container, player, measuredRect = null) {
    if (!container || !player) return false;
    const rect = measuredRect || container.getBoundingClientRect();
    if (rect.width < 24 || rect.width > 340) return false;
    if (rect.height < 12 || rect.height > Math.min(player.height * 0.96, 960)) return false;
    if (rect.right < player.right - 160) return false;
    if (rect.left < player.left + player.width * 0.5) return false;
    if (rect.right > player.right + 96 || rect.top < player.top - 40 || rect.bottom > player.bottom + 48) return false;
    return true;
  }

  function railContainerFor(video) {
    if (!video) return null;
    const scope = overlayScopeForVideo(video);
    const player = playerBoundsForVideo(video);
    if (!scope || !player) return null;
    const valid = container => overlayRootInScope(container, scope, video, 'right')
      && railContainerStructureValid(container)
      && container.querySelector(RAIL_ANCHOR_SELECTOR)
      && railContainerValid(container, player, overlayRootRect(container, scope, video, 'right'));
    const cached = state.railRootCache.get(video.element);
    // A scan runs synchronously: after its first search the only intervening
    // mutations are our own marks. Independent retries must search again so a
    // new sibling root cannot be masked by an old connected cache entry.
    if (state.scanning && cached && valid(cached)) {
      rememberOverlayRoot(cached, scope, video, 'right');
      return cached;
    }
    state.railRootCache.delete(video.element);
    const anchors = scope.querySelectorAll(RAIL_ANCHOR_SELECTOR);
    const containers = new Set();
    for (const anchor of [...anchors].slice(0, 12)) {
      const container = railContainerFrom(anchor);
      if (container && valid(container)) containers.add(container);
    }
    if (containers.size === 1) {
      const container = containers.values().next().value;
      state.railRootCache.set(video.element, container);
      rememberOverlayRoot(container, scope, video, 'right');
      return container;
    }
    if (containers.size > 1) state.railRootCache.set(video.element, false);
    return null;
  }

  function pickCaptionRoot(nodes) {
    const list = (nodes || []).filter(node => node?.isConnected);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    // Several nested wrappers can match; the outermost one owns every line.
    return [...list].sort((a, b) => {
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      return (br.width * br.height) - (ar.width * ar.height);
    })[0];
  }

  function captionRootValid(node, player, measuredRect = null) {
    if (!node || !player) return false;
    const rect = measuredRect || node.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 12) return false;
    // The real xgplayer caption wrapper spans the full stage width (e.g. 1692px
    // inside a 1692px player). Keep the tight cap for anonymous fallback boxes
    // and allow contract caption containers to span the stage.
    const isContractCaption = typeof node.matches === 'function' && node.matches(CAPTION_ROOT_SELECTOR);
    const maxWidth = isContractCaption ? player.width + 4 : Math.min(700, player.width * 0.70);
    if (rect.width > maxWidth) return false;
    if (rect.height > Math.min(380, player.height * 0.60)) return false;
    if (rect.top < player.top + player.height * 0.32) return false;
    if (rect.bottom > player.bottom + 56) return false;
    if (rect.left < player.left - 60) return false;
    if (isContractCaption ? rect.right > player.right + 8 : rect.right > player.left + player.width * 0.90) return false;
    return true;
  }

  function captionRootFor(video) {
    if (!video) return null;
    const scope = overlayScopeForVideo(video);
    const player = playerBoundsForVideo(video);
    if (!scope || !player) return null;
    const valid = node => overlayRootInScope(node, scope, video, 'caption')
      && node.matches(CAPTION_ROOT_SELECTOR) && !node.querySelector('video')
      && captionRootValid(node, player, overlayRootRect(node, scope, video, 'caption'));
    const cached = state.captionRootCache.get(video.element);
    if (state.scanning && cached && valid(cached)) {
      rememberOverlayRoot(cached, scope, video, 'caption');
      return cached;
    }
    state.captionRootCache.delete(video.element);
    const usable = [...scope.querySelectorAll(CAPTION_ROOT_SELECTOR)].filter(valid);
    const outermost = usable.filter(node => !usable.some(other => other !== node && other.contains(node)));
    const picked = outermost.length === 1 ? pickCaptionRoot(outermost) : null;
    if (picked) {
      state.captionRootCache.set(video.element, picked);
      rememberOverlayRoot(picked, scope, video, 'caption');
      return picked;
    }
    if (outermost.length > 1) state.captionRootCache.set(video.element, false);
    return null;
  }

  function updateOpacityStyle() {
    const captionOpacity = clampOpacity(state.opacity.caption);
    const rightOpacity = clampOpacity(state.opacity.right);
    const style = installOpacityStyle();
    const lines = [];
    if (masterOpacityEnabled && captionOpacity < 100) {
      // 只匹配最外层容器（不包含内层 .video-info-detail），防止嵌套透明度叠乘
      lines.push('#video-info-wrap, .xgplayer-video-info-wrap { opacity: ' + (captionOpacity / 100) + ' !important; }');
    }
    if (masterOpacityEnabled && rightOpacity < 100) {
      // video-play-more / video-player-collect 是右侧栏直接子节点，该选择器只命中右栏容器本身
      lines.push('div:has(> [data-e2e="video-play-more"]), div:has(> [data-e2e="video-player-collect"]) { opacity: ' + (rightOpacity / 100) + ' !important; }');
    }
    const text = lines.join('\n');
    if (style.textContent !== text) style.textContent = text;
  }

  // ===========================================================================
  // OVERLAY OPACITY SELF-HEALING (0.13.0)
  //
  // Opacity is carried by an attribute on the player overlay roots
  // (`[data-dac-opacity="caption|right"]`) plus one stylesheet rule. Those roots
  // are brand-new DOM nodes for every video: React replaces the whole overlay on
  // a swipe, and on a cold entry the overlay is committed after the player.
  //
  // The 0.12 flow discovered roots only inside a deep full pass, removed every
  // existing mark *before* discovering, and cleared its retry flag even when the
  // discovery found nothing. One pass that ran before the overlay existed (or in
  // the middle of a swipe) therefore left the overlay undimmed until the menu was
  // opened - the reported cycle: not applied on entry, applied after opening the
  // menu, lost again after the next swipe.
  //
  // This layer makes the feature authoritative instead of best-effort:
  //   * marking is additive, so a failed discovery can never un-dim the page;
  //   * success is verified per kind against the active player frame;
  //   * a bounded retry ladder plus an audit hook re-discovers roots after a
  //     swipe, a navigation or a late mount;
  //   * the pending flag is cleared only when verification actually passes.
  // ===========================================================================

  // A mark only counts when it is still on screen and still belongs to the active
  // player. "Connected" alone is not enough: a prefetched neighbour keeps the
  // previous video's overlay alive in the DOM.
  // Marks are only dropped once fresh roots exist, and only where they can no
  // longer serve a visible player. A discovery failure therefore keeps the
  // previous dimming instead of removing it.
  // Re-discovery at the current DOM state. Runs from a timer, never from an
  // input handler, and always with fresh geometry.
  function applyOpacitySettings() {
    updateOpacityStyle();
    return [];
  }

  function setOpacity(kind, value) {
    if (!['caption', 'right'].includes(kind)) return;
    state.opacity[kind] = clampOpacity(value);
    scheduleOpacitySave();
    updateOpacityStyle();
  }

  function cancelDeferredDynamicScan() {
    if (!state.dynamicIdleHandle) return;
    if (state.dynamicIdleKind === 'idle' && typeof cancelIdleCallback === 'function') cancelIdleCallback(state.dynamicIdleHandle);
    else clearTimeout(state.dynamicIdleHandle);
    state.dynamicIdleHandle = 0;
    state.dynamicIdleKind = '';
  }

  function queueDynamicScan() {
    const canScan = () => hasPlayerRescanNeed()
      || (state.dynamicCatalogRequested && needsDynamicCatalogRefresh());
    if (state.dynamicIdleHandle || state.scanning || !canScan()) return;
    // Guaranteed timer execution (never gate scan on requestIdleCallback timeRemaining,
    // which on Douyin stays at 1-3ms indefinitely and starved every dynamic scan).
    const hardDeadlineAt = Date.now() + 1800;
    const run = () => {
      state.dynamicIdleHandle = 0;
      state.dynamicIdleKind = '';
      if (state.scanning || !canScan()) return;
      const now = Date.now();
      const elapsed = now - Math.max(
        state.lastInteractionAt,
        state.lastDynamicSignalAt,
        state.lastNavigationSignalAt,
      );
      if ((state.interactionActive || elapsed < 450) && now < hardDeadlineAt) {
        state.dynamicIdleKind = 'timer';
        state.dynamicIdleHandle = setTimeout(run, Math.max(80, Math.min(300, 450 - elapsed)));
        return;
      }
      scan('dynamic');
    };
    state.dynamicIdleKind = 'timer';
    state.dynamicIdleHandle = setTimeout(run, 40);
  }

  function refreshActivePlayerAnchor() {
    try {
      const all = visibleVideoRects();
      const active = all.find(v => v.active) || null;
      if (!active) return;
      if (state.activeVideoElement !== active.element) {
        state.activeVideoElement = active.element;
        state.mediaSignature = '';
        bindMediaWatchers();
      }
      const nextRoot = active.frame?.element || active.element?.parentElement || null;
      if (nextRoot && nextRoot !== state.activePlayerRoot) {
        state.activePlayerRoot = nextRoot;
        if (typeof refreshMutationObserver === 'function') refreshMutationObserver();
      }
    } catch (_) {}
  }

  function noteDynamicMatchGaps() {
    if (!masterHideEnabled || previewShowAll) return;
    const now = Date.now();
    if (state.escalateUrl !== location.href) { state.escalateUrl = location.href; state.escalateCount = 0; state.escalateAt = 0; }
    if ((state.escalateCount || 0) >= 4) return;
    if (now - (state.escalateAt || 0) < 4500) return;
    const matched = new Set(state.lastMatchStats?.matchedIds || []);
    const missed = state.rules.filter(rule => rule && rule.enabled && !isPromoRule(rule) && !rightRuleKindOf(rule)
      && (isExpectedDynamicRule(rule.fingerprint) || isLegacyRightRule(rule.fingerprint) || isLegacyCaptionRule(rule.fingerprint)) && !matched.has(rule.id));
    if (!missed.length) return;
    state.escalateCount = (state.escalateCount || 0) + 1;
    state.escalateAt = now;
    scheduleScan(80, 'full');
  }

  function noteUserInteraction() {
    state.lastInteractionAt = Date.now();
    state.interactionActive = true;
    // A deep opacity fallback must never wake up in the middle of an input
    // sequence. Keep its request, but let it be re-armed after the sequence.
    clearTimeout(state.interactionTimer);
    state.interactionTimer = setTimeout(() => {
      state.interactionActive = false;
    }, 260);
  }

  function fireScanNow() {
    clearTimeout(state.scanTimer);
    state.scanTimer = 0;
    state.scanTimerDueAt = 0;
    clearTimeout(state.scanDeadlineTimer);
    state.scanDeadlineTimer = 0;
    state.scanRequestedAt = 0;
    const runMode = state.scanMode;
    state.scanMode = 'full';
    if (runMode === 'dynamic' && !initialApplyIsPending()) {
      queueDynamicScan();
      return;
    }
    cancelDeferredDynamicScan();
    scan(runMode === 'dynamic' ? 'full' : runMode);
  }

  function scheduleScan(delay = 450, mode = 'full', options = {}) {
    const requestedMode = mode === 'dynamic' ? 'dynamic' : 'full';
    const debounce = options && options.debounce === true;
    const hasPending = Boolean(state.scanTimer);
    // full always upgrades a pending dynamic request; dynamic never downgrades a full pass.
    if (requestedMode === 'full') {
      cancelDeferredDynamicScan();
      state.scanMode = 'full';
    } else if (debounce) {
      if (!hasPending || state.scanMode !== 'full') state.scanMode = 'dynamic';
    } else if (!state.scanRequestedAt && !hasPending) {
      state.scanMode = 'dynamic';
    }
    const now = Date.now();
    if (!state.scanRequestedAt) {
      state.scanRequestedAt = now;
      state.scanDeadlineTimer = setTimeout(fireScanNow, 1100);
    }
    const safeDelay = Math.max(0, Number(delay) || 0);
    const dueAt = now + safeDelay;
    // Non-debounce callers keep the earliest pending scan; debounce callers reset the trailing timer.
    if (!debounce && state.scanTimer && state.scanTimerDueAt <= dueAt) return;
    clearTimeout(state.scanTimer);
    state.scanTimer = 0;
    state.scanTimerDueAt = 0;
    state.scanTimer = setTimeout(fireScanNow, safeDelay);
    state.scanTimerDueAt = dueAt;
  }

  function scheduleDynamicRescan(options = {}) {
    const catalog = options.catalog === true && needsDynamicCatalogRefresh();
    if (!hasPlayerRescanNeed() && !catalog) return;
    if (catalog) state.dynamicCatalogRequested = true;
    if (options.signal !== false) { state.lastDynamicSignalAt = Date.now(); state.noActiveVideoRetries = 0; }
    // A new signal cancels any pending quiet-period scan and debounces into one trailing pass.
    cancelDeferredDynamicScan();
    const delay = Math.max(0, Number(options.delay ?? DYNAMIC_RESCAN_DELAYS[0]) || 0);
    scheduleScan(delay, 'dynamic', { debounce: true });
  }

  function scheduleSettledNavigationRescan(delay = 760) {
    const catalog = needsDynamicCatalogRefresh();
    if (!hasPlayerRescanNeed() && !catalog) return;
    state.lastNavigationSignalAt = Date.now();
    scheduleDynamicRescan({ catalog: needsDynamicCatalogRefresh(), delay: Math.max(460, delay), signal: false });
  }

  function scheduleNavigationRescan() {
    // History and route changes mount several intermediate trees. One trailing
    // pass after the final mount is less disruptive than staged global scans.
    // A new route is also a new page generation: the repair budget resets, and a
    // rule still unmatched from the previous generation gets a fresh ladder.
    state.repairRound = 0;
    cancelRuleRepair();
    state.escalateCount = 0;
    state.noActiveVideoRetries = 0;
    if (state.staleUnmatchedRules.length) scheduleRuleRepair('navigation');
    scheduleSettledNavigationRescan(760);
    clearTimeout(state.routeFullCatchupTimer);
    state.routeFullCatchupTimer = setTimeout(() => {
      state.routeFullCatchupTimer = 0;
      refreshActivePlayerAnchor();
      if (masterHideEnabled && !previewShowAll && state.rules.some(rule => rule && rule.enabled)) scheduleScan(0, 'full');
    }, 1500);
  }

  function scheduleObservedRescan(delay = 240) {
    scheduleSettledNavigationRescan(Math.max(560, delay));
  }

  function refreshResizeTargets() {
    if (!state.resizeObserver) return;
    // Buttons and captions animate independently. Observing each one turns a
    // harmless transition into dozens of resize callbacks, so only the active
    // media frame is used as the layout-change fallback.
    const targets = hasPlayerRescanNeed() ? new Set(visibleVideoRects()
      .filter(video => video.active)
      .map(video => video.element)) : new Set();
    for (const target of state.resizeTargets) {
      if (!targets.has(target)) state.resizeObserver.unobserve(target);
    }
    for (const target of targets) {
      if (!state.resizeTargets.has(target) && target.isConnected) state.resizeObserver.observe(target);
    }
    state.resizeTargets = targets;
  }

  function bindMediaWatchers() {
    if (!hasPlayerRescanNeed()) return;
    const events = ['loadstart', 'loadedmetadata', 'loadeddata', 'emptied', 'resize'];
    const video = state.activeVideoElement;
    if (!(video instanceof HTMLVideoElement) || state.mediaElements.has(video)) return;
    state.mediaElements.add(video);
    for (const eventName of events) {
      video.addEventListener(eventName, () => {
        // Ignore preload activity. Only the current player can request a
        // delayed local refresh, and never directly on the input path.
        if (video !== state.activeVideoElement || !hasPlayerRescanNeed()) return;
        state.mediaSignature = '';
        scheduleDynamicRescan({ delay: 620 });
      }, { passive: true });
    }
  }

  function liveMediaSignature() {
    // This is a low-frequency recovery check, not a geometry detector. The
    // old version measured every video and walked player ancestors every 1.1s,
    // which could interrupt a pause/click even on an otherwise idle page.
    const video = state.activeVideoElement;
    if (!(video instanceof HTMLVideoElement) || !video.isConnected) return '';
    return [
      video.currentSrc || video.src || video.getAttribute('poster') || '',
      video.readyState,
      video.videoWidth,
      video.videoHeight,
    ].join('@');
  }

  function isManagedUiNode(node) {
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    return Boolean(element?.closest?.(`[${UI_ATTR}]`));
  }

  // A page-level rule that is still unmatched can become matchable at any time:
  // the banner and the shortcut rail mount lazily, and React can remount a node
  // we already hid. Only a *full* pass can apply those rules, so growth is a
  // reason to ask for one - bounded by the repair ladder's round budget.
  function mutationLooksLikeRuleGrowth(mutations) {
    for (const mutation of mutations.slice(0, 60)) {
      if (mutation.type !== 'childList' || !mutation.addedNodes.length) continue;
      if (isManagedUiNode(mutation.target)) continue;
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (isManagedUiNode(node) || node.hasAttribute?.(HIDDEN_ATTR)) continue;
        return true;
      }
    }
    return false;
  }

  function mutationsMayNeedDynamicRefresh(mutations) {
    // MutationObserver runs synchronously before the browser returns to paint.
    // Do not read geometry, styles, or traverse arbitrary descendants here.
    // Wheel/scroll and active-media events cover ordinary switches; this only
    // catches an explicit player/video mount that arrives without either.
    for (const mutation of mutations.slice(0, 40)) {
      if (mutation.type !== 'childList' || isManagedUiNode(mutation.target)) continue;
      const nodes = [...mutation.addedNodes].filter(node => node.nodeType === 1);
      for (const node of nodes) {
        const element = node;
        if (isManagedUiNode(element)) continue;
        if (element.matches?.('video') || element.querySelector?.(':scope > video')) return true;
        const descriptor = [
          element.id || '',
          typeof element.className === 'string' ? element.className : '',
          element.getAttribute?.('data-e2e') || '',
          element.getAttribute?.('data-testid') || '',
        ].join(' ');
        if (/(?:player|slider[-_]?video|position[-_]?box|right[-_]?grid|left[-_]?grid|video[-_]?info)/i.test(descriptor)) return true;
      }
    }
    return false;
  }

  function shouldTrackDynamicControls() {
    return hasPlayerRescanNeed();
  }

  function handleDynamicObserverMutations(mutations) {
    if (!state.observerActive || state.scanning || state.mutationProbeTimer) return;
    if (mutationsMayNeedDynamicRefresh(mutations)) {
      state.mutationProbeTimer = setTimeout(() => {
        state.mutationProbeTimer = 0;
        if (shouldTrackDynamicControls()) scheduleDynamicRescan({ delay: 680 });
      }, 110);
      return;
    }
    if (!state.initialApplyPending && state.staleUnmatchedRules.length
      && mutationLooksLikeRuleGrowth(mutations)) {
      scheduleRuleRepair('growth');
    }
  }

  function handleAnonObserverMutations(mutations) {
    if (cssEngineRunning || !masterHideEnabled) return;
    const kinds = activeEnabledKindSet();
    const anonKinds = new Set();
    if (kinds.has('listen-douyin')) anonKinds.add('listen-douyin');
    if (kinds.has('follow')) anonKinds.add('follow');
    if (!anonKinds.size) return;
    const rails = new Set();
    for (const m of mutations) {
      const anchorNode = m.type === 'characterData' ? (m.target && m.target.parentElement) : m.target;
      for (const r of findRailContainersFromNode(anchorNode || m.target)) rails.add(r);
      if (m.type === 'childList' && m.addedNodes) {
        for (const node of m.addedNodes) {
          for (const r of findRailContainersFromNode(node)) rails.add(r);
        }
      }
    }
    if (!rails.size) return;
    cssEngineRunning = true;
    try {
      for (const rail of rails) reconcileSingleRailAnon(rail, anonKinds);
    } finally {
      cssEngineRunning = false;
    }
  }

  function handlePromoObserverMutations(mutations) {
    if (promoCatRunning || !hasEnabledPromoRule()) return;
    for (let i = 0; i < mutations.length && i < 20; i++) {
      if (mutations[i].type === 'childList' && !isManagedUiNode(mutations[i].target)) {
        if (schedulePromoCategorySweepFn) schedulePromoCategorySweepFn(150);
        return;
      }
    }
  }

  function handleSharedDomMutations(mutations) {
    try { handleDynamicObserverMutations(mutations); } catch (_) {}
    try { handleAnonObserverMutations(mutations); } catch (_) {}
    try { handlePromoObserverMutations(mutations); } catch (_) {}
  }

  function ensureSharedDomObserver() {
    if (typeof MutationObserver !== 'function' || !document.documentElement) return;
    if (!state.observer) state.observer = new MutationObserver(handleSharedDomMutations);
    if (!sharedObserverObserving) {
      state.observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true, attributes: false });
      sharedObserverObserving = true;
    }
  }
  function refreshMutationObserver() {
    const active = shouldTrackDynamicControls();
    if (!active && state.observerActive) {
      clearTimeout(state.mutationProbeTimer);
      state.mutationProbeTimer = 0;
    }
    state.observerActive = active;
    state.observerTarget = active ? document.documentElement : null;
    ensureSharedDomObserver();
  }

  function refreshDynamicTracking() {
    // This intentionally avoids geometry work. It can run from a checkbox or
    // range input without forcing a player measurement on that input frame.
    refreshMutationObserver();
  }

  function startWatchers() {
    if (state.watchersStarted) return;
    state.watchersStarted = true;
    if (!state.watcherAbort) state.watcherAbort = new AbortController();
    const signal = state.watcherAbort.signal;
    const on = (target, type, fn, opts) => {
      if (!target) return;
      const o = typeof opts === 'boolean' ? { capture: opts } : Object.assign({}, opts || {});
      o.signal = signal;
      target.addEventListener(type, fn, o);
    };
    if (state.resizeObserver === null && typeof ResizeObserver === 'function') {
      state.resizeObserver = new ResizeObserver(entries => {
        if (!shouldTrackDynamicControls() || state.scanning || Date.now() < state.suppressResizeUntil) return;
        const relevant = entries.some(entry => !isManagedUiNode(entry.target));
        if (!relevant) return;
        const now = Date.now();
        if (now - state.lastResizeScanAt < 450) return;
        state.lastResizeScanAt = now;
        scheduleDynamicRescan({ delay: 620 });
      });
    }
    refreshMutationObserver();
    state.mediaSignature = liveMediaSignature();
    const eventTouchesManagedUi = event => {
      if (event?.target?.closest?.(`[${UI_ATTR}]`)) return true;
      const path = typeof event?.composedPath === 'function' ? event.composedPath() : [];
      return path.some(node => node?.nodeType === 1 && node.matches?.(`[${UI_ATTR}]`));
    };
    const rescanAfterNavigation = event => {
      if (eventTouchesManagedUi(event)) return;
      noteUserInteraction();
      if (event?.type === 'wheel' && Math.abs(event.deltaY || 0) < 80) return;
      scheduleSettledNavigationRescan();
    };
    on(document, 'pointerdown', event => {
      if (eventTouchesManagedUi(event)) return;
      noteUserInteraction();
    }, { capture: true, passive: true });
    on(document, 'click', event => {
      if (eventTouchesManagedUi(event)) return;
      const target = event.target && event.target.closest && event.target.closest('[data-e2e="video-switch-next-arrow"],[data-e2e="video-switch-prev-arrow"],.xgplayer-playswitch-next,.xgplayer-playswitch-prev');
      if (!target) return;
      noteUserInteraction();
      scheduleSettledNavigationRescan(380);
    }, true);
    on(document, 'touchstart', event => {
      if (eventTouchesManagedUi(event)) return;
      noteUserInteraction();
    }, { capture: true, passive: true });
    on(document, 'wheel', rescanAfterNavigation, { capture: true, passive: true });
    on(document, 'keydown', event => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(event.code)) rescanAfterNavigation(event);
    }, true);
    on(document, 'hashchange', () => scheduleNavigationRescan(), true);
    on(document, 'visibilitychange', () => {
      if (!document.hidden) scheduleObservedRescan(120);
    }, true);
    on(window, 'resize', () => {
      state.suppressResizeUntil = Date.now() + 250;
      invalidatePlayerGeometry();
      scheduleObservedRescan(220);
    }, { passive: true });
    on(window, 'orientationchange', () => {
      invalidatePlayerGeometry();
      scheduleObservedRescan(220);
    }, { passive: true });
    if (window.visualViewport) on(window.visualViewport, 'resize', () => {
      invalidatePlayerGeometry();
      scheduleObservedRescan(220);
    }, { passive: true });
    on(document, 'transitionend', event => {
      if (!['transform', 'top', 'height'].includes(event.propertyName)) return;
      if (!(event.target instanceof Element) || isManagedUiNode(event.target)) return;
      invalidatePlayerGeometry();
      const nowT = Date.now();
      if (nowT - (state.lastTransRescanAt || 0) > 650 && hasPlayerRescanNeed()) { state.lastTransRescanAt = nowT; scheduleDynamicRescan({ delay: 100, signal: false }); }
    }, { capture: true, passive: true });
    on(document, 'scroll', event => {
      if (eventTouchesManagedUi(event)) return;
      invalidatePlayerGeometry();
      noteUserInteraction();
      scheduleSettledNavigationRescan();
    }, { capture: true, passive: true });
    if (!state.navSubscribed) {
      state.navSubscribed = true;
      state.unsubNav = __subscribeNavigation((href, changed) => {
        if (changed) scheduleNavigationRescan();
      });
    }
    state.watcherIntervals.push(setInterval(() => {
      if (location.href !== state.lastUrl) {
        state.lastUrl = location.href;
        scheduleNavigationRescan();
      }
    }, 2400));
    state.watcherIntervals.push(setInterval(() => {
      refreshActivePlayerAnchor();
      if (!shouldTrackDynamicControls() || state.interactionActive) return;
      const nextSignature = liveMediaSignature();
      if (nextSignature !== state.mediaSignature) {
        state.mediaSignature = nextSignature;
        scheduleDynamicRescan({ delay: 680 });
      }
      bindMediaWatchers();
    }, 3000));
  }

  function createUI() {
    if (state.uiHidden) return;
    if (document.querySelector(`[${UI_ATTR}="root"]`)) return;
    const host = document.createElement('div');
    host.setAttribute(UI_ATTR, 'root');
    const shadow = host.attachShadow({ mode: 'open' });
    state.shadow = shadow;
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        * { box-sizing: border-box; font-family: -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif; }
        .ball { position: fixed; z-index: 2147483647; right: 18px; top: 42%; width: 44px; height: 44px; border: 0; border-radius: 50%; background: #111827; color: #fff; cursor: grab; box-shadow: 0 4px 16px #0004; font-size: 20px; touch-action: none; user-select: none; }
        .ball:active { cursor: grabbing; }
        .panel { position: fixed; z-index: 2147483647; right: 18px; top: 8%; width: min(380px, calc(100vw - 36px)); max-height: 82vh; display: none; overflow: hidden; color: #17202a; background: #fff; border: 1px solid #d7dde5; border-radius: 10px; box-shadow: 0 12px 34px #0003; }
        .panel.open { display: block; }
        .panel-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-bottom: 1px solid #e6e9ee; font-size: 14px; font-weight: 700; cursor: grab; touch-action: none; user-select: none; }
        .panel-header:active { cursor: grabbing; }
        header small { color: #687385; font-weight: 400; }
        .actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 10px; border-bottom: 1px solid #eef1f5; }
        button.action { border: 1px solid #d7dde5; background: #f8fafc; border-radius: 6px; padding: 6px 8px; cursor: pointer; color: #273142; font-size: 12px; }
        .notice { display: none; align-items: center; gap: 8px; padding: 8px 10px; color: #92400e; background: #fffbeb; border-bottom: 1px solid #fde68a; font-size: 12px; }
        .notice.show { display: flex; }
        .notice span { flex: 1; line-height: 18px; }
        .list { overflow: auto; max-height: calc(82vh - 126px); padding: 4px 0; }
        .group { border-bottom: 1px solid #eef1f5; }
        .group-title { width: 100%; display: flex; align-items: center; gap: 5px; padding: 8px 12px 5px; border: 0; color: #596579; background: transparent; font-size: 12px; font-weight: 700; text-align: left; cursor: pointer; }
        .group-title:hover { color: #2563eb; background: #f7f9fb; }
        .group-chevron { width: 12px; color: #7b8797; font-size: 13px; line-height: 1; }
        .group-body[hidden] { display: none; }
        .opacity-row { display: grid; grid-template-columns: 72px minmax(0, 1fr) 48px; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #f0f2f5; color: #273142; font-size: 12px; }
        .opacity-row:last-child { border-bottom: 0; }
        .opacity-row input[type="range"] { width: 100%; margin: 0; accent-color: #2563eb; }
        .opacity-number { width: 48px; min-width: 0; padding: 4px 5px; border: 1px solid #cbd5e1; border-radius: 4px; color: #273142; font-size: 12px; text-align: center; }
        .item { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #f0f2f5; }
        .item:hover { background: #f7f9fb; }
        .name { flex: 1; min-width: 0; font-size: 13px; line-height: 18px; }
        .meta { display: block; overflow: hidden; color: #8490a0; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
        .toggle { width: 34px; height: 20px; margin: 0; accent-color: #2563eb; cursor: pointer; }
        .empty { padding: 20px 14px; color: #687385; font-size: 13px; line-height: 20px; }
        .picker { position: fixed; z-index: 2147483646; pointer-events: none; border: 2px solid #2563eb; background: #2563eb18; display: none; }
        .toast { position: fixed; z-index: 2147483647; right: 18px; top: calc(12% + 74vh); display: none; max-width: 330px; padding: 8px 12px; color: #fff; background: #111827; border-radius: 6px; box-shadow: 0 4px 14px #0003; font-size: 12px; }
        .toast.show { display: block; }
      </style>
      <button class="ball" title="抖音模块管理">☰</button>
      <section class="panel" aria-label="抖音模块管理">
        <header class="panel-header"><span>抖音模块 <small class="count"></small></span><span><button class="action hide-ui">隐藏悬浮窗</button><button class="action close">关闭</button></span></header>
        <div class="actions"><button class="action scan">重新扫描</button><button class="action compact">整理重复规则</button><button class="action restore">全部显示</button><button class="action pick">选择元素</button><button class="action diagnostic">复制 DOM 诊断</button></div>
        <div class="notice"><span></span><button class="action disable-unmatched">停用未匹配</button><button class="action repair">重新选择</button></div>
        <div class="list"></div>
      </section>
      <div class="picker"></div><div class="toast"></div>`;
    document.documentElement.appendChild(host);
    state.renderSignature = '';
    state.listScrollTop = 0;
    const ball = shadow.querySelector('.ball');
    const panel = shadow.querySelector('.panel');
    applyStoredPosition('ball', ball);
    applyStoredPosition('panel', panel);
    ball.addEventListener('pointerdown', event => beginDrag('ball', ball, event));
    ball.addEventListener('mousedown', event => beginDrag('ball', ball, event));
    ball.addEventListener('click', () => {
      if (state.suppressClick && Date.now() < state.suppressClickUntil) return;
      state.suppressClick = false;
      state.panelOpen = !state.panelOpen;
      panel.classList.toggle('open', state.panelOpen);
      if (state.panelOpen) {
        // Give a stale verdict one more settled chance before painting it: the
        // full pass below is about to re-check the same rules anyway, and a
        // warning that clears a moment later is exactly the flicker to avoid.
        scheduleRuleRepair('panel', { force: true });
        renderPanel();
        // The panel can be reopened after a route/video change while it was
        // closed, so refresh the candidate list before the user acts on it.
        scheduleScan(0, 'full');
      }
    });
    const header = shadow.querySelector('.panel-header');
    shadow.querySelector('.list').addEventListener('scroll', event => {
      state.listScrollTop = event.currentTarget.scrollTop;
      // Do not rebuild the whole menu while its scrollbar is moving. A dynamic
      // player refresh can update the candidate set later, after the user has
      // stopped reading or scrolling the list.
      state.panelScrollUntil = Date.now() + 820;
    }, { passive: true });
    header.addEventListener('pointerdown', event => {
      if (event.target.closest('button')) return;
      beginDrag('panel', panel, event);
    });
    header.addEventListener('mousedown', event => {
      if (event.target.closest('button')) return;
      beginDrag('panel', panel, event);
    });
    header.querySelectorAll('button').forEach(button => {
      button.addEventListener('pointerdown', event => event.stopPropagation());
      button.addEventListener('mousedown', event => event.stopPropagation());
    });
    shadow.querySelector('.close').addEventListener('click', () => {
      setPickerMode(false);
      state.panelOpen = false;
      panel.classList.remove('open');
      cancelPanelRefresh();
    });
    shadow.querySelector('.hide-ui').addEventListener('click', hideUi);
    shadow.querySelector('.scan').addEventListener('click', () => scheduleScan(0, 'full'));
    shadow.querySelector('.compact').addEventListener('click', () => {
      const removed = compactCurrentRules();
      scheduleScan(0);
      showToast(removed ? `已合并 ${removed} 条重复规则` : '没有发现可合并的重复规则');
    });
    shadow.querySelector('.restore').addEventListener('click', toggleReversibleRestoreAll);
    shadow.querySelector('.pick').addEventListener('click', () => setPickerMode(!state.picker));
    shadow.querySelector('.repair').addEventListener('click', () => setPickerMode(true));
    shadow.querySelector('.diagnostic').addEventListener('click', copyDiagnostics);
    shadow.querySelector('.disable-unmatched').addEventListener('click', disableUnmatchedRules);
    arrangeCleanerActionsBar();
    if (!state.listenersBound) {
      document.addEventListener('mousemove', onPointerMove, true);
      document.addEventListener('click', onPointerClick, true);
      state.listenersBound = true;
    }
  }

  function applyStoredPosition(kind, element) {
    const saved = state.uiPosition?.[kind];
    if (!saved || !element) return;
    element.style.left = `${Math.max(0, saved.left)}px`;
    element.style.top = `${Math.max(0, saved.top)}px`;
    element.style.right = 'auto';
  }

  function beginDrag(kind, element, event) {
    if (!element || event.button !== 0 || state.dragging) return;
    event.preventDefault();
    const pointerMode = Number.isFinite(event.pointerId);
    const moveEventName = pointerMode ? 'pointermove' : 'mousemove';
    const endEventName = pointerMode ? 'pointerup' : 'mouseup';
    const cancelEventName = pointerMode ? 'pointercancel' : 'mouseleave';
    const rect = element.getBoundingClientRect();
    const origin = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
    const drag = { kind, element, origin, moved: false, pointerId: event.pointerId, pointerMode };
    state.dragging = drag;
    if (pointerMode) element.setPointerCapture?.(event.pointerId);
    const move = moveEvent => {
      if (state.dragging !== drag) return;
      const dx = moveEvent.clientX - origin.x;
      const dy = moveEvent.clientY - origin.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      const width = element.getBoundingClientRect().width;
      const height = element.getBoundingClientRect().height;
      const left = Math.max(0, Math.min((window.innerWidth || width) - width, origin.left + dx));
      const top = Math.max(0, Math.min((window.innerHeight || height) - height, origin.top + dy));
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.style.right = 'auto';
      state.uiPosition[kind] = { left, top };
    };
    const end = () => {
      if (state.dragging !== drag) return;
      document.removeEventListener(moveEventName, move, true);
      document.removeEventListener(endEventName, end, true);
      document.removeEventListener(cancelEventName, end, true);
      if (pointerMode) element.releasePointerCapture?.(drag.pointerId);
      state.dragging = null;
      if (drag.moved) {
        state.suppressClick = true;
        state.suppressClickUntil = Date.now() + 350;
        setTimeout(() => {
          if (Date.now() >= state.suppressClickUntil) state.suppressClick = false;
        }, 400);
        saveUiPosition();
      }
    };
    document.addEventListener(moveEventName, move, true);
    document.addEventListener(endEventName, end, true);
    document.addEventListener(cancelEventName, end, true);
  }

  function setPickerMode(enabled) {
    state.picker = enabled;
    refreshDynamicTracking();
    if (enabled) {
      state.dynamicCatalogRequested = true;
      scheduleScan(0, 'dynamic');
    }
    const pick = state.shadow?.querySelector('.pick');
    if (pick) pick.textContent = enabled ? '结束选择' : '选择元素';
    if (!enabled) clearHighlight();
  }

  function cancelPanelRefresh() {
    if (!state.panelRefreshTimer) return;
    clearTimeout(state.panelRefreshTimer);
    state.panelRefreshTimer = 0;
    state.panelRefreshIdleKind = '';
  }

  function schedulePanelRefresh(delay = 620) {
    state.panelDirty = true;
    if (!state.panelOpen || !state.shadow || state.panelRefreshTimer) return;
    state.panelRefreshIdleKind = 'timer';
    state.panelRefreshTimer = setTimeout(() => {
      state.panelRefreshTimer = 0;
      state.panelRefreshIdleKind = '';
      if (!state.panelOpen || !state.shadow || !state.panelDirty) return;
      const blockedUntil = Math.max(state.panelScrollUntil, state.lastInteractionAt + 260);
      if (Date.now() < blockedUntil) {
        schedulePanelRefresh(Math.max(90, blockedUntil - Date.now()));
        return;
      }
      state.panelDirty = false;
      renderPanel();
    }, delay);
  }

  function showToast(message) {
    const toast = state.shadow?.querySelector('.toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function hideUi() {
    saveUiHidden(true);
    setPickerMode(false);
    const host = document.querySelector(`[${UI_ATTR}="root"]`);
    if (host) host.remove();
    state.shadow = null;
    state.panelOpen = false;
    cancelPanelRefresh();
  }

  function onPointerMove(event) {
    if (!state.picker || event.target.closest?.(`[${UI_ATTR}]`)) return;
    const candidate = [...state.candidates.values()].find(item => item.element.contains(event.target));
    const picker = state.shadow?.querySelector('.picker');
    if (!picker) return;
    if (!candidate) { picker.style.display = 'none'; state.highlight = null; return; }
    const rect = candidate.element.getBoundingClientRect();
    Object.assign(picker.style, { display: 'block', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    state.highlight = candidate;
  }

  function onPointerClick(event) {
    if (!state.picker || event.target.closest?.(`[${UI_ATTR}]`) || !state.highlight) return;
    event.preventDefault();
    event.stopPropagation();
    toggleCandidate(state.highlight, !state.highlight.hidden);
    state.picker = false;
    const pick = state.shadow?.querySelector('.pick');
    if (pick) pick.textContent = '选择元素';
  }

  function findDomElementForRule(rule) {
    try {
      const kind = rightRuleKindOf(rule);
      if (kind) {
        const anchors = Array.from(document.querySelectorAll('[data-e2e="video-player-digg"],[data-e2e="video-player-collect"],[data-e2e="video-play-more"]'));
        for (const a of anchors) {
          let p = a.parentElement;
          for (let d = 0; p && d < 6 && p !== document.body; d += 1, p = p.parentElement) {
            if (p.children.length >= 4 && p.children.length <= 12) {
              for (const item of p.children) {
                if (item instanceof Element && itemSemanticKind(item) === kind) return item;
              }
            }
          }
        }
      }
      const stable = rule.fingerprint && (rule.fingerprint.stable || rule.fingerprint.anchor);
      if (stable && stable.indexOf('=') > 0) {
        const name = stable.slice(0, stable.indexOf('='));
        const val = stable.slice(stable.indexOf('=') + 1);
        for (const el of document.querySelectorAll('[' + name + ']')) {
          if (el.getAttribute(name) === val && el.isConnected && !(el.closest && el.closest('[' + UI_ATTR + ']'))) return el;
        }
      }
    } catch (_) {}
    return document.body;
  }

  function setSavedRuleEnabledDirect(ruleId, enabled) {
    const rule = state.rules.find(r => r.id === ruleId);
    if (!rule) return;
    rule.enabled = !!enabled;
    rule.updatedAt = new Date().toISOString();
    commitRuleChanges({
      recover: !previewShowAll,
      refreshCandidates: !previewShowAll && !rightRuleKindOf(rule),
      apply: !previewShowAll
    });
  }

  function renderPanel() {
    const root = state.shadow;
    if (!root) return;
    state.panelDirty = false;
    const list = root.querySelector('.list');
    const notice = root.querySelector('.notice');
    const count = root.querySelector('.count');
    const baseCandidates = [...state.candidates.values()].filter(candidate => candidate.element && candidate.element.isConnected);
    const isPromoCand = c => Boolean(c.fingerprint && (c.fingerprint.controlKind === 'player-promo' || c.fingerprint.dynamic === 'player-promo' || c.fingerprint.promo));
    const candidates = baseCandidates.filter(c => !isPromoCand(c));
    const promoCatRule = state.rules.find(r => isPromoRule(r)) || null;
    const hiddenRuleIds = new Set(baseCandidates.filter(c => c.hidden && c.match && c.match.rule && c.element && c.element.hasAttribute(HIDDEN_ATTR)).map(c => c.match.rule.id));
    // Always keep the single 「视频挂载广告」 category switch visible in the panel (简介区),
    // so users can turn it on even before a card was sampled in the current pass.
    {
      const repCand = baseCandidates.find(isPromoCand);
      const fp = promoCatRule ? promoCatRule.fingerprint : Object.assign({ zone: 'caption', region: 'caption' }, repCand ? repCand.fingerprint : {}, { controlKind: 'player-promo' });
      candidates.push({
        id: 'promo-category-row', element: null, label: '视频挂载广告',
        hidden: promoCatRule ? Boolean(promoCatRule.enabled) : false,
        match: promoCatRule ? { rule: promoCatRule, candidate: fp, score: 1 } : null,
        fingerprint: fp, displayRegion: 'caption', promoCategory: true,
        projectedRule: promoCatRule, boundRule: promoCatRule
      });
    }
    const representedRuleIds = new Set(baseCandidates.map(c => c.match && c.match.rule && c.match.rule.id).filter(Boolean));
    for (const rule of state.rules) {
      if (!rule || !rule.fingerprint) continue;
      if (isPromoRule(rule) || representedRuleIds.has(rule.id)) continue;
      const fp = Object.assign({}, rule.fingerprint);
      if (!fp.zone && fp.rail && fp.rail.side) fp.zone = fp.rail.side;
      candidates.push({
        id: 'saved-proj-' + rule.id,
        element: findDomElementForRule(rule),
        label: rule.label || '已保存规则',
        hidden: Boolean(rule.enabled),
        match: { rule, candidate: fp, score: 1 },
        fingerprint: fp,
        projectedRule: rule
      });
    }
    const groupLabels = {
      top: '顶部',
      left: '左侧',
      'left-bottom': '左下快捷',
      right: '右侧',
      bottom: '底部',
      caption: '简介区',
      center: '其他',
    };
    const groupOrder = ['top', 'left', 'left-bottom', 'right', 'bottom', 'caption', 'center'];
    const grouped = groupOrder.map(region => ({
      region,
      members: candidates.filter(candidate => {
        // 0.12.0: group by the committed display region (player-relative when the
        // control lives inside the player frame) instead of the raw viewport
        // `zone`, so an entry no longer jumps to "顶部" after a swipe.
        return candidateRegion(candidate) === region;
      }),
    })).filter(group => group.members.length);
    const signature = JSON.stringify({
      opacity: state.opacity,
      opacityOpen: state.groupOpen.opacity !== false,
      candidates: grouped.map(group => ({
        region: group.region,
        open: state.groupOpen[group.region] !== false,
        members: group.members.map(candidate => ({
          id: candidate.id,
          hidden: Boolean(candidate.hidden),
          matched: candidate.match?.rule?.id || '',
          kind: candidate.fingerprint.controlKind || '',
          icon: candidate.fingerprint.icon || '',
        })),
      })),
      unmatched: state.staleUnmatchedRules.length,
      pendingDynamic: state.pendingDynamicRules.length,
      promoCat: promoCatRule ? promoCatRule.id + ':' + promoCatRule.enabled + ':' + (state.promoCategoryHits || 0) : '',
    });
    count.textContent = `${candidates.length} 个候选`;
    // Do not paint a verdict that is still being re-checked: a warning that
    // clears a second later is the flicker this release removes.
    if (state.staleUnmatchedRules.length && !settlementIsPending()) {
      notice.classList.add('show');
      const pending = state.pendingDynamicRules.length
        ? `，另有 ${state.pendingDynamicRules.length} 条动态规则会在对应视频出现时自动匹配`
        : '';
      notice.querySelector('span').textContent = `${state.staleUnmatchedRules.length} 条旧规则当前未匹配${pending}。可停用旧规则或重新选择模块。`;
    } else {
      notice.classList.remove('show');
      notice.querySelector('span').textContent = '';
    }
    if (signature === state.renderSignature) return;
    state.listScrollTop = list.scrollTop;
    state.renderSignature = signature;
    list.textContent = '';
    const opacityGroup = document.createElement('section');
    opacityGroup.className = 'group';
    const opacityOpen = state.groupOpen.opacity !== false;
    const opacityTitle = document.createElement('button');
    opacityTitle.className = 'group-title';
    opacityTitle.type = 'button';
    opacityTitle.setAttribute('aria-expanded', String(opacityOpen));
    opacityTitle.innerHTML = `<span class="group-chevron">${opacityOpen ? '▾' : '▸'}</span><span>透明度调节</span>`;
    opacityTitle.addEventListener('click', () => {
      state.groupOpen.opacity = state.groupOpen.opacity === false;
      saveGroupOpen();
      renderPanel();
    });
    opacityGroup.appendChild(opacityTitle);
    const opacityBody = document.createElement('div');
    opacityBody.className = 'group-body';
    opacityBody.hidden = !opacityOpen;
    const appendOpacityControl = (kind, label) => {
      const row = document.createElement('label');
      row.className = 'opacity-row';
      const name = document.createElement('span');
      name.textContent = label;
      const range = document.createElement('input');
      range.type = 'range';
      range.min = '0';
      range.max = '100';
      range.step = '1';
      range.value = String(clampOpacity(state.opacity[kind]));
      range.setAttribute('aria-label', `${label}透明度`);
      const number = document.createElement('input');
      number.className = 'opacity-number';
      number.type = 'number';
      number.min = '0';
      number.max = '100';
      number.step = '1';
      number.inputMode = 'numeric';
      number.value = range.value;
      number.setAttribute('aria-label', `${label}透明度百分比`);
      range.addEventListener('input', () => {
        number.value = range.value;
        setOpacity(kind, range.value);
      });
      const commitNumber = () => {
        const next = clampOpacity(number.value);
        number.value = String(next);
        range.value = String(next);
        setOpacity(kind, next);
      };
      number.addEventListener('change', commitNumber);
      number.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); commitNumber(); number.blur(); }
      });
      row.append(name, range, number);
      opacityBody.appendChild(row);
    };
    appendOpacityControl('caption', '简介区');
    appendOpacityControl('right', '右侧功能区');
    opacityGroup.appendChild(opacityBody);
    list.appendChild(opacityGroup);
    if (!candidates.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = '暂未发现可管理模块。页面加载完成后可点击“重新扫描”。';
      list.appendChild(empty);
      return;
    }
    for (const { region, members } of grouped) {
      const group = document.createElement('section');
      group.className = 'group';
      const open = state.groupOpen[region] !== false;
      const title = document.createElement('button');
      title.className = 'group-title';
      title.type = 'button';
      title.setAttribute('aria-expanded', String(open));
      title.innerHTML = `<span class="group-chevron">${open ? '▾' : '▸'}</span><span>${groupLabels[region]} (${members.length})</span>`;
      group.appendChild(title);
      const body = document.createElement('div');
      body.className = 'group-body';
      body.hidden = !open;
      title.addEventListener('click', () => {
        state.groupOpen[region] = state.groupOpen[region] === false;
        saveGroupOpen();
        renderPanel();
      });
      for (const candidate of members) {
        const row = document.createElement('label');
        row.className = 'item';
        row.dataset.candidateId = candidate.id;
        const checkbox = document.createElement('input');
        checkbox.className = 'toggle';
        checkbox.type = 'checkbox';
        const isPromoRow = Boolean(candidate.promoCategory);
        const rawBoundRule = isPromoRow ? (candidate.boundRule || null) : (candidate.projectedRule || (candidate.match && candidate.match.rule ? candidate.match.rule : null));
        // Always resolve to the canonical live rule object in state.rules so toggling a
        // checkbox never mutates an orphaned duplicate object removed by compaction.
        const boundRule = rawBoundRule ? (state.rules.find(r => r.id === rawBoundRule.id) || null) : null;
        checkbox.checked = boundRule ? Boolean(boundRule.enabled) : Boolean(candidate.hidden);
        checkbox.setAttribute('aria-label', '隐藏 ' + candidate.label);
        checkbox.addEventListener('change', () => {
          if (isPromoRow) { setPromoRuleEnabled(checkbox.checked); return; }
          if (boundRule) setSavedRuleEnabledDirect(boundRule.id, checkbox.checked);
          else toggleCandidate(candidate, checkbox.checked);
        });
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = candidate.label;
        const meta = document.createElement('span');
        meta.className = 'meta';
        if (isPromoRow) {
          meta.textContent = checkbox.checked
            ? ('持续隐藏中' + (state.promoCategoryHits ? ' · 已隐藏 ' + state.promoCategoryHits + ' 个' : ' · 当前未挂载广告'))
            : '勾选后持续隐藏所有视频挂载广告';
        } else if (candidate.projectedRule) {
          meta.textContent = boundRule.enabled
            ? (hiddenRuleIds.has(boundRule.id) ? '已启用隐藏 · 当前已生效' : '已启用隐藏 · 当前未命中（持续生效）')
            : '规则未启用（勾选即可隐藏）';
        } else {
          const confidence = candidate.match ? Math.round(candidate.match.score * 100) : 0;
          const rect = candidate.element.getBoundingClientRect();
          const width = Math.round(rect.width || candidate.fingerprint.width || 0);
          const height = Math.round(rect.height || candidate.fingerprint.height || 0);
          meta.textContent = width + '×' + height + (confidence ? ' · 匹配 ' + confidence + '%' : '');
        }
        name.appendChild(meta);
        row.append(checkbox, name);
        if (!candidate.projectedRule) {
          row.addEventListener('mouseenter', () => highlightCandidate(candidate));
          row.addEventListener('mouseleave', clearHighlight);
        }
        body.appendChild(row);
      }
      group.appendChild(body);
      list.appendChild(group);
    }
    list.scrollTop = Math.min(state.listScrollTop, Math.max(0, list.scrollHeight - list.clientHeight));
  }

  function highlightCandidate(candidate) {
    const picker = state.shadow?.querySelector('.picker');
    if (!picker || !candidate.element.isConnected) return;
    const rect = candidate.element.getBoundingClientRect();
    Object.assign(picker.style, { display: 'block', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  }

  function clearHighlight() {
    const picker = state.shadow?.querySelector('.picker');
    if (picker && !state.picker) picker.style.display = 'none';
  }

  function installHiddenStyle() {
    if (document.querySelector(`style[${UI_ATTR}="hidden-style"]`)) return;
    const style = document.createElement('style');
    style.setAttribute(UI_ATTR, 'hidden-style');
    style.textContent = `[${HIDDEN_ATTR}] { display: none !important; }`;
    (document.head || document.documentElement).appendChild(style);
  }

  function installOpacityStyle() {
    if (state.opacityStyle && state.opacityStyle.isConnected) return state.opacityStyle;
    const existing = document.querySelector('style[' + UI_ATTR + '="opacity-style"]');
    if (existing) { state.opacityStyle = existing; return existing; }
    const style = document.createElement('style');
    style.setAttribute(UI_ATTR, 'opacity-style');
    style.textContent = '';
    (document.head || document.documentElement).appendChild(style);
    state.opacityStyle = style;
    return style;
  }

  function boot() {
    startRightRuleEnforcer();
    // Preserve legacy selections in the current schema before the first scan.
    saveRules();
    installHiddenStyle();
    installOpacityStyle();
    updateOpacityStyle();
    recoverManagedNodes();
    createUI();
    previewShowAll = false;
    if (restoreSnapshot) saveRestoreSnapshot(null);
    syncRestoreButtonUI();
    const ready = () => { startWatchers(); scheduleInitialApply(); };
    if (document.body) ready();
    else new MutationObserver((_, observer) => { if (document.body) { observer.disconnect(); ready(); } }).observe(document.documentElement, { childList: true });
  }


  function pauseManagedHidesForMasterOff() {
    recoverManagedNodes();
    for (const el of document.querySelectorAll('[' + HIDDEN_ATTR + ']')) el.removeAttribute(HIDDEN_ATTR);
    try { syncPromoCategoryEngine(); } catch (_) {}
  }

  function keepInViewport() {
    const vw = window.innerWidth || 1, vh = window.innerHeight || 1;
    for (const kind of ['ball', 'panel']) {
      const el = state.shadow && state.shadow.querySelector(kind === 'ball' ? '.ball' : '.panel');
      if (!el || !el.isConnected) continue;
      if (kind === 'panel' && !el.classList.contains('open')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const curLeft = Number.isFinite(parseFloat(el.style.left)) ? parseFloat(el.style.left) : rect.left;
      const curTop = Number.isFinite(parseFloat(el.style.top)) ? parseFloat(el.style.top) : rect.top;
      const newLeft = Math.max(6, Math.min(Math.max(6, vw - rect.width - 6), curLeft));
      const newTop = Math.max(6, Math.min(Math.max(6, vh - rect.height - 6), curTop));
      if (Math.abs(newLeft - curLeft) > 1 || Math.abs(newTop - curTop) > 1) {
        el.style.left = newLeft + 'px';
        el.style.top = newTop + 'px';
        el.style.right = 'auto';
        state.uiPosition[kind] = { left: newLeft, top: newTop };
        saveUiPosition();
      }
    }
  }

  function stop() {
    try { if (state.watcherAbort) state.watcherAbort.abort(); } catch (_) {}
    try { if (state.unsubNav) { state.unsubNav(); state.unsubNav = null; } } catch (_) {}
    try { state.observer && state.observer.disconnect(); } catch (_) {}
    state.observer = null; sharedObserverObserving = false; state.observerActive = false;
    try { state.resizeObserver && state.resizeObserver.disconnect(); } catch (_) {}
    for (const id of state.watcherIntervals || []) clearInterval(id);
    state.watcherIntervals = [];
    clearInterval(anonSweepTimer); anonSweepTimer = 0;
    clearInterval(promoCatTimer); promoCatTimer = 0;
    clearTimeout(promoSweepTimer); promoSweepTimer = 0;
    clearTimeout(state.scanTimer); clearTimeout(state.scanDeadlineTimer);
    clearTimeout(state.routeFullCatchupTimer);
    cancelDeferredDynamicScan();
  }

  return {
    boot,
    stop,
    getActiveVideoElement() {
      const rec = visibleVideoRects().find(video => video.active);
      return rec && rec.element && rec.element.isConnected ? rec.element : null;
    },
    getPanelMountPoint() {
      const shadow = state.shadow;
      const panel = shadow && shadow.querySelector('.panel');
      const list = shadow && shadow.querySelector('.list');
      return panel && list ? { panel, beforeNode: list } : null;
    },
    scheduleScan,
    getShadowRoot: () => state.shadow,
    setMasterHide(on) {
      masterHideEnabled = !!on;
      if (!masterHideEnabled) pauseManagedHidesForMasterOff();
      try { syncPureCssEngine(); } catch (_) {}
      try { syncPromoCategoryEngine(); } catch (_) {}
      if (masterHideEnabled) scheduleScan(0, 'full');
    },
    getMasterHide: () => masterHideEnabled,
    setMasterOpacity(on) {
      masterOpacityEnabled = !!on;
      updateOpacityStyle();
    },
    getMasterOpacity: () => masterOpacityEnabled,
    getOpacityValues: () => ({ caption: state.opacity.caption, right: state.opacity.right }),
    keepInViewport,
    syncRestoreButtonUI,
    showFloatingWindow(openPanel) {
      saveUiHidden(false);
      createUI();
      if (openPanel) {
        const panel = state.shadow && state.shadow.querySelector('.panel');
        if (panel) {
          state.panelOpen = true;
          panel.classList.add('open');
        }
        scheduleScan(0, 'full');
      } else {
        scheduleScan(0);
      }
    }
  };
})();

        const OptimizerModule = (function () {

    'use strict';

    // 优先使用页面上下文 window（保持 @grant none 时直接可达 window.__STORE__）
    const pageWindow = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;

    // =========================================================================
    // 直播功能配置
    // =========================================================================
    const DEFAULT_LIVE_QUALITY_ORDER = ['origin', 'fhd', 'uhd', 'hd', 'sd', 'ld', 'ao'];
    function liveQualityTextRank(text) {
        if (text.includes('原画')) return 6;
        if (text.includes('1440P') || text.toLowerCase().includes('2k')) return 5;
        if (text.includes('蓝光') || text.includes('4K')) return 4;
        if (text.includes('超清')) return 3;
        if (text.includes('高清')) return 2;
        if (text.includes('标清')) return 1;
        return 0;
    }
    function pickBestLiveQuality(qualities, failedSet, preferOrder) {
        const avail = (qualities || []).filter(q => q && q !== 'auto' && q !== 'abr_auto' && !failedSet.has(q));
        for (const key of preferOrder) {
            if (avail.includes(key)) return key;
        }
        avail.sort((a, b) => (LIVE_QUALITY_RANK[b] || 0) - (LIVE_QUALITY_RANK[a] || 0));
        return avail[0] || null;
    }
    function findBestLiveQualityOption(rootEl, rankFn) {
        if (!rootEl || typeof rootEl.querySelector !== 'function') return null;
        const container = rootEl.querySelector('[data-e2e="quality-selector"]');
        if (!container || !container.children.length) return null;
        const btn = rootEl.querySelector('[data-e2e="quality"]');
        const btnText = (btn && btn.textContent || '').trim();
        const items = Array.from(container.children).map(el => {
            const label = (el.textContent || '').trim();
            const tips = el.firstElementChild;
            const hasBadge = !!(tips && tips.children.length > 1);
            return { el, label, hasBadge };
        }).filter(it => it.label && !it.label.startsWith('自动') && !it.hasBadge);
        if (!items.length) return null;
        items.sort((a, b) => rankFn(b.label) - rankFn(a.label));
        const best = items[0];
        const alreadyCurrent = !!(btnText && (btnText === best.label || (best.label.startsWith(btnText) && !btnText.includes('自动'))));
        return { label: best.label, el: best.el, alreadyCurrent };
    }

    const LIVE_CONFIG = {
        autoQuality: true,            // 功能1：直播间自动切换最高画质
        preferQualityOrder: DEFAULT_LIVE_QUALITY_ORDER, // 官方等级：原画 > 1440P > 蓝光 > 超清 > 高清 > 标清
        respectManualQuality: true,   // 用户在菜单手动选画质后，当前直播间不再强行覆盖
        closeGiftDanmaku: true,       // 功能2：默认关闭「送礼信息」和「福袋口令」（弹幕口令）
        blockGiftEffect: true,        // 功能3：默认开启「屏蔽礼物特效」
        respectGiftEffectManual: true,// 用户手动改礼物特效开关后不再强制改回
        blockIdlePause: true,         // 功能4：屏蔽「长时间无操作，已暂停播放」提示与暂停逻辑
        debugLog: false
    };

    const VOD_CONFIG = {
        autoQuality: true,            // 点播自动最高画质
        debugLog: false               // 默认不输出画质调试日志
    };

    function liveLog(msg) {
        if (LIVE_CONFIG.debugLog) console.log(`[抖音直播优化] ${msg}`);
    }

    // 官方直播画质等级表（来自客户端模块 965784 的枚举 {ao:0, ld:1, sd:2, hd:3, uhd:4, fhd:5, origin:6}）
    const LIVE_QUALITY_RANK = { origin: 6, fhd: 5, uhd: 4, hd: 3, sd: 2, ld: 1, ao: 0 };
    const LIVE_QUALITY_LABELS = {
        origin: '原画', fhd: '1440P', uhd: '蓝光', hd: '超清', sd: '高清', ld: '标清', ao: '标清', auto: '自动'
    };

    // 通过官方 webpack chunk 获取 React fiber props（用于不破坏状态的前提下读取开关 checked）
    function getReactProps(el) {
        if (!el) return null;
        try {
            const key = Object.keys(el).find(k => k.startsWith('__reactProps$'));
            return key ? el[key] : null;
        } catch (_) {
            return null;
        }
    }

    function getStore() {
        return pageWindow.__STORE__ || window.__STORE__ || null;
    }

    function getLiveIds() {
        const store = getStore();
        const roomInfo = store && store.roomStore && store.roomStore.roomInfo;
        const roomId = roomInfo && (roomInfo.roomId || roomInfo.id_str) || '';
        const odin = store && store.userStore && store.userStore.odin;
        const uid = odin && odin.user_unique_id || '';
        return { roomId: String(roomId || ''), uid: String(uid || ''), rawRoomId: roomInfo && roomInfo.roomId };
    }

    // =========================================================================
    // 功能1：直播间自动切换最高画质
    // Hook 点：
    //   A. StreamPlugin（player.getPlugin('liveStream')）：
    //      getQualityInfo() -> { qualities, manulQuality, isAbrOpen, realCurrentQuality }
    //      handleChangeQuality(key, cb)、switchAbr(false)（官方模块 4108 / 692581）
    //      持久化：localStorage['webcast_local_quality'] + Cookie webcast_local_quality
    //              + Cookie live_local_quality（官方模块 306095 / 19234）
    //   B. DOM 兜底：data-e2e="quality" / data-e2e="quality-selector"（官方 QualitySwitchPluginV2）
    // =========================================================================
    function initLiveQuality(getCurrentRoomKey) {
        if (!LIVE_CONFIG.autoQuality) return () => {};

        let disposed = false;
        let manualOverrideRoom = null;      // 记录用户手动选择的房间
        let internalClick = false;          // 标记脚本自身触发的 DOM click
        let lastAttemptAt = 0;
        const failedQualities = new Set();  // 本房间内切换失败/不支持的档位，自动降档尝试次高
        let currentRoomTracked = '';

        // 监听用户在画质菜单上的真实点击，避免与用户意图“拔河”
        const onDocClick = (e) => {
            if (internalClick || !LIVE_CONFIG.respectManualQuality) return;
            if (e.target && e.target.closest && e.target.closest('[data-e2e="quality-selector"]')) {
                manualOverrideRoom = getCurrentRoomKey();
                liveLog('检测到用户手动选择画质，本房间暂停自动画质干预');
            }
        };
        document.addEventListener('click', onDocClick, true);

        function persistQualityPreference(key) {
            try {
                localStorage.setItem('webcast_local_quality', key);
                document.cookie = `webcast_local_quality=${encodeURIComponent(key)}; domain=.douyin.com; path=/`;
                const end = new Date();
                end.setHours(23, 59, 59, 0);
                document.cookie = `live_local_quality=${encodeURIComponent(key)}; expires=${end.toUTCString()}; path=/; domain=.douyin.com`;
            } catch (err) {
                liveLog('持久化画质偏好失败：' + err.message);
            }
        }

        function getPluginAndInfo() {
            const store = getStore();
            const player = store && store.playerStore && store.playerStore.playerInstance;
            if (!player || typeof player.getPlugin !== 'function') return null;
            const plugin = player.getPlugin('liveStream');
            if (!plugin || typeof plugin.getQualityInfo !== 'function') return null;
            let info = null;
            try { info = plugin.getQualityInfo(); } catch (_) {}
            return { player, plugin, info: info || {} };
        }

        // DOM 兜底切换：菜单收起时 class 为 display:none，但直接 .click() 子节点依然会触发 React onClick
        function tryDomSwitch() {
            if (!isLiveRouteOnly()) return false;
            const rankRoom = (text) => {
                const base = liveQualityTextRank(text);
                if (base) return base;
                const m = text.match(/\d+/);
                return m ? 0.5 + Math.min(Number(m[0]), 5000) / 100000 : 0;
            };
            const opt = findBestLiveQualityOption(document, rankRoom);
            if (!opt) return false;
            if (opt.alreadyCurrent) return true;
            internalClick = true;
            try {
                opt.el.click();
                persistQualityPreferenceByLabel(opt.label);
                liveLog(`（DOM 兜底）已切换至画质：${opt.label}`);
                return true;
            } finally {
                internalClick = false;
            }
        }

        function persistQualityPreferenceByLabel(label) {
            const entry = Object.entries(LIVE_QUALITY_LABELS).find(([, v]) => v === label);
            if (entry) persistQualityPreference(entry[0]);
        }

        function checkAndUpgrade() {
            if (disposed) return;
            const roomKey = getCurrentRoomKey();
            if (roomKey !== currentRoomTracked) {
                currentRoomTracked = roomKey;
                failedQualities.clear(); // 新房间清空上一房间失败档位记录，立即重新尝试最优档
                lastAttemptAt = 0;
            }
            if (manualOverrideRoom === roomKey) return;

            const now = Date.now();
            // 每次切流后有 6 秒冷却，避免与官方降级/重试机制打架
            if (now - lastAttemptAt < 6000) return;

            const apiObj = getPluginAndInfo();
            if (apiObj && apiObj.info && Array.isArray(apiObj.info.qualities) && apiObj.info.qualities.length) {
                const { plugin, info } = apiObj;
                const bestKey = pickBestLiveQuality(info.qualities, failedQualities, LIVE_CONFIG.preferQualityOrder);
                if (!bestKey) return;

                const isAbrOpen = !!info.isAbrOpen;
                const currentKey = info.manulQuality || null;
                const curRank = currentKey ? (LIVE_QUALITY_RANK[currentKey] || 0) : 0;
                const bestRank = LIVE_QUALITY_RANK[bestKey] || 0;

                // 已经手动处在目标档位且未开自动 ABR 时无需操作
                if (!isAbrOpen && currentKey === bestKey) return;
                // 当前手动档位已不低于目标（如未来新增更高档位映射缺失）不处理
                if (!isAbrOpen && currentKey && curRank > bestRank) return;
                // 首次切流尚未完成：若当前真实档位已等于目标且 ABR 关闭，跳过
                const realKey = info.realCurrentQuality;
                if (!isAbrOpen && !currentKey && realKey === bestKey) return;

                lastAttemptAt = now;
                try {
                    plugin.handleChangeQuality(bestKey, (res) => {
                        if (res && res.success === false && !res.sameQuality) {
                            failedQualities.add(bestKey);
                            lastAttemptAt = 0;
                            liveLog(`画质 ${bestKey} 切换失败，稍后尝试次高档位`);
                        }
                    });
                    // 官方 handleChangeQuality 内部已 setState({ manulQuality, isAbrOpen: false })，
                    // 显式调用 switchAbr(false) 兼容部分旧版实现。
                    if (typeof plugin.switchAbr === 'function') plugin.switchAbr(false);
                    persistQualityPreference(bestKey);
                    liveLog(`请求切换直播画质至 ${LIVE_QUALITY_LABELS[bestKey] || bestKey} (${bestKey})`);
                } catch (err) {
                    liveLog('调用播放器画质接口异常，尝试 DOM 兜底：' + err.message);
                    lastAttemptAt = now;
                    tryDomSwitch();
                }
                return;
            }

            // 播放器插件尚未就绪时走 DOM 兜底（btn 为“自动/高清/标清”等均可尝试，tryDomSwitch 内部判断已达标则跳过）
            if (now - lastAttemptAt >= 8000) {
                const btn = document.querySelector('[data-e2e="quality"]');
                if (btn && btn.textContent.trim()) {
                    lastAttemptAt = now;
                    tryDomSwitch();
                }
            }
        }

        const timer = setInterval(checkAndUpgrade, 2000);
        let visTimer = 0;
        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                clearTimeout(visTimer);
                visTimer = setTimeout(checkAndUpgrade, 1000);
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        checkAndUpgrade();
        return () => {
            disposed = true;
            clearInterval(timer);
            clearTimeout(visTimer);
            document.removeEventListener('click', onDocClick, true);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }

    // =========================================================================
    // 功能2：默认关闭「送礼信息」和「福袋口令」（弹幕口令）
    // Hook 点：
    //   官方模块 960604 的 nE(type, roomId, uid, abFlag) / Dk(type, val, roomId, uid)
    //   存储：localStorage['DanmaSetting_GiftAndPackage']，24h expired 过期机制
    //         兼容键名 `${uid}_${roomId}` 与 abFlag 分支的 `${uid}`；兜底 danmakuConfig
    //   生效原理：DanmakuPlugin / CanvasDanmakuPlugin 在每条弹幕/礼物/口令消息到达时实时调 nE 读取，
    //            因此写存储即时生效，无需悬停展开面板、零 UI 闪烁；下次打开面板开关也自动显示关闭。
    // =========================================================================
    function initLiveDanmakuFilter(getCurrentRoomKey) {
        if (!LIVE_CONFIG.closeGiftDanmaku) return () => {};
        let lastAppliedRoom = '';
        let userOverrideKeys = new Set();

        // 若用户自己点击了这两个开关（通过面板），尊重用户选择
        const onDocClick = (e) => {
            const target = e.target;
            if (!target || !target.closest) return;
            const row = target.closest('div');
            if (!row) return;
            const span = row.querySelector('span');
            if (span && (span.textContent === '送礼信息' || span.textContent === '福袋口令')) {
                // 标记当前房间用户已手动改过，本轮不再自动覆盖
                userOverrideKeys.add(getCurrentRoomKey() + ':' + span.textContent);
            }
        };
        document.addEventListener('click', onDocClick, true);

        let activeIdentity = '';

        function apply() {
            const { roomId, uid } = getLiveIds();
            const urlKey = getCurrentRoomKey();
            // 以真实内部 roomId 作为房间唯一标识：即使弹层/SPA 切房 URL 不变也能识别新房间
            const identity = roomId ? 'id:' + roomId : (urlKey ? 'url:' + urlKey : '');
            if (!identity) return false;
            if (identity !== activeIdentity) {
                activeIdentity = identity;
                userOverrideKeys.clear();
            }
            // 当前房间已成功写入则不再重复覆盖用户后续的手动开关
            if (lastAppliedRoom === identity) return true;

            const canWriteRoomKeys = !!(roomId && uid);
            try {
                if (canWriteRoomKeys) {
                    const raw = localStorage.getItem('DanmaSetting_GiftAndPackage');
                    const storeObj = (raw ? JSON.parse(raw) : null) || {};
                    const keysToWrite = [];
                    if (!userOverrideKeys.has(identity + ':送礼信息') && !userOverrideKeys.has(identity + ':福袋口令')) {
                        keysToWrite.push(`${uid}_${roomId}`, `${uid}`);
                    }
                    for (const k of keysToWrite) {
                        storeObj[k] = Object.assign({}, storeObj[k] || {}, {
                            expired: Date.now() + 864e5,
                            giftOn: false,
                            packageOn: false
                        });
                    }
                    if (keysToWrite.length) {
                        localStorage.setItem('DanmaSetting_GiftAndPackage', JSON.stringify(storeObj));
                    }
                }

                // 兜底全局 danmakuConfig（无 roomId/uid 时官方读取此键）
                if (!userOverrideKeys.has(identity + ':送礼信息')) {
                    const rawCfg = localStorage.getItem('danmakuConfig');
                    const cfg = (rawCfg ? JSON.parse(rawCfg) : null) || { opacity: 80, area: 3, fontSize: 1, speed: 1 };
                    cfg.giftOn = false;
                    cfg.packageOn = false;
                    localStorage.setItem('danmakuConfig', JSON.stringify(cfg));
                }

                syncOpenDanmakuPanelSwitches(identity);

                // 只有拿到 roomId+uid 真正写入房间级键后才锁定本房间；仅兜底配置时下一轮继续补齐房间级键
                if (canWriteRoomKeys) lastAppliedRoom = identity;
                return true;
            } catch (err) {
                liveLog('写入弹幕过滤配置失败：' + err.message);
                return false;
            }
        }

        function syncOpenDanmakuPanelSwitches(identity) {
            const labels = ['送礼信息', '福袋口令'];
            if (!document.body) return;
            const result = document.evaluate('//span[.="送礼信息" or .="福袋口令"]', document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
            const spans = [];
            for (let i = 0; i < result.snapshotLength; i++) spans.push(result.snapshotItem(i));
            for (const span of spans) {
                if (!labels.includes(span.textContent)) continue;
                if (userOverrideKeys.has(identity + ':' + span.textContent)) continue;
                const itemRow = span.parentElement;
                if (!itemRow) continue;
                // switch 组件外层 div -> 内部开关根 div（其 __reactProps$.checked 对应开启状态）
                const wrapper = itemRow.querySelector('div');
                const switchRoot = wrapper && (wrapper.firstElementChild || wrapper);
                if (!switchRoot) continue;
                const props = getReactProps(switchRoot);
                if (props && props.checked === true) {
                    internalClickSafe(() => switchRoot.click());
                }
            }
        }

        // 持续轻量监听真实 roomId 变化：任何时刻进入新直播间都会默认应用一次弹幕过滤，
        // 同一房间已写入后不重复覆盖用户手动设置
        const roomWatchTimer = setInterval(() => { apply(); }, 2000);
        apply();

        // 每 2 小时刷新一次 24h 有效期（不覆盖用户手动开启的项）
        const refreshTimer = setInterval(() => {
            const { roomId, uid } = getLiveIds();
            if (!roomId || !uid) return;
            try {
                const raw = localStorage.getItem('DanmaSetting_GiftAndPackage');
                const obj = (raw ? JSON.parse(raw) : null) || {};
                for (const k of [`${uid}_${roomId}`, `${uid}`]) {
                    const item = obj[k];
                    if (item && item.giftOn === false && item.packageOn === false) {
                        item.expired = Date.now() + 864e5;
                    }
                }
                localStorage.setItem('DanmaSetting_GiftAndPackage', JSON.stringify(obj));
            } catch (_) {}
        }, 2 * 3600 * 1000);
        return () => {
            clearInterval(roomWatchTimer);
            clearInterval(refreshTimer);
            document.removeEventListener('click', onDocClick, true);
        };
    }

    function internalClickSafe(fn) {
        try { fn(); } catch (_) {}
    }

    // =========================================================================
    // 功能3：默认开启「屏蔽礼物特效」
    // 语义验证（官方 EffectSwitchPlugin 模块 737157）：
    //   switch checked = !effectSwitchStatus
    //   开关为红（屏蔽中） <=> giftStore.effectSwitchStatus === false
    //   官方点击会调 giftStore.setEffectSwitchStatus(false) 并写 localStorage['june_effect_switch'] = 'false'
    //   注意：仅写 localStorage 不会生效，因为 GiftStore 构造函数默认 effectSwitchStatus = true 且不读该键。
    // =========================================================================
    function initLiveGiftEffectBlock(getCurrentRoomKey) {
        if (!LIVE_CONFIG.blockGiftEffect) return () => {};
        let disposed = false;
        let userToggled = false;
        let lastRoom = '';
        let applyingViaDom = false;
        const domTimers = new Set();
        const domDelay = ms => new Promise(resolve => { const id = setTimeout(() => { domTimers.delete(id); resolve(); }, ms); domTimers.add(id); });

        const onDocClick = (e) => {
            if (applyingViaDom || !LIVE_CONFIG.respectGiftEffectManual) return;
            if (e.target && e.target.closest && e.target.closest('[data-e2e="effect-switch"]')) {
                userToggled = true;
                liveLog('检测到用户手动操作礼物特效开关，后续不再强制覆盖');
            }
        };
        document.addEventListener('click', onDocClick, true);

        function applyViaStore() {
            const store = getStore();
            const giftStore = store && store.giftStore;
            if (!giftStore || typeof giftStore.setEffectSwitchStatus !== 'function') return false;
            if (giftStore.effectSwitchStatus !== false) {
                giftStore.setEffectSwitchStatus(false);
                try { localStorage.setItem('june_effect_switch', 'false'); } catch (_) {}
                liveLog('已通过 giftStore.setEffectSwitchStatus(false) 开启「屏蔽礼物特效」');
            }
            return giftStore.effectSwitchStatus === false;
        }

        // DOM 兜底：悬停打开礼物设置面板（官方 delayShow 为 300ms），读取开关状态并点击
        async function applyViaDom() {
            if (applyingViaDom) return;
            applyingViaDom = true;
            const giftBtn = document.querySelector('[data-e2e="gift-setting"]');
            if (!giftBtn) { applyingViaDom = false; return false; }
            const container = giftBtn.parentElement || giftBtn;
            try {
                container.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
                container.dispatchEvent(new MouseEvent('mouseenter'));
                await domDelay(420);
                if (disposed) return false;

                const wrap = document.querySelector('[data-e2e="effect-switch"]');
                const switchRoot = wrap && (wrap.firstElementChild || wrap);
                if (switchRoot) {
                    const props = getReactProps(switchRoot);
                    // checked 为 true 代表「屏蔽礼物特效」已开启
                    const isOn = props ? props.checked === true : null;
                    if (!disposed && (isOn === false || isOn === null)) {
                        // 无 props 可读时仅在非严格确认下点击一次
                        switchRoot.click();
                        try { localStorage.setItem('june_effect_switch', 'false'); } catch (_) {}
                        liveLog('（DOM 兜底）已点击开启「屏蔽礼物特效」');
                    }
                }
            } finally {
                // 关闭悬停面板，避免一直挂在屏幕上（官方 delayDisappear 为 200ms）
                container.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
                container.dispatchEvent(new MouseEvent('mouseleave'));
                domDelay(400).then(() => { applyingViaDom = false; });
                if (disposed) applyingViaDom = false;
            }
            return true;
        }

        let domFallbackTries = 0;
        const timer = setInterval(async () => {
            if (disposed) { clearInterval(timer); return; }
            const ids = getLiveIds();
            const roomIdentity = ids.roomId || getCurrentRoomKey();
            if (roomIdentity !== lastRoom) { lastRoom = roomIdentity; userToggled = false; domFallbackTries = 0; }
            if (userToggled) return;

            if (!applyViaStore() && domFallbackTries < 5) {
                if (!disposed && document.querySelector('[data-e2e="gift-setting"]')) {
                    domFallbackTries += 1;
                    await applyViaDom();
                }
            }
        }, 2500);
        return () => {
            disposed = true;
            clearInterval(timer);
            for (const id of domTimers) clearTimeout(id);
            domTimers.clear();
            applyingViaDom = false;
            document.removeEventListener('click', onDocClick, true);
        };
    }

    // =========================================================================
    // 功能4：屏蔽「长时间无操作，已暂停播放」提示与暂停逻辑
    // 源码机制（PausePop 模块）：
    //   - 监听 document 的 mousemove/click/keydown/wheel/visibilitychange 重置定时器
    //   - 后台标签页（visibilityState !== 'visible'）超时后调 em()：
    //       player.pause() + message.pause()（连弹幕消息流一起停）+ roomStore.setPausePop(true)
    //       + <E> 挂载时设置 PlayerShortcutConf 锁定快捷键
    //   - 官方屏蔽条件 eb()：Cookie['LivePausePop'] 解析出的 closeNum >= 2 时直接返回 false，彻底不触发！
    //   - 注意官方 setItem/getItem/el 存在双层 URI 编码（已用 Node 按原函数模拟验证通过）
    //   - 看门狗兜底：万一弹窗仍出现，直接点击官方「继续播放」按钮（内部走 ev()，恢复 play、重启 message、
    //     setPausePop(false)、释放快捷键锁并卸载弹窗），比手动 video.play() 干净彻底。
    // =========================================================================
    function initLiveIdlePauseBlock() {
        if (!LIVE_CONFIG.blockIdlePause) return () => {};
        const priorCookieMatch = document.cookie.match(/(?:^|;\s*)LivePausePop=([^;]*)/);
        const priorCookieValue = priorCookieMatch ? priorCookieMatch[1] : null;
        const HIDE_ATTR = 'data-dac-idle-pop-hide';
        const hiddenPopups = new Set();
        let hideStyle = document.querySelector('style[data-dac-ui="idle-pop-style"]');
        if (!hideStyle) {
            hideStyle = document.createElement('style');
            hideStyle.setAttribute('data-dac-ui', 'idle-pop-style');
            hideStyle.textContent = '[' + HIDE_ATTR + '] { display: none !important; }';
            (document.head || document.documentElement).appendChild(hideStyle);
        }

        function writePausePopCookie() {
            try {
                let existing = {};
                const match = document.cookie.match(/(?:^|;\s*)LivePausePop=([^;]*)/);
                if (match) {
                    try {
                        const once = decodeURIComponent(match[1]);
                        const parsed = JSON.parse(once);
                        const innerStr = typeof parsed === 'string' ? parsed : once;
                        const obj = JSON.parse(decodeURIComponent(innerStr));
                        if (obj && typeof obj === 'object') existing = obj;
                    } catch (_) {}
                }
                existing.closeNum = 2;
                existing.lastTimer = Date.now();
                const value = encodeURIComponent(JSON.stringify(encodeURIComponent(JSON.stringify(existing))));
                document.cookie = 'LivePausePop=' + value + '; max-age=31536000; path=/; domain=.douyin.com';
            } catch (err) {
                liveLog('写入 LivePausePop Cookie 失败：' + err.message);
            }
        }

        function findPopupAnchor() {
            if (!document.body) return null;
            // Single native XPath pass instead of two full-document XPath scans
            const r = document.evaluate('(//div[normalize-space(text())="继续播放"] | //div[contains(text(),"长时间无操作") and contains(text(),"暂停播放")])[1]', document.body, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
            return r.singleNodeValue || null;
        }

        function findBoundedPopupCard(anchor) {
            // Only accept a compact popup card itself; never blindly hide a 4th-level page ancestor.
            let node = anchor;
            for (let depth = 0; node && node !== document.body && depth < 6; depth++, node = node.parentElement) {
                const r = node.getBoundingClientRect();
                if (r.width >= 180 && r.width <= 720 && r.height >= 60 && r.height <= 420 && !node.querySelector('video')) {
                    const st = getComputedStyle(node);
                    const positioned = st.position === 'fixed' || st.position === 'absolute';
                    const hasDialogRole = node.getAttribute('role') === 'dialog';
                    const text = node.textContent || '';
                    const hasHint = text.includes('长时间无操作') || text.includes('继续播放');
                    if ((positioned || hasDialogRole) && hasHint && (text.includes('继续播放') || text.includes('长时间无操作'))) {
                        if (hasHint) return node;
                    }
                }
            }
            return null;
        }

        function watchdog() {
            const store = getStore();
            if (store && store.roomStore && store.roomStore.pausePop === true && store.roomStore.setPausePop) {
                try { store.roomStore.setPausePop(false); } catch (_) {}
            }
            const anchor = findPopupAnchor();
            if (!anchor || !anchor.isConnected) return;
            const btn = anchor.matches && anchor.matches('div') && anchor.textContent.trim() === '继续播放' ? anchor : document.evaluate('.//div[normalize-space(text())="继续播放"]', anchor, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
            const card = findBoundedPopupCard(anchor);
            if (card) {
                const alreadyHidden = card.hasAttribute(HIDE_ATTR);
                if (!alreadyHidden) {
                    card.setAttribute(HIDE_ATTR, '1');
                    hiddenPopups.add(card);
                }
                // Click official continue button once to run official ev() recovery; do not spam click a hidden card.
                if (!alreadyHidden && btn) {
                    internalClickSafe(() => btn.click());
                    liveLog('拦截到无操作暂停弹窗，已自动触发官方「继续播放」恢复播放与消息流');
                }
            } else if (btn) {
                internalClickSafe(() => btn.click());
                liveLog('拦截到无操作暂停提示，已通过官方按钮恢复播放');
            }
        }

        writePausePopCookie();
        const cookieTimer = setInterval(writePausePopCookie, 10 * 60 * 1000);
        const watchTimer = setInterval(watchdog, 1000);
        return () => {
            clearInterval(cookieTimer);
            clearInterval(watchTimer);
            for (const el of hiddenPopups) { try { if (el.isConnected) el.removeAttribute(HIDE_ATTR); } catch (_) {} }
            hiddenPopups.clear();
            for (const el of document.querySelectorAll('[' + HIDE_ATTR + ']')) { try { el.removeAttribute(HIDE_ATTR); } catch (_) {} }
            try { if (hideStyle && hideStyle.isConnected) hideStyle.remove(); } catch (_) {}
            try {
                if (priorCookieValue !== null) {
                    document.cookie = 'LivePausePop=' + priorCookieValue + '; max-age=31536000; path=/; domain=.douyin.com';
                } else {
                    document.cookie = 'LivePausePop=; max-age=0; path=/; domain=.douyin.com';
                }
            } catch (_) {}
        };
    }

    // =========================================================================
    // 直播间入口（SPA 切换直播间时通过 pathname/web_rid 检测房间变化）
    // =========================================================================
    // =========================================================================
    // 点播（www.douyin.com）自动最高画质：基于已登录态初始化
    // 修复点：1. 排除根布局全局 uuu_265.mp4 占位 <video>，按真实可见播放器视频识别新视频；
    //         2. 过滤登录即享(.loginV2)档位与自动/智能档位，优先解析 1080P/4K 标签；
    //         3. 点击后轮询校验按钮文本/.item.selected 是否真切换成功，失败自动尝试次一档；
    //         4. 所有定时器/监听/history 补丁均可清理，支持登录态变化时干净重做。
    // =========================================================================
    function initVodPage() {
        let disposed = false;
        let currentBest = 0;          // 当前已切换并确认的最高画质数值
        let lastVideoId = null;       // 上一个视频的唯一标识
        let lastVideoEl = null;       // 上一个视频对应的 <video> 元素
        let ignoreVideoChangeUntil = 0; // 自身切画质引起的拉流地址变化窗口
        const failedValues = new Set(); // 当前视频下切换未生效的画质档位
        let upgrading = false;
        const timers = new Set();
        const observers = [];         // 存放所有 MutationObserver

        function log(message) {
            if (VOD_CONFIG.debugLog) console.log(`[抖音画质] ${message}`);
        }

        function trackTimeout(fn, delay) {
            const id = setTimeout(() => {
                timers.delete(id);
                fn(); // 始终触发回调（如 Promise resolve），由回调内部自行检查 disposed
            }, delay);
            timers.add(id);
            return id;
        }

        function clearTrackedTimeout(id) {
            if (id) { clearTimeout(id); timers.delete(id); }
        }

        let checkTimer = null;

        function disconnectObservers() {
            while (observers.length > 0) {
                observers.pop().disconnect();
            }
        }

        function parseQuality(text) {
            const raw = text || '';
            const s = raw.toLowerCase();
            const pMatch = s.match(/(\d{3,4})\s*p/);
            if (pMatch) return parseInt(pMatch[1], 10);
            if (s.includes('4k')) return 4000;
            if (s.includes('2k')) return 2000;
            const match = s.match(/\d+/);
            return match ? parseInt(match[0], 10) : 0;
        }

        // 选择真实可见的播放器视频，排除全局 10x10 解锁占位视频和预创建隐藏播放器
        function findCurrentVideo() {
            if (typeof CleanerModule !== 'undefined' && CleanerModule && typeof CleanerModule.getActiveVideoElement === 'function') {
                const shared = CleanerModule.getActiveVideoElement();
                if (shared && shared.isConnected) return shared;
            }
            const isStageVisible = (v, knownRect) => {
                const r = knownRect || v.getBoundingClientRect();
                if (r.width >= 120 && r.height >= 120) return r.top < window.innerHeight && r.bottom > 0;
                const stage = v.closest('.xg-video-container, .douyin-player-video-container, .xgplayer, .douyin-player');
                const sr = stage && stage.getBoundingClientRect();
                return !!(sr && sr.width >= 120 && sr.height >= 120 && sr.top < window.innerHeight && sr.bottom > 0);
            };
            const feedActive = document.querySelector('[data-e2e="feed-active-video"] video');
            if (feedActive && isStageVisible(feedActive)) return feedActive;

            const candidates = [];
            for (const v of Array.from(document.querySelectorAll('video'))) {
                if (v.closest('[class*="PreCreatePlayer"]')) continue;
                const r = v.getBoundingClientRect();
                if (!isStageVisible(v, r)) continue;
                const w = r.width >= 120 ? r.width : (v.parentElement?.getBoundingClientRect().width || r.width);
                const h = r.height >= 120 ? r.height : (v.parentElement?.getBoundingClientRect().height || r.height);
                if (w * h >= 120 * 120 && !/uuu_265\.mp4/.test(v.src || '')) candidates.push({ v, area: w * h, hasXgId: v.hasAttribute('data-xgplayerid') });
            }
            candidates.sort((a, b) => (b.hasXgId - a.hasXgId) || (b.area - a.area));
            return candidates.length ? candidates[0].v : null;
        }

        function findClarityControl() {
            const all = Array.from(document.querySelectorAll('.xgplayer-playclarity-setting'));
            if (!all.length) return null;
            // 优先返回可见区域中的清晰度控件
            const visible = all.find(el => el.getBoundingClientRect().width >= 20);
            return visible || all[0];
        }

        async function getQualityOptions() {
            const control = findClarityControl();
            if (!control) return [];
            const panel = control.querySelector('.virtual') || document.querySelector('.xgplayer-playclarity-setting .virtual');
            if (!panel) return [];
            // .virtual 在收起时 display:none 但已预渲染子项，直接返回候选，不做无意义的菜单点击
            return Array.from(panel.querySelectorAll('.item')).filter((item) => {
                const text = item.textContent || '';
                if (text.includes('智能') || text.includes('自动') || text.toLowerCase().includes('auto')) return false;
                // 排除登录门槛标识（登录成功后官方通常不再渲染，但保留防御）
                if (item.querySelector('.loginV2') || text.includes('登录即享')) return false;
                return true;
            });
        }

        // 校验按钮标签或 selected 项是否已切到目标档位
        function readCurrentSelectedQuality() {
            const control = findClarityControl();
            if (!control) return 0;
            const btnLabel = (control.querySelector('.btn')?.textContent || '').trim();
            const selectedText = (control.querySelector('.virtual .item.selected')?.textContent || '').trim();
            const btnVal = btnLabel && !/智能|自动|登录/.test(btnLabel) ? parseQuality(btnLabel) : 0;
            const selVal = selectedText && !/智能|自动/.test(selectedText) ? parseQuality(selectedText) : 0;
            return Math.max(btnVal, selVal);
        }

        async function upgrade() {
            if (disposed || upgrading) return;
            upgrading = true;
            try {
                const items = await getQualityOptions();
                if (disposed || items.length === 0) return;

                const ranked = items
                    .map(item => ({ item, val: parseQuality(item.textContent) }))
                    .filter(entry => entry.val > 0 && !failedValues.has(entry.val))
                    .sort((a, b) => b.val - a.val);

                if (!ranked.length) return;
                // 当前非自动档且已达到可获得的最高档则不重复点
                const currentSelected = readCurrentSelectedQuality();
                if (currentSelected > 0 && currentSelected >= ranked[0].val) {
                    currentBest = currentSelected;
                    return;
                }

                // 最多尝试 2 个档位：首选失败时自动降一档重试
                let attempts = 0;
                for (const entry of ranked) {
                    if (disposed || attempts >= 2) break;
                    if (entry.val <= currentBest && currentBest > 0) break;
                    attempts += 1;
                    ignoreVideoChangeUntil = Date.now() + 6000;
                    entry.item.click();

                    // 每 250ms 轮询确认切换结果，最长 2500ms
                    let verified = false;
                    for (let t = 0; t < 10 && !disposed; t++) {
                        await new Promise(resolve => trackTimeout(resolve, 250));
                        if (disposed) break;
                        if (readCurrentSelectedQuality() >= entry.val) { verified = true; break; }
                    }
                    if (disposed) break;
                    if (verified) {
                        currentBest = entry.val;
                        log(`已确认切换至 ${entry.item.textContent.trim()} (数值=${entry.val})`);
                        break;
                    } else {
                        failedValues.add(entry.val);
                        log(`切换至 ${entry.val} 未生效，已跳过该档并尝试次一档`);
                        const idx = ranked.indexOf(entry);
                        if (idx + 1 < ranked.length) {
                            // 直接内层继续处理次一档（下一轮 for 会取到次一档，避免递归）
                            continue;
                        }
                    }
                }
            } finally {
                upgrading = false;
            }
        }

        function getCurrentVideoInfo() {
            const video = findCurrentVideo();
            if (!video) return { video: null, key: null };
            const src = video.currentSrc || video.src || video.getAttribute('src') || '';
            let workId = '';
            try { workId = new URLSearchParams(location.search).get('modal_id') || ''; } catch (_) {}
            const baseKey = src || video.getAttribute('data-xgplayerid') || 'element-only';
            return { video, key: workId ? baseKey + '#' + workId : baseKey };
        }

        function scheduleUpgrade(delay = 400) {
            if (disposed) return;
            clearTrackedTimeout(checkTimer);
            currentBest = 0;
            failedValues.clear();
            checkTimer = trackTimeout(() => {
                checkTimer = null;
                upgrade();
            }, delay);
        }

        function handlePotentialNewVideo(force = false) {
            if (disposed) return;
            const { video, key } = getCurrentVideoInfo();
            if (!video) return;
            const isNew = video !== lastVideoEl || (key !== lastVideoId && Date.now() > ignoreVideoChangeUntil);
            if (force || isNew) {
                lastVideoEl = video;
                lastVideoId = key;
                scheduleUpgrade(500);
            }
        }

        function registerObserver(target, options, callback) {
            if (!target) return;
            const observer = new MutationObserver(callback);
            observer.observe(target, options);
            observers.push(observer);
        }

        let unsubNav = null;
        let domCheckTimer = null;


        const start = () => {
            if (disposed) return;
            unsubNav = __subscribeNavigation(() => { trackTimeout(() => handlePotentialNewVideo(), 350); });
            startObservers();
            handlePotentialNewVideo(true);
        };

        function startObservers() {
            const scheduleDomCheck = () => {
                if (disposed) return;
                clearTrackedTimeout(domCheckTimer);
                domCheckTimer = trackTimeout(() => { domCheckTimer = null; handlePotentialNewVideo(); }, 400);
            };
            registerObserver(document.body, {
                childList: true,
                subtree: true
            }, scheduleDomCheck);
            // 兜底轮询 MSE/currentSrc 变化（这类变化不触发 src attribute mutation）
            const pollTimer = setInterval(() => handlePotentialNewVideo(), 1500);
            timers.add(-pollTimer); // 用负数标记 interval，统一清理
        }

        if (document.readyState === 'loading') {
            const onReady = () => { if (!disposed) start(); }
            window.addEventListener('DOMContentLoaded', onReady, { once: true });
        } else {
            start();
        }

        log('点播画质增强已启动（基于已登录状态）');
        return () => {
            disposed = true;
            disconnectObservers();
            for (const t of timers) {
                if (t < 0) clearInterval(-t);
                else clearTimeout(t);
            }
            timers.clear();
            if (unsubNav) { try { unsubNav(); } catch (_) {} unsubNav = null; }
            clearTrackedTimeout(domCheckTimer);
        };
    }


    const PLAYER_REF_KEYS = ['player', 'playerInstance', 'current', 'value', 'instance', 'videoPlayer'];

    const FEED_LIVE_QUALITY_CONFIG = {
        autoQuality: true,
        preferQualityOrder: DEFAULT_LIVE_QUALITY_ORDER,
        debugLog: false
    };

    function initFeedLiveQuality() {
        if (!FEED_LIVE_QUALITY_CONFIG.autoQuality) return () => {};
        let disposed = false;
        const stateByVideo = new WeakMap();
        const pluginCache = new WeakMap();
        const activeVideos = new Set();
        const timers = new Set();
        let cachedRegistry = null;
        let lastRegistrySearchAt = 0;
        let unsubscribeNav = null;
        let internalDomClick = false;

        function flog(msg) { if (FEED_LIVE_QUALITY_CONFIG.debugLog) liveLog('[推荐直播画质] ' + msg); }

        function isNonLiveRoute() {
            try { if (typeof __isLiveRoutePath === 'function') return !__isLiveRoutePath(); } catch (_) {}
            try { return location.hostname !== 'live.douyin.com' && !location.pathname.startsWith('/root/live') && !location.pathname.startsWith('/live/'); } catch (_) { return true; }
        }

        function trackTimeout(fn, ms) {
            const t = setTimeout(() => { timers.delete(t); if (!disposed) fn(); }, ms);
            timers.add(t);
        }

        function baseStreamKey(url) {
            const s = String(url || '');
            try { return s.split('?')[0].replace(/_(origin|fhd|uhd|hd|sd|ld|ao)(?=\.|\/|$)/gi, '_Q'); } catch (_) { return s; }
        }

        function stateOf(v) {
            let st = stateByVideo.get(v);
            if (!st) {
                st = { failed: new Set(), lastAttemptAt: 0, backoffUntil: 0, manualOverride: false, giveUp: false, targetKey: '', expectedQuality: '', escalateCount: 0, streamBase: '', lastDiscAt: 0 };
                stateByVideo.set(v, st);
            }
            return st;
        }

        function validLivePlugin(player) {
            try {
                if (!player || typeof player.getPlugin !== 'function') return null;
                const plugin = player.getPlugin('liveStream');
                if (!plugin || plugin.hasDestroyed) return null;
                if (typeof plugin.getQualityInfo !== 'function' || typeof plugin.handleChangeQuality !== 'function') return null;
                return plugin;
            } catch (_) { return null; }
        }

        function collectPlayersFromObj(obj, out, depth, seen) {
            if (!obj || (typeof obj !== 'object' && typeof obj !== 'function') || depth > 2 || seen.has(obj)) return;
            seen.add(obj);
            try {
                if (typeof obj.getPlugin === 'function') { out.push(obj); return; }
                if (typeof obj.getPlayer === 'function') {
                    try { const p = obj.getPlayer(); if (p && typeof p.getPlugin === 'function') { out.push(p); return; } } catch (_) {}
                }
                for (const k of PLAYER_REF_KEYS) {
                    if (obj[k] && typeof obj[k] === 'object') collectPlayersFromObj(obj[k], out, depth + 1, seen);
                }
            } catch (_) {}
        }

        function playerOwnsVideo(player, plugin, v, hostEl) {
            try {
                const lp = (plugin && (plugin._player || plugin.player)) || player;
                if (lp) {
                    if (lp.video === v || lp.media === v || lp._video === v) return true;
                    if (lp.media && lp.media.video === v) return true;
                }
                if (player && player.video === v) return true;
                const roots = [player && player.root, lp && lp.root];
                for (const r of roots) {
                    if (r && typeof r.contains === 'function' && r.contains(v) && r.querySelectorAll('video').length === 1) return true;
                }
                return !!(hostEl && hostEl.querySelectorAll('video').length === 1);
            } catch (_) { return false; }
        }

        function matchPluginOnFiber(f, v, hostEl) {
            const cands = [];
            const seen = new Set();
            if (f.memoizedProps) {
                collectPlayersFromObj(f.memoizedProps, cands, 0, seen);
                collectPlayersFromObj(f.memoizedProps.value, cands, 1, seen);
            }
            if (f.stateNode) collectPlayersFromObj(f.stateNode, cands, 1, seen);
            let hook = f.memoizedState;
            for (let hi = 0; hook && hi < 25; hi++, hook = hook.next) {
                collectPlayersFromObj(hook.memoizedState, cands, 1, seen);
            }
            const domState = f.stateNode && f.stateNode.nodeType === 1 ? f.stateNode : null;
            const localDomHost = domState && domState.contains(v) && domState.querySelectorAll('video').length === 1 ? domState : hostEl;
            for (const p of cands) {
                const plugin = validLivePlugin(p);
                if (plugin && playerOwnsVideo(p, plugin, v, localDomHost)) return { player: p, plugin };
            }
            return null;
        }

        function findViaFiber(v, hostEl) {
            try {
                const startNodes = [v, hostEl, v.closest && v.closest('xg-video-container'), hostEl && hostEl.parentElement].filter(Boolean);
                for (const n of startNodes) {
                    const fk = Object.keys(n).find(k => k.startsWith('__reactFiber$'));
                    if (!fk) continue;
                    for (let f = n[fk], d = 0; f && d < 80; d++, f = f.return) {
                        const hit = matchPluginOnFiber(f, v, hostEl);
                        if (hit) return hit;
                    }
                }
            } catch (_) {}
            return null;
        }

        function findRegistryFromWebpack() {
            if (cachedRegistry) return cachedRegistry;
            const now = Date.now();
            if (now - lastRegistrySearchAt < 15000) return null;
            lastRegistrySearchAt = now;
            try {
                const w = pageWindow || window;
                const chunkArr = w.webpackChunkdouyin_web;
                if (!Array.isArray(chunkArr) || typeof chunkArr.push !== 'function') return null;
                let req = null;
                const fakeId = 987654321;
                chunkArr.push([[fakeId], { __dyOptFeedQNoop: function () {} }, function (r) { req = r; return 0; }]);
                if (!req || !req.c) return null;
                const mods = Object.values(req.c);
                for (let i = 0; i < mods.length; i++) {
                    const exp = mods[i] && mods[i].exports;
                    if (!exp || typeof exp !== 'object') continue;
                    if (typeof exp.getAllPlayer === 'function') { cachedRegistry = exp; return exp; }
                    for (const k of Object.keys(exp)) {
                        const sub = exp[k];
                        if (sub && typeof sub === 'object' && typeof sub.getAllPlayer === 'function') { cachedRegistry = sub; return sub; }
                    }
                }
            } catch (_) {}
            return null;
        }

        function findViaRegistry(v) {
            try {
                const reg = findRegistryFromWebpack();
                if (!reg) return null;
                const list = reg.getAllPlayer();
                if (!Array.isArray(list)) return null;
                for (const p of list) {
                    if (!p) continue;
                    const owns = p.video === v || (p.root && typeof p.root.contains === 'function' && p.root.contains(v) && p.root.querySelectorAll('video').length === 1);
                    if (!owns) continue;
                    const plugin = validLivePlugin(p);
                    if (plugin) return { player: p, plugin };
                }
            } catch (_) {}
            return null;
        }

        function getPluginForVideo(v, hostEl) {
            try {
                const cached = pluginCache.get(v);
                if (cached && cached.plugin && !cached.plugin.hasDestroyed) {
                    const testPlugin = validLivePlugin(cached.player);
                    if (testPlugin === cached.plugin) return cached;
                }
            } catch (_) {}
            const found = findViaFiber(v, hostEl) || findViaRegistry(v);
            if (found) { pluginCache.set(v, found); return found; }
            pluginCache.delete(v);
            return null;
        }

        function tryScopedDomSwitch(v) {
            try {
                const host = (v.closest && v.closest('.xgplayer')) || v.parentElement;
                if (!host) return false;
                const opt = findBestLiveQualityOption(host, liveQualityTextRank);
                if (!opt) return false;
                if (opt.alreadyCurrent) return true;
                internalDomClick = true;
                try { opt.el.click(); } finally { internalDomClick = false; }
                return true;
            } catch (_) { return false; }
        }

        function isCardVisibleCandidate(v) {
            try {
                if (!v || !v.isConnected) return false;
                if (v.closest && v.closest('[class*="PreCreatePlayer"]')) return false;
                return viewportVisibleArea(v) > 0;
            } catch (_) { return false; }
        }

        function checkVideo(v, now) {
            const st = stateOf(v);
            if (st.manualOverride || st.giveUp || now < st.backoffUntil || now - st.lastAttemptAt < 6000) return;
            const hostEl = (v.closest && v.closest('.xgplayer')) || v.parentElement || v;
            const found = getPluginForVideo(v, hostEl);
            if (!found) return;
            const { plugin } = found;
            let info = null;
            try { info = plugin.getQualityInfo() || {}; } catch (_) { return; }
            const qualities = Array.isArray(info.qualities) ? info.qualities : [];
            if (!qualities.length) return;

            const sBase = baseStreamKey(v.currentSrc || v.src || (plugin._player && plugin._player.src) || '');
            if (st.streamBase && sBase && st.streamBase !== sBase) {
                // 同一 <video> 切到了另一个直播流：重置本卡状态
                st.failed.clear();
                st.manualOverride = false;
                st.giveUp = false;
                st.escalateCount = 0;
                st.expectedQuality = '';
                st.backoffUntil = 0;
            }
            if (sBase) st.streamBase = sBase;

            // 外部手动改档或官方降级识别（冷却期外）
            if (st.expectedQuality && !info.isAbrOpen && info.manulQuality && info.manulQuality !== st.expectedQuality) {
                st.expectedQuality = '';
                st.backoffUntil = now + 30000;
                st.escalateCount += 1;
                if (st.escalateCount >= 3) st.giveUp = true;
                return;
            }
            if (st.expectedQuality && info.isAbrOpen) {
                // 外部切回「自动」或 ABR 被重新开启：按外部偏好退避处理
                st.expectedQuality = '';
                st.backoffUntil = now + 30000;
                st.escalateCount += 1;
                if (st.escalateCount >= 3) st.giveUp = true;
                return;
            }

            const bestKey = pickBestLiveQuality(qualities, st.failed, FEED_LIVE_QUALITY_CONFIG.preferQualityOrder);
            if (!bestKey) return;
            if (!info.isAbrOpen && (info.manulQuality === bestKey || (!info.manulQuality && info.realCurrentQuality === bestKey))) {
                st.escalateCount = 0;
                return;
            }

            st.lastAttemptAt = now;
            st.targetKey = bestKey;
            st.expectedQuality = bestKey;
            try {
                plugin.handleChangeQuality(bestKey, (res) => {
                    if (disposed) return;
                    if (res && res.success === false && !res.sameQuality) {
                        st.failed.add(bestKey);
                        st.lastAttemptAt = 0;
                        st.expectedQuality = '';
                    }
                });
                if (typeof plugin.switchAbr === 'function') { try { plugin.switchAbr(false); } catch (_) {} }
                flog('已请求内嵌直播切换画质：' + bestKey);
                // 4.5s 后核实真实档位是否切到位，未到位则记失败尝试次高
                trackTimeout(() => {
                    try {
                        if (disposed || st.manualOverride || st.giveUp) return;
                        if (!plugin || plugin.hasDestroyed || st.targetKey !== bestKey) return;
                        const cur = plugin.getQualityInfo() || {};
                        const realOk = cur.realCurrentQuality && cur.realCurrentQuality === bestKey && !cur.isAbrOpen;
                        const manualOk = !cur.isAbrOpen && cur.manulQuality === bestKey;
                        if (!realOk && !manualOk) {
                            st.failed.add(bestKey);
                            st.lastAttemptAt = 0;
                        }
                    } catch (_) {}
                }, 4500);
            } catch (_) {
                st.expectedQuality = '';
                tryScopedDomSwitch(v);
            }
        }

        function tick() {
            if (disposed) return;
            if (!isNonLiveRoute()) { activeVideos.clear(); return; }
            const now = Date.now();
            activeVideos.clear();
            try {
                const list = document.querySelectorAll('video');
                for (let i = 0; i < list.length; i++) {
                    const v = list[i];
                    if (!isCardVisibleCandidate(v)) continue;
                    activeVideos.add(v);
                    checkVideo(v, now);
                }
            } catch (_) {}
        }

        function onDocClick(e) {
            if (internalDomClick || !e.target || !e.target.closest) return;
            const sel = e.target.closest('[data-e2e="quality-selector"]');
            if (!sel) return;
            for (const v of activeVideos) {
                const host = (v.closest && v.closest('.xgplayer')) || v.parentElement;
                if (host && host.contains(sel)) {
                    const st = stateOf(v);
                    st.manualOverride = true;
                    st.expectedQuality = '';
                }
            }
        }

        document.addEventListener('click', onDocClick, true);
        try { if (typeof __subscribeNavigation === 'function') unsubscribeNav = __subscribeNavigation(() => { tick(); }); } catch (_) {}
        const timer = setInterval(tick, 1500);
        tick();

        return () => {
            if (disposed) return;
            disposed = true;
            clearInterval(timer);
            for (const t of timers) clearTimeout(t);
            timers.clear();
            document.removeEventListener('click', onDocClick, true);
            if (typeof unsubscribeNav === 'function') { try { unsubscribeNav(); } catch (_) {} }
            activeVideos.clear();
        };
    }

    return {
        LIVE_CONFIG,
        VOD_CONFIG,
        FEED_LIVE_QUALITY_CONFIG,
        initVodPage,
        initFeedLiveQuality,
        initLiveQuality,
        initLiveDanmakuFilter,
        initLiveGiftEffectBlock,
        initLiveIdlePauseBlock
    };
})();

        const FEATURE_STORE_KEY = 'douyin-merged:features:v1';
        const isLiveHost = location.hostname === 'live.douyin.com';
        function isLiveContext() {
            try {
                if (__isLiveRoutePath()) return true;
                // 非直播间路由：仅在全局存在未销毁的直播房间播放器插件与房间信息（弹层直播间）时才算直播语境，
                // 避免推荐页内嵌直播卡里的 quality-selector / living-container DOM 把推荐页误判为直播间。
                const store = (typeof pageWindow !== "undefined" && pageWindow.__STORE__) || window.__STORE__;
                const p = store && store.playerStore && store.playerStore.playerInstance;
                if (!p || typeof p.getPlugin !== "function") return false;
                const plugin = p.getPlugin("liveStream");
                if (!plugin || plugin.hasDestroyed || typeof plugin.getQualityInfo !== "function") return false;
                const ri = store.roomStore && store.roomStore.roomInfo;
                return !!(ri && (ri.roomId || ri.id_str));
            } catch (_) { return false; }
        }
        const getRoomKey = () => {
            const st = pageWindow.__STORE__;
            const ri = st && st.roomStore && st.roomStore.roomInfo;
            const rid = ri && (ri.roomId || ri.id_str);
            return (rid ? 'r' + rid : '') + '@' + location.pathname + location.search;
        };
        const optRunning = {};

        // Pure-CSS hooks for live layout strips (route/room/activity-agnostic, zero polling).
        const liveUiHideConfig = { hideTopBar: true, hideGiftBar: true };
        function startLiveUiHideStyle(styleId, cssText) {
            let style = document.getElementById(styleId);
            if (!style) {
                style = document.createElement('style');
                style.id = styleId;
                style.setAttribute('data-dy-live-ui-hide', '1');
                (document.head || document.documentElement).appendChild(style);
            }
            if (style.textContent !== cssText) style.textContent = cssText;
            let stopped = false;
            return () => {
                if (stopped) return;
                stopped = true;
                try { style.remove(); } catch (_) {}
            };
        }

        // 推荐页内嵌直播切浏览器后台标签页继续播放（可见性实例属性视图隔离 + 窄域 pause 门控 + 低频流存活核对）
        function viewportVisibleArea(v) {
            try {
                const r = v && v.getBoundingClientRect ? v.getBoundingClientRect() : null;
                if (!r || r.width < 200 || r.height < 150) return 0;
                const vh = window.innerHeight || document.documentElement.clientHeight || 0;
                if (vh <= 0) return 0;
                const overlapH = Math.min(r.bottom, vh) - Math.max(r.top, 0);
                return overlapH >= r.height * 0.3 ? overlapH * r.width : 0;
            } catch (_) { return 0; }
        }

        const feedLiveConfig = { bgPlay: true };
        function initFeedLiveBgPlayGuard() {
            if (!feedLiveConfig.bgPlay) return () => {};
            let stopped = false;
            let targetVideo = null;
            let spoofActive = false;
            let lastPointerDownAt = 0;
            let lastPointerVideoEl = null;
            let allowPauseUntil = 0;
            const manualPaused = new WeakSet();
            const lastResumeAt = new WeakMap();
            const resumeCount = new WeakMap();
            const extraTimers = new Set();

            function findProtoGetter(prop) {
                let obj = document;
                while (obj) {
                    const d = Object.getOwnPropertyDescriptor(obj, prop);
                    if (d && typeof d.get === 'function') return d.get;
                    obj = Object.getPrototypeOf(obj);
                }
                return null;
            }
            const nativeHiddenGet = findProtoGetter('hidden');
            const nativeVisGet = findProtoGetter('visibilityState');
            const hadOwnHidden = Object.prototype.hasOwnProperty.call(document, 'hidden');
            const ownHiddenDesc = hadOwnHidden ? Object.getOwnPropertyDescriptor(document, 'hidden') : null;
            const hadOwnVis = Object.prototype.hasOwnProperty.call(document, 'visibilityState');
            const ownVisDesc = hadOwnVis ? Object.getOwnPropertyDescriptor(document, 'visibilityState') : null;

            function isReallyHidden() {
                try {
                    if (nativeHiddenGet) return !!nativeHiddenGet.call(document);
                    if (nativeVisGet) return nativeVisGet.call(document) === 'hidden';
                } catch (_) {}
                return false;
            }

            function setSpoof(on) {
                const next = !!on;
                if (spoofActive === next) return;
                try {
                    if (next) {
                        Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
                        Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
                    } else {
                        if (hadOwnHidden && ownHiddenDesc) Object.defineProperty(document, 'hidden', ownHiddenDesc);
                        else delete document.hidden;
                        if (hadOwnVis && ownVisDesc) Object.defineProperty(document, 'visibilityState', ownVisDesc);
                        else delete document.visibilityState;
                    }
                    spoofActive = next;
                } catch (_) {}
            }

            function isLiveLikeVideo(v) {
                try {
                    if (!v || !v.isConnected) return false;
                    if (isFinite(v.duration)) return false; // 直播流 duration 为 Infinity，排除点播与未挂载流预加载占位
                    return true;
                } catch (_) { return false; }
            }

            function findBestPlayingLive() {
                let best = null, bestScore = 0;
                try {
                    const list = document.querySelectorAll('video');
                    for (let i = 0; i < list.length; i++) {
                        const v = list[i];
                        if (!isLiveLikeVideo(v) || v.paused || v.readyState < 2 || manualPaused.has(v)) continue;
                        const score = viewportVisibleArea(v);
                        if (score > bestScore) { bestScore = score; best = v; }
                    }
                } catch (_) {}
                return best;
            }

            function tryResume(v) {
                if (!v || manualPaused.has(v) || Date.now() < allowPauseUntil) return;
                const now = Date.now();
                const last = lastResumeAt.get(v) || 0;
                if (now - last < 1500) return;
                const cnt = resumeCount.get(v) || 0;
                if (cnt >= 5) return;
                lastResumeAt.set(v, now);
                resumeCount.set(v, cnt + 1);
                try { const p = v.play(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (_) {}
            }

            function tick() {
                if (stopped) return;
                try {
                    if (isLiveRouteOnly()) {
                        targetVideo = null;
                        setSpoof(false);
                        return;
                    }
                    const best = findBestPlayingLive();
                    if (best) {
                        targetVideo = best;
                        resumeCount.set(best, 0);
                    } else if (targetVideo) {
                        if (!isLiveLikeVideo(targetVideo) || viewportVisibleArea(targetVideo) <= 0 || manualPaused.has(targetVideo)) {
                            targetVideo = null;
                        } else if (!isReallyHidden() && targetVideo.paused) {
                            // 前台下用户或正常切流导致暂停，立即放弃保护并还原原生可见性
                            targetVideo = null;
                        }
                    }
                    const wantSpoof = !!(targetVideo && !manualPaused.has(targetVideo) && isLiveLikeVideo(targetVideo));
                    setSpoof(wantSpoof);
                    if (wantSpoof && targetVideo && targetVideo.paused) tryResume(targetVideo);
                } catch (_) {}
            }

            function onDocPointerDown(e) {
                lastPointerDownAt = Date.now();
                lastPointerVideoEl = null;
                try {
                    const host = e.target && e.target.closest ? (e.target.closest('.xgplayer') || e.target.closest('video')) : null;
                    if (host) lastPointerVideoEl = host.tagName === 'VIDEO' ? host : host.querySelector('video');
                } catch (_) {}
            }

            function onPauseEvent(e) {
                const v = e.target;
                if (!v || v.tagName !== 'VIDEO') return;
                if (v === targetVideo && Date.now() - lastPointerDownAt < 900 && (!lastPointerVideoEl || lastPointerVideoEl === v)) {
                    manualPaused.add(v);
                    targetVideo = null;
                    setSpoof(false);
                }
            }

            function onPlayEvent(e) {
                const v = e.target;
                if (v && manualPaused.has(v)) manualPaused.delete(v);
            }

            function onVisChange() {
                for (const ms of [80, 300]) {
                    const t = setTimeout(() => { extraTimers.delete(t); tick(); }, ms);
                    extraTimers.add(t);
                }
            }

            const origPause = HTMLMediaElement.prototype.pause;
            const wrappedPause = function (...args) {
                try {
                    if (this === targetVideo && isReallyHidden() && !manualPaused.has(this) && Date.now() > allowPauseUntil) return;
                } catch (_) {}
                return origPause.apply(this, args);
            };
            HTMLMediaElement.prototype.pause = wrappedPause;

            const msObj = navigator.mediaSession || null;
            const origSetAction = msObj && typeof msObj.setActionHandler === 'function' ? msObj.setActionHandler.bind(msObj) : null;
            const wrappedSetAction = origSetAction ? function (action, handler) {
                if (action === 'pause' && typeof handler === 'function') {
                    return origSetAction(action, function (...a) {
                        allowPauseUntil = Date.now() + 1200;
                        if (targetVideo) { manualPaused.add(targetVideo); targetVideo = null; setSpoof(false); }
                        return handler.apply(this, a);
                    });
                }
                return origSetAction(action, handler);
            } : null;
            if (wrappedSetAction) { try { msObj.setActionHandler = wrappedSetAction; } catch (_) {} }

            document.addEventListener('pointerdown', onDocPointerDown, true);
            window.addEventListener('pause', onPauseEvent, true);
            window.addEventListener('play', onPlayEvent, true);
            document.addEventListener('visibilitychange', onVisChange, true);
            const timer = setInterval(tick, 1200);
            tick();

            return () => {
                if (stopped) return;
                stopped = true;
                clearInterval(timer);
                for (const t of extraTimers) clearTimeout(t);
                extraTimers.clear();
                document.removeEventListener('pointerdown', onDocPointerDown, true);
                window.removeEventListener('pause', onPauseEvent, true);
                window.removeEventListener('play', onPlayEvent, true);
                document.removeEventListener('visibilitychange', onVisChange, true);
                if (HTMLMediaElement.prototype.pause === wrappedPause) {
                    try { HTMLMediaElement.prototype.pause = origPause; } catch (_) {}
                }
                if (wrappedSetAction && msObj && msObj.setActionHandler === wrappedSetAction) {
                    try { msObj.setActionHandler = origSetAction; } catch (_) {}
                }
                targetVideo = null;
                setSpoof(false);
            };
        }

        // 「追」按钮 + 直播延迟自动追赶（栏按钮常驻显示；单击切自动追赶、双击瞬移最新缓冲；与面板开关双向同步）
        const liveChaseConfig = { autoChase: false };
        let liveChaseLastBacklogSec = null;
        let liveChaseLastSampleAt = 0;
        let liveChaseManualUntil = 0;
        let liveChaseToastTimer = 0;
        let liveChaseFlashTimer = 0;
        let liveChaseBarWatchTimer = 0;

        function getLivePlayerInstance() {
            try {
                const p = pageWindow.__STORE__ && pageWindow.__STORE__.playerStore && pageWindow.__STORE__.playerStore.playerInstance;
                if (p && typeof p.retry === 'function') return p;
            } catch (_) {}
            return null;
        }

        function getLiveStreamProtocolCached() {
            const now = Date.now();
            if (now - getLiveStreamProtocolCached._at < 2000) return getLiveStreamProtocolCached._val;
            let val = '';
            try {
                const p = getLivePlayerInstance();
                const ls = p && typeof p.getPlugin === 'function' && p.getPlugin('liveStream');
                const pr = ls && typeof ls.getProtocol === 'function' && ls.getProtocol();
                if (typeof pr === 'string') val = pr.toLowerCase();
            } catch (_) {}
            getLiveStreamProtocolCached._at = now;
            getLiveStreamProtocolCached._val = val;
            return val;
        }
        getLiveStreamProtocolCached._at = 0;
        getLiveStreamProtocolCached._val = '';

        function showChaseTip(text) {
            try {
                let el = document.getElementById('dy-live-chase-tip');
                if (!el) {
                    el = document.createElement('div');
                    el.id = 'dy-live-chase-tip';
                    el.style.cssText = 'position:fixed;left:20px;bottom:76px;z-index:2147483647;padding:7px 12px;border-radius:6px;background:rgba(17,24,39,0.92);color:#fff;font-size:12px;line-height:18px;pointer-events:none;font-family:sans-serif;';
                    (document.body || document.documentElement).appendChild(el);
                }
                el.textContent = text;
                clearTimeout(liveChaseToastTimer);
                liveChaseToastTimer = setTimeout(() => { try { el.remove(); } catch (_) {} }, 2800);
            } catch (_) {}
        }

        function flashLiveChaseButton() {
            const btn = document.querySelector('.dy-live-chase-btn');
            if (!btn || !btn.isConnected) return;
            btn.style.transform = 'scale(1.18)';
            btn.style.background = 'rgba(254,44,85,0.55)';
            clearTimeout(liveChaseFlashTimer);
            liveChaseFlashTimer = setTimeout(() => {
                liveChaseFlashTimer = 0;
                btn.style.transform = '';
                syncLiveChaseButtonVisual();
            }, 360);
        }

        // 执行一次官方重拉流以同步最新可播进度（抖音 FLV MediaStream 无本地 buffered 且画面不吃倍速）
        function reloadLiveStreamNow() {
            const p = getLivePlayerInstance();
            if (!p) return false;
            try { p.retry(); return true; } catch (_) {
                try {
                    const ls = typeof p.getPlugin === 'function' && p.getPlugin('liveStream');
                    if (ls && typeof ls.updateUrl === 'function') { ls.updateUrl(); return true; }
                } catch (_) {}
                return false;
            }
        }

        function chaseLiveToLatestNow() {
            if (!isLiveRouteOnly()) { showChaseTip('追直播仅在直播间内可用'); return false; }
            const now = Date.now();
            if (now < liveChaseManualUntil) {
                showChaseTip('刚同步过，请稍候 ' + Math.ceil((liveChaseManualUntil - now) / 1000) + 's 再点');
                return false;
            }
            const proto = getLiveStreamProtocolCached();
            if (proto === 'rtm') {
                showChaseTip('当前为 RTM 低延迟线路（本身接近实时），无需重拉');
                liveChaseManualUntil = now + 2500;
                return true;
            }
            const freshBacklog = (liveChaseLastBacklogSec !== null && now - liveChaseLastSampleAt < 12000) ? liveChaseLastBacklogSec : null;
            if (!reloadLiveStreamNow()) { showChaseTip('未找到直播播放器，请稍后重试'); return false; }
            liveChaseManualUntil = now + 3500;
            flashLiveChaseButton();
            if (freshBacklog !== null && freshBacklog >= 1.5) {
                showChaseTip('已重同步最新直播流（原本地未渲染积压约 ' + freshBacklog.toFixed(1) + 's）');
            } else {
                showChaseTip('已重拉最新直播流（剩余 1–3s 属推流/CDN 固有延迟，本地无法消除）');
            }
            syncLiveChaseButtonVisual();
            return true;
        }

        function startLiveAutoChase() {
            if (!liveChaseConfig.autoChase) return () => {};
            let disposed = false;
            let boundCore = null;
            let lastSample = null;
            let fpsEstimate = 25;
            let baselineBacklogSec = null;
            let highStreak = 0;
            let autoCooldownUntil = Date.now() + 12000; // 开启后先观察一段再判断
            let pendingEffectCheck = null; // { until, attempts }
            let ineffectiveCount = 0;

            function resetBaseline() {
                lastSample = null;
                baselineBacklogSec = null;
                highStreak = 0;
            }

            function onSpeedStats(e) {
                if (disposed || !e) return;
                const demux = Number(e.demuxFrames), render = Number(e.renderFrames);
                if (!Number.isFinite(demux) || !Number.isFinite(render) || demux < 0 || render < 0) return;
                const now = Date.now();
                // 累计计数重置（重连/重拉流）时重建基线
                if (lastSample && (demux < lastSample.demux || render < lastSample.render)) {
                    lastSample = null;
                    baselineBacklogSec = null;
                    highStreak = 0;
                }
                if (lastSample) {
                    const dtWall = (now - lastSample.at) / 1000;
                    const dRender = render - lastSample.render;
                    if (dtWall >= 2 && dtWall <= 20 && dRender > 0) {
                        const instFps = dRender / dtWall;
                        if (instFps >= 5 && instFps <= 120) fpsEstimate = fpsEstimate * 0.5 + instFps * 0.5;
                    }
                }
                lastSample = { demux, render, at: now };
                const backlogSec = Math.max(0, (demux - render) / fpsEstimate);
                liveChaseLastBacklogSec = backlogSec;
                liveChaseLastSampleAt = now;
                if (baselineBacklogSec === null || backlogSec < baselineBacklogSec) baselineBacklogSec = backlogSec;
                // 基线缓慢上浮（每 5s 样本最多上浮 0.05s，避免长期缓慢漂移拉高标准）
                else baselineBacklogSec = Math.min(baselineBacklogSec + 0.05, backlogSec);

                const excessSec = Math.max(0, backlogSec - (baselineBacklogSec || 0));
                if (backlogSec >= 3.5 && excessSec >= 2.0) highStreak++;
                else highStreak = 0;
            }

            function bindCoreIfNeeded() {
                const p = getLivePlayerInstance();
                const c = p && p._core;
                if (!c || typeof c.on !== 'function' || typeof c.off !== 'function') return;
                if (boundCore !== c) {
                    if (boundCore) { try { boundCore.off('flv_prop_speed', onSpeedStats); } catch (_) {} }
                    boundCore = c;
                    lastSample = null;
                    baselineBacklogSec = null;
                    highStreak = 0;
                    try { boundCore.on('flv_prop_speed', onSpeedStats); } catch (_) {}
                }
            }

            bindCoreIfNeeded();
            const timer = setInterval(() => {
                if (disposed) return;
                try {
                    if (!isLiveRouteOnly() || !prefs.liveFrameChase) {
                        if (prefs.liveFrameChase && typeof setFeatureEnabled === 'function') setFeatureEnabled('liveFrameChase', false);
                        return;
                    }
                    bindCoreIfNeeded();
                    const now = Date.now();
                    // 校验上一次自动重同步是否改善了本地积压
                    if (pendingEffectCheck && now >= pendingEffectCheck.until) {
                        const stillHigh = (highStreak >= 1 || (liveChaseLastBacklogSec !== null && now - liveChaseLastSampleAt < 12000 && liveChaseLastBacklogSec >= 3.5));
                        pendingEffectCheck = null;
                        if (stillHigh) {
                            ineffectiveCount++;
                            if (ineffectiveCount >= 3) {
                                showChaseTip('自动同步 3 次后仍无改善（属链路固有延迟），已自动关闭');
                                if (typeof setFeatureEnabled === 'function') setFeatureEnabled('liveFrameChase', false);
                                return;
                            }
                        } else {
                            ineffectiveCount = 0;
                            resetBaseline();
                        }
                    }
                    if (pendingEffectCheck || now < autoCooldownUntil) return;
                    if (getLiveStreamProtocolCached() === 'rtm') return;
                    if (document.hidden) return;
                    const v = getRoomLiveVideo();
                    if (!v || v.paused) return;
                    const sampleFresh = now - liveChaseLastSampleAt < 12000;
                    if (!sampleFresh || highStreak < 2) return;

                    if (reloadLiveStreamNow()) {
                        autoCooldownUntil = now + 45000;
                        liveChaseManualUntil = Math.max(liveChaseManualUntil, now + 3500);
                        highStreak = 0;
                        baselineBacklogSec = null;
                        pendingEffectCheck = { until: now + 20000 };
                        showChaseTip('检测到本地缓冲积压超标，已自动重同步最新流（冷却 45s）');
                        syncLiveChaseButtonVisual();
                    }
                } catch (_) {}
            }, 1000);

            return () => {
                if (disposed) return;
                disposed = true;
                clearInterval(timer);
                if (boundCore) { try { boundCore.off('flv_prop_speed', onSpeedStats); } catch (_) {} }
                boundCore = null;
                liveChaseLastBacklogSec = null;
                liveChaseLastSampleAt = 0;
                syncLiveChaseButtonVisual();
            };
        }

        function getRoomLiveVideo() {
            try {
                const p = pageWindow.__STORE__ && pageWindow.__STORE__.playerStore && pageWindow.__STORE__.playerStore.playerInstance;
                if (p && p.root && typeof p.root.querySelector === 'function') {
                    const pv = p.root.querySelector('video');
                    if (pv && pv.isConnected) return pv;
                }
            } catch (_) {}
            let best = null, bestArea = 0;
            try {
                const list = document.querySelectorAll('video');
                for (let i = 0; i < list.length; i++) {
                    const v = list[i];
                    if (!v.isConnected || (v.id && /pip/i.test(v.id))) continue;
                    const r = v.getBoundingClientRect();
                    if (r.width >= 200 && r.height >= 120) {
                        const area = r.width * r.height;
                        if (area > bestArea) { bestArea = area; best = v; }
                    }
                }
            } catch (_) {}
            return best;
        }

        function findLiveControlsLeftBar() {
            let refreshAnchor = document.querySelector('.douyin-player-refresh') || document.querySelector('svg path[d^="M24.932"], svg path[d^="M16.444"]');
            if (!refreshAnchor) {
                const paths = document.querySelectorAll('svg path');
                for (let i = 0; i < paths.length; i++) {
                    const d = paths[i].getAttribute('d') || '';
                    if (d.indexOf('M24.932 16.444') === 0) { refreshAnchor = paths[i]; break; }
                }
            }
            const bars = Array.from(document.querySelectorAll('.douyin-player-controls-left'));
            if (refreshAnchor) {
                for (const b of bars) if (b.contains(refreshAnchor)) return { bar: b, anchorNode: refreshAnchor };
                let node = refreshAnchor;
                for (let d = 0; node && d < 12; d++, node = node.parentElement) {
                    if (node.parentElement && node.parentElement.children.length >= 2 && node.parentElement.querySelector('[data-index]')) {
                        return { bar: node.parentElement, anchorNode: node, customBar: true };
                    }
                }
            }
            for (const b of bars) {
                const r = b.getBoundingClientRect();
                if (r.width > 0 && b.children.length) {
                    let directRef = null;
                    for (const ch of b.children) { if (ch.querySelector && (ch.querySelector('.douyin-player-refresh') || ch.querySelector('svg'))) { directRef = ch; if (ch.dataset.index && parseFloat(ch.dataset.index) === 1) break; } }
                    return { bar: b, anchorNode: directRef || b.children[1] || b.children[0] };
                }
            }
            return null;
        }

        function syncLiveChaseButtonVisual() {
            const btn = document.querySelector('.dy-live-chase-btn');
            if (!btn || !btn.isConnected) return;
            if (liveChaseFlashTimer) return;
            const on = !!prefs.liveFrameChase;
            const bg = on ? 'rgba(254,44,85,0.22)' : 'rgba(255,255,255,0.08)';
            const col = on ? '#ff4d6d' : '#ffffff';
            const sh = on ? '0 0 6px rgba(254,44,85,0.4)' : 'none';
            if (btn.style.background !== bg) btn.style.background = bg;
            if (btn.style.color !== col) btn.style.color = col;
            if (btn.style.boxShadow !== sh) btn.style.boxShadow = sh;
            btn.setAttribute('aria-pressed', String(on));
            const backlogText = (liveChaseLastBacklogSec !== null && Date.now() - liveChaseLastSampleAt < 12000) ? ('本地未渲染缓冲约 ' + liveChaseLastBacklogSec.toFixed(1) + 's') : '正在监测缓冲';
            const tip = on
                ? ('自动追直播已开启（' + backlogText + '）\n单击：立即重同步最新直播流\n面板开关：关闭自动追')
                : ('追直播（单击立即重拉最新流）\n' + backlogText + '\n剩余 1–3s 为链路固有延迟');
            if (btn.title !== tip) btn.title = tip;
        }

        function ensureLiveChaseBarButton() {
            try {
                const existing = document.querySelector('.dy-live-chase-slot');
                if (!gateLoggedIn || !isLiveRouteOnly()) {
                    if (existing) existing.remove();
                    return;
                }
                const found = findLiveControlsLeftBar();
                if (!found || !found.bar) return;
                const { bar, anchorNode } = found;
                let directAnchor = null;
                for (const ch of bar.children) {
                    if (ch.contains(anchorNode)) { directAnchor = ch; break; }
                }
                if (!directAnchor) return;
                let wrap = existing && existing.parentElement === bar ? existing : null;
                if (!wrap) {
                    if (existing) existing.remove();
                    wrap = document.createElement('div');
                    wrap.className = 'douyin-player-icon dy-live-chase-slot';
                    wrap.setAttribute('data-dy-chase-slot', '1');
                    wrap.style.cssText = 'display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;';
                    const btn = document.createElement('div');
                    btn.className = 'dy-live-chase-btn';
                    btn.setAttribute('role', 'button');
                    btn.setAttribute('tabindex', '0');
                    btn.textContent = '追';
                    btn.style.cssText = 'pointer-events:auto;cursor:pointer;border-radius:4px;width:28px;height:26px;min-width:28px;font-size:14px;font-weight:700;line-height:26px;text-align:center;font-family:sans-serif;background:rgba(255,255,255,0.08);color:#fff;user-select:none;box-sizing:border-box;transition:transform 0.15s ease;';
                    const stopEvt = e => { e.stopPropagation(); };
                    btn.addEventListener('pointerdown', stopEvt);
                    btn.addEventListener('pointerup', stopEvt);
                    btn.addEventListener('mousedown', stopEvt);
                    btn.addEventListener('mouseup', stopEvt);
                    btn.addEventListener('dblclick', e => { e.preventDefault(); e.stopPropagation(); });
                    wrap.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
                    btn.addEventListener('click', e => {
                        e.preventDefault(); e.stopPropagation();
                        chaseLiveToLatestNow();
                    });
                    btn.addEventListener('keydown', e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault(); e.stopPropagation();
                            chaseLiveToLatestNow();
                        }
                    });
                    wrap.appendChild(btn);
                }
                const refIdx = parseFloat(directAnchor.dataset && directAnchor.dataset.index);
                wrap.dataset.index = String((Number.isFinite(refIdx) ? refIdx : 1) + 0.01);
                if (wrap.previousElementSibling !== directAnchor || wrap.parentElement !== bar) {
                    directAnchor.insertAdjacentElement('afterend', wrap);
                }
                syncLiveChaseButtonVisual();
            } catch (_) {}
        }

        function cleanupLiveChaseBarButton() {
            clearInterval(liveChaseBarWatchTimer);
            liveChaseBarWatchTimer = 0;
            clearTimeout(liveChaseToastTimer);
            liveChaseToastTimer = 0;
            clearTimeout(liveChaseFlashTimer);
            liveChaseFlashTimer = 0;
            try { document.querySelectorAll('.dy-live-chase-slot').forEach(el => el.remove()); } catch (_) {}
            try { document.getElementById('dy-live-chase-tip')?.remove(); } catch (_) {}
        }

        function startLiveChaseBarWatcher() {
            cleanupLiveChaseBarButton();
            ensureLiveChaseBarButton();
            liveChaseBarWatchTimer = setInterval(ensureLiveChaseBarButton, 1500);
        }

        const optFeatures = {
            vodQuality: {
                label: '视频高画质',
                desc: '自动切最高档',
                scope: 'vod',
                configObj: OptimizerModule.VOD_CONFIG,
                configKey: 'autoQuality',
                start: () => OptimizerModule.initVodPage()
            },
            feedLiveQuality: {
                label: '推荐直播画质',
                desc: '自动切最高可用档',
                scope: 'nonLiveRoute',
                configObj: OptimizerModule.FEED_LIVE_QUALITY_CONFIG,
                configKey: 'autoQuality',
                start: () => OptimizerModule.initFeedLiveQuality()
            },
            feedLiveBgPlay: {
                label: '直播后台续播',
                desc: '切标签页不断声',
                scope: 'nonLiveRoute',
                configObj: feedLiveConfig,
                configKey: 'bgPlay',
                start: () => initFeedLiveBgPlayGuard()
            },
            liveQuality: {
                label: '直播高画质',
                desc: '手动选档优先',
                scope: 'live',
                configObj: OptimizerModule.LIVE_CONFIG,
                configKey: 'autoQuality',
                start: () => OptimizerModule.initLiveQuality(getRoomKey)
            },
            liveDanmaku: {
                label: '屏蔽口令弹幕',
                desc: '含送礼与福袋口令',
                scope: 'live',
                configObj: OptimizerModule.LIVE_CONFIG,
                configKey: 'closeGiftDanmaku',
                start: () => OptimizerModule.initLiveDanmakuFilter(getRoomKey)
            },
            liveGiftEffect: {
                label: '屏蔽礼物特效',
                desc: '自动屏蔽特效',
                scope: 'live',
                configObj: OptimizerModule.LIVE_CONFIG,
                configKey: 'blockGiftEffect',
                start: () => OptimizerModule.initLiveGiftEffectBlock(getRoomKey)
            },
            liveIdlePause: {
                label: '防挂机暂停',
                desc: '防无操作弹窗',
                scope: 'live',
                configObj: OptimizerModule.LIVE_CONFIG,
                configKey: 'blockIdlePause',
                start: () => OptimizerModule.initLiveIdlePauseBlock()
            },
            liveFrameChase: {
                label: '自动追直播',
                desc: '积压超标自动重同步',
                scope: 'live',
                configObj: liveChaseConfig,
                configKey: 'autoChase',
                start: () => startLiveAutoChase()
            },
            liveHideTopBar: {
                label: '隐藏顶部榜单',
                desc: '保留主播信息',
                scope: 'live',
                configObj: liveUiHideConfig,
                configKey: 'hideTopBar',
                start: () => startLiveUiHideStyle('dy-opt-live-hide-topbar', '#room_info_bar > :last-child:not(:has([data-e2e="live-room-nickname"])):not(:has([data-e2e="rooom-info-bar-anchor"])) { display: none !important; }')
            },
            liveHideGiftBar: {
                label: '隐藏礼物栏',
                desc: '送礼时临时关闭',
                scope: 'live',
                configObj: liveUiHideConfig,
                configKey: 'hideGiftBar',
                start: () => startLiveUiHideStyle('dy-opt-live-hide-giftbar', '#BottomLayout { display: none !important; }')
            }
        };

        const optFeatureIds = Object.keys(optFeatures);
        function loadPrefs() {
            try { return JSON.parse(localStorage.getItem(FEATURE_STORE_KEY) || '{}') || {}; } catch (_) { return {}; }
        }
        const savedPrefs = loadPrefs();

        const prefs = {
            cleanerHide: savedPrefs.cleanerHide !== undefined ? !!savedPrefs.cleanerHide : !isLiveContext(),
            cleanerOpacity: savedPrefs.cleanerOpacity !== undefined ? !!savedPrefs.cleanerOpacity : true
        };
        for (const [id, f] of Object.entries(optFeatures)) {
            const val = savedPrefs[id] !== undefined ? !!savedPrefs[id] : f.configObj[f.configKey] !== false;
            prefs[id] = val;
            f.configObj[f.configKey] = val;
        }

        function savePrefs() {
            try { localStorage.setItem(FEATURE_STORE_KEY, JSON.stringify(prefs)); } catch (_) {}
        }

        function isLiveRouteOnly() {
            try { return typeof __isLiveRoutePath === "function" ? __isLiveRoutePath() : (location.hostname === "live.douyin.com" || location.pathname.startsWith("/root/live")); } catch (_) { return false; }
        }
        function optApplicable(id) {
            const scope = optFeatures[id].scope;
            if (scope === 'nonLiveRoute') return !isLiveRouteOnly();
            const liveNow = isLiveContext();
            return scope === 'live' ? liveNow : !liveNow;
        }

        function isOptRunning(id) {
            return typeof optRunning[id] === 'function';
        }

        function startOptFeature(id) {
            if (!prefs[id] || isOptRunning(id) || !optApplicable(id)) return;
            const f = optFeatures[id];
            f.configObj[f.configKey] = true;
            try {
                const stopFn = f.start();
                optRunning[id] = typeof stopFn === 'function' ? stopFn : () => {};
            } catch (err) {
                console.error('[Douyin Optimizer] 启动功能异常：' + f.label, err);
            }
        }

        function stopOptFeature(id) {
            if (optRunning[id]) {
                try { optRunning[id](); } catch (err) { console.error('[Douyin Optimizer] 停止功能异常：', err); }
                delete optRunning[id];
            }
            optFeatures[id].configObj[optFeatures[id].configKey] = false;
        }

        function setFeatureEnabled(id, enabled) {
            const next = !!enabled;
            if (id === 'cleanerHide') {
                prefs.cleanerHide = next;
                if (cleanerBooted) CleanerModule.setMasterHide(next);
            } else if (id === 'cleanerOpacity') {
                prefs.cleanerOpacity = next;
                if (cleanerBooted) CleanerModule.setMasterOpacity(next);
            } else {
                prefs[id] = next;
                optFeatures[id].configObj[optFeatures[id].configKey] = next;
                if (next) {
                    if (gateLoggedIn) startOptFeature(id);
                } else {
                    stopOptFeature(id);
                }
            }
            savePrefs();
            syncSwitchUI();
        }

        function getFeatureSwitchChecked(id) {
            if (id === 'cleanerHide') return cleanerBooted ? CleanerModule.getMasterHide() : prefs.cleanerHide;
            if (id === 'cleanerOpacity') return cleanerBooted ? CleanerModule.getMasterOpacity() : prefs.cleanerOpacity;
            return !!prefs[id];
        }

        function getFeatureRuntimeStatus(id) {
            if (id === 'cleanerHide' || id === 'cleanerOpacity') {
                if (!cleanerBooted) return { text: '登录后生效', cls: 'idle' };
                const on = id === 'cleanerHide' ? CleanerModule.getMasterHide() : CleanerModule.getMasterOpacity();
                if (id === 'cleanerHide') return on ? { text: '运行中', cls: 'on' } : { text: '已关闭', cls: 'off' };
                const ov = CleanerModule.getOpacityValues();
                const ovText = '简介' + ov.caption + '%/右侧' + ov.right + '%';
                return on ? { text: '已开启（' + ovText + '）', cls: 'on' } : { text: '已关闭（滑块' + ovText + '保留）', cls: 'off' };
            }
            if (!gateLoggedIn) return { text: '登录后生效', cls: 'idle' };
            if (!prefs[id]) return { text: '已关闭', cls: 'off' };
            if (!optApplicable(id)) return { text: '已开启（' + (optFeatures[id].scope === 'live' ? '仅直播页' : '仅主站页') + '生效）', cls: 'idle' };
            return isOptRunning(id) ? { text: '运行中', cls: 'on' } : { text: '已开启（启动中）', cls: 'idle' };
        }

        const switchOrder = ['cleanerHide', 'cleanerOpacity', 'vodQuality', 'feedLiveQuality', 'feedLiveBgPlay', 'liveQuality', 'liveDanmaku', 'liveGiftEffect', 'liveIdlePause', 'liveFrameChase', 'liveHideTopBar', 'liveHideGiftBar'];
        const uiRefs = new Map();

        function enhancePanelButtonHints() {
            const shadow = CleanerModule.getShadowRoot();
            if (!shadow) return;
            const hideBtn = shadow.querySelector('.hide-ui');
            const closeBtn = shadow.querySelector('.close');
            if (closeBtn) {
                if (closeBtn.textContent !== '−') closeBtn.textContent = '−';
                closeBtn.title = '最小化：收起面板（保留悬浮球）';
            }
            if (hideBtn) {
                if (hideBtn.textContent !== '×') hideBtn.textContent = '×';
                hideBtn.title = '叉掉：隐藏全部（菜单「显示悬浮球」恢复）';
            }
            const ball = shadow.querySelector('.ball');
            if (ball) ball.title = '抖音模块管理（快捷键 Alt+O 开合面板）';
        }

        function ensureUnifiedPanelStyles(shadow) {
            if (shadow.getElementById('ms-unified-style')) return;
            const style = document.createElement('style');
            style.id = 'ms-unified-style';
style.textContent = [
                ':host { color-scheme: light; }',
                '.panel.open { display: flex !important; flex-direction: column; }',
                '.panel-header, .actions, .notice { flex: 0 0 auto; }',
                '.panel-header { padding: 10px 12px !important; background: #ffffff; border-bottom: 1px solid #eef2f7 !important; min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }',
                '.panel-header > span:first-child { font-size: 13px !important; font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 6px; white-space: nowrap; }',
                '.panel-header small { font-size: 11px !important; font-weight: 400; color: #64748b !important; }',
                '.actions > button.scan, .actions > button.compact, .actions > button.pick { grid-column: span 2; }',
                '.actions > button.restore, .actions > button.diagnostic { grid-column: span 3; }',
                'button.action { min-width: 0; height: 28px; line-height: 26px; padding: 0 4px !important; font-size: 11.5px !important; overflow: hidden; text-overflow: ellipsis; border: 1px solid #d8e0eb !important; border-radius: 6px !important; background: #f8fafc !important; color: #334155 !important; white-space: nowrap; text-align: center; cursor: pointer; font-family: inherit; }',
                'button.action:hover { background: #eff6ff !important; border-color: #93c5fd !important; color: #1d4ed8 !important; }',
                '.notice { align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; padding: 8px 12px !important; font-size: 11px !important; line-height: 16px !important; border-bottom: 1px solid #fde68a !important; background: #fffbeb !important; }',
                '.notice.show { display: flex !important; }',
                '.notice span { flex: 1 1 100% !important; min-width: 0; overflow-wrap: anywhere; word-break: break-word; }',
                '.notice button.action { width: auto; min-width: 76px; height: 24px; line-height: 22px; font-size: 11px !important; }',
                '.panel .list { flex: 1 1 auto; min-height: 110px; max-height: none !important; overflow-y: auto !important; overflow-x: hidden !important; padding: 0 0 4px !important; background: #fff; }',
                '.list .group { border-bottom: 1px solid #eef2f6 !important; }',
                '.group-title { position: sticky; top: 0; z-index: 2; width: 100%; min-height: 32px; height: 32px; display: flex !important; align-items: center; gap: 6px; padding: 0 12px !important; border: 0 !important; background: #f8fafc !important; border-bottom: 1px solid #eef2f6 !important; color: #475569 !important; font-size: 12px !important; font-weight: 600 !important; text-align: left; cursor: pointer; font-family: inherit; }',
                '.group-title:hover { background: #eff6ff !important; color: #1d4ed8 !important; }',
                '.group-title span:last-child { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }',
                '.group-chevron { flex: 0 0 12px; width: 12px !important; font-size: 11px !important; color: #64748b !important; }',
                '.item { display: flex !important; align-items: center; gap: 10px; min-height: 44px; padding: 6px 12px !important; margin: 0; border-bottom: 1px solid #f4f6f9 !important; cursor: pointer; background: #ffffff; }',
                '.item:hover { background: #f8fbff !important; }',
                '.item input.toggle { flex: 0 0 auto; width: 15px !important; height: 15px !important; margin: 0 !important; accent-color: #2563eb; cursor: pointer; }',
                '.item .name { flex: 1 1 auto !important; min-width: 0 !important; display: block !important; font-size: 12px !important; line-height: 17px !important; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
                '.item .name .meta { display: block !important; margin-top: 1px; font-size: 11px !important; line-height: 14px !important; color: #94a3b8 !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
                '.opacity-row { display: grid !important; grid-template-columns: 76px minmax(0, 1fr) 50px; align-items: center; gap: 10px !important; min-height: 40px; padding: 7px 12px !important; border-bottom: 1px solid #f4f6f9 !important; color: #334155 !important; font-size: 12px !important; }',
                '.opacity-row > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
                '.opacity-row input[type="range"] { width: 100%; min-width: 0; margin: 0; accent-color: #2563eb; }',
                '.opacity-number { width: 50px !important; min-width: 0 !important; height: 26px; padding: 0 4px !important; font-size: 12px !important; text-align: center; border: 1px solid #cbd5e1 !important; border-radius: 6px !important; background: #fff; color: #1e293b; }',
                '.empty { padding: 16px 12px !important; font-size: 12px !important; line-height: 18px !important; color: #64748b !important; }',
                '.ms-row:hover { background: #f8fbff; }',
                '.ms-info { flex: 1 1 auto; min-width: 0; display: block; }',
                '.ms-check { appearance: none; -webkit-appearance: none; width: 30px; height: 18px; margin: 0; border: 0; border-radius: 999px; background: #cbd5e1; position: relative; cursor: pointer; flex: 0 0 auto; transition: background .15s ease; }',
                '.ms-check::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.25); transition: transform .15s ease; }',
                '.ms-check:checked { background: #2563eb; }',
                '.ms-check:checked::after { transform: translateX(12px); }',
                '.ms-panel ::-webkit-scrollbar, .list ::-webkit-scrollbar { width: 6px; }',
                '.ms-panel ::-webkit-scrollbar-thumb, .list ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 6px; }',
                '.ms-panel ::-webkit-scrollbar-track, .list ::-webkit-scrollbar-track { background: transparent; }',
                '.panel { width: min(400px, calc(100vw - 24px)); min-width: min(280px, calc(100vw - 24px)); max-width: calc(100vw - 16px); max-height: 86vh; resize: horizontal; border: 1px solid #dbe3ee !important; border-radius: 12px !important; box-shadow: 0 12px 36px rgba(15, 23, 42, 0.16) !important; overflow: hidden !important; width: min(432px, calc(100vw - 24px)) !important; }',
                '.panel .dy-tab-hidden { display: none !important; }',
                '.ms-tabs { flex: 0 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px 12px 0 !important; background: #ffffff !important; border-bottom: 1px solid #e2e8f0 !important; }',
                '.ms-tab:hover { color: #1d4ed8; background: #f8fbff; }',
                '.ms-tab.active { color: #1d4ed8; border-bottom-color: #2563eb; background: #eff6ff; }',
                '.ms-panel { flex: 0 0 auto; border-bottom: 2px solid #e2e8f0; background: #fbfcfe; overflow: hidden; flex: 1 1 auto !important; min-height: 0 !important; border-bottom: 0 !important; background: #ffffff !important; display: flex !important; flex-direction: column; overflow: hidden !important; }',
                '.ms-body { max-height: min(42vh, 400px); overflow-y: auto; overflow-x: hidden; flex: 1 1 auto !important; min-height: 0 !important; max-height: none !important; overflow-y: auto !important; overflow-x: hidden !important; background: #ffffff !important; }',
                '.ms-group { border-bottom: 1px solid #e8eef6; }',
                '.ms-group:last-child { border-bottom: 0; }',
                '.ms-caption:hover { background: #e8f0fe !important; color: #1d4ed8 !important; }',
                '.ms-cap-chev { flex: 0 0 10px; font-size: 10px; color: #64748b; }',
                '.ms-cap-text { white-space: nowrap; }',
                '.ms-cur-tag { font-size: 10px; font-weight: 500; line-height: 15px; padding: 0 6px; border-radius: 999px; color: #1d4ed8; background: #dbeafe; white-space: nowrap; }',
                '.ms-group-rows[hidden] { display: none !important; }',
                '.ms-row:last-child { border-bottom: 0 !important; }',
                '.panel-header > span:last-child { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; display: flex !important; align-items: center; gap: 6px; }',
                '.panel-header .close { order: 1 !important; }',
                '.panel-header .hide-ui { order: 2 !important; }',
                '.panel-header .hide-ui, .panel-header .close { width: 28px !important; min-width: 28px !important; height: 26px !important; padding: 0 !important; margin: 0 !important; line-height: 1 !important; font-size: 16px !important; font-weight: 600 !important; border: 1px solid transparent !important; border-radius: 6px !important; background: #f1f5f9 !important; color: #475569 !important; display: inline-flex !important; align-items: center; justify-content: center; box-shadow: none !important; font-family: inherit !important; }',
                '.panel-header .close:hover { background: #e2e8f0 !important; color: #0f172a !important; border-color: #cbd5e1 !important; }',
                '.panel-header .hide-ui:hover { background: #fee2e2 !important; border-color: #fecaca !important; color: #dc2626 !important; }',
                '.actions { display: grid !important; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; padding: 10px 12px !important; background: #ffffff; border-bottom: 1px solid #eef2f7 !important; display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 8px !important; padding: 10px 12px !important; }',
                '.actions > button.scan, .actions > button.compact, .actions > button.diagnostic { display: none !important; }',
                '.actions > button.pick, .actions > button.restore { display: inline-flex !important; align-items: center; justify-content: center; grid-column: auto !important; width: 100% !important; min-width: 0 !important; height: 30px !important; line-height: 1 !important; padding: 0 8px !important; font-size: 12px !important; border-radius: 6px !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; box-sizing: border-box !important; }',
                '.actions > button.pick { background: #f8fafc !important; color: #334155 !important; border: 1px solid #d8e0eb !important; }',
                '.actions > button.restore { background: #eff6ff !important; color: #1d4ed8 !important; border: 1px solid #bfdbfe !important; }',
                '.ms-tab { appearance: none; border: 0; border-bottom: 2px solid transparent; background: transparent; padding: 7px 4px 8px; margin-bottom: -1px; font-size: 12.5px; font-weight: 600; color: #64748b; cursor: pointer; font-family: inherit; border-radius: 6px 6px 0 0; display: inline-flex !important; align-items: center; justify-content: center; gap: 6px; }',
                '.ms-tab-count { font-size: 10.5px !important; font-weight: 500 !important; line-height: 15px !important; padding: 0 5px !important; border-radius: 999px !important; background: #e2e8f0 !important; color: #64748b !important; }',
                '.ms-tab.active .ms-tab-count { background: #dbeafe !important; color: #1d4ed8 !important; }',
                '.ms-caption { padding: 6px 12px 4px; font-size: 11px; font-weight: 600; color: #64748b; line-height: 15px; background: #fbfcfe; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; position: sticky; top: 0; z-index: 1; width: 100%; display: flex !important; align-items: center; gap: 6px; height: 30px !important; padding: 0 12px !important; font-size: 11.5px !important; font-weight: 600 !important; line-height: 30px !important; color: #334155 !important; background: #f1f5f9 !important; border: 0 !important; border-bottom: 1px solid #e8eef5 !important; cursor: pointer; font-family: inherit; text-align: left; position: static !important; height: 28px !important; min-height: 28px !important; line-height: 28px !important; background: #f8fafc !important; }',
                '.ms-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; padding: 6px 12px; margin: 0; border-bottom: 1px solid #f1f5f9; background: #ffffff; cursor: pointer; min-height: 45px !important; padding: 5px 12px !important; gap: 8px !important; border-bottom: 1px solid #f5f7fa !important; min-height: 39px !important; padding: 4px 12px !important; }',
                '.ms-name { font-size: 12px; font-weight: 600; color: #1e293b; line-height: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12.5px !important; font-weight: 600 !important; line-height: 17px !important; font-size: 12.5px !important; line-height: 16px !important; }',
                '.ms-sub { margin-top: 2px; font-size: 11px; color: #8492a6; line-height: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px !important; font-size: 11px !important; line-height: 14px !important; color: #94a3b8 !important; margin-top: 0 !important; font-size: 11px !important; line-height: 14px !important; }',
                '.ms-right { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; gap: 6px !important; gap: 10px !important; }',
                '.ms-badge { width: 44px; box-sizing: border-box; text-align: center; font-size: 11px; line-height: 16px; padding: 1px 0; border-radius: 4px; white-space: nowrap; flex: 0 0 auto; width: 40px !important; font-size: 10.5px !important; line-height: 16px !important; width: 8px !important; min-width: 8px !important; height: 8px !important; min-height: 8px !important; padding: 0 !important; border-radius: 50% !important; font-size: 0 !important; line-height: 8px !important; box-sizing: border-box !important; }',
                '.ms-badge.on { color: #15803d; background: #dcfce7; background: #22c55e !important; }',
                '.ms-badge.off { color: #64748b; background: #f1f5f9; background: #cbd5e1 !important; }',
                '.ms-badge.idle { color: #b45309; background: #fef3c7; background: #f59e0b !important; }',
                '.panel.tab-switches .count { display: none !important; }',
                '.panel.tab-rules .list .item { min-height: 38px !important; padding: 5px 12px !important; }',
                '.panel.tab-rules .list .group-title { min-height: 28px !important; height: 28px !important; }'
            ].join('\n');
            shadow.appendChild(style);
        }

        let panelTabMode = (() => {
            try { const v = localStorage.getItem('douyin-merged:panel-tab:v1'); return v === 'rules' || v === 'switches' ? v : 'switches'; } catch (_) { return 'switches'; }
        })();
        const groupUiRefs = [];

        function applyPanelTabMode() {
            const shadow = CleanerModule.getShadowRoot();
            if (!shadow) return;
            const isSw = panelTabMode === 'switches';
            const msEl = shadow.getElementById('ms-switch-panel');
            if (msEl) msEl.classList.toggle('dy-tab-hidden', !isSw);
            const panel = shadow.querySelector('.panel');
            if (panel) {
                panel.classList.toggle('tab-switches', isSw);
                panel.classList.toggle('tab-rules', !isSw);
            }
            for (const sel of ['.actions', '.notice', '.list']) {
                const el = shadow.querySelector(sel);
                if (el) el.classList.toggle('dy-tab-hidden', isSw);
            }
            const tabsBar = shadow.getElementById('ms-panel-tabs');
            if (tabsBar) {
                for (const b of tabsBar.querySelectorAll('.ms-tab')) {
                    const active = b.getAttribute('data-dy-tab') === panelTabMode;
                    b.classList.toggle('active', active);
                    b.setAttribute('aria-selected', String(active));
                }
            }
        }

        const featureTips = {
            cleanerHide: '临时显示已隐藏内容，不删规则',
            cleanerOpacity: '控制简介与右侧半透明效果',
            vodQuality: '主站点播自动切最高画质',
            feedLiveQuality: '推荐页内嵌直播原画优先',
            feedLiveBgPlay: '切浏览器后台标签继续播放',
            liveQuality: '直播间自动切最高画质',
            liveDanmaku: '过滤送礼信息与福袋口令弹幕',
            liveGiftEffect: '自动屏蔽直播间礼物特效',
            liveIdlePause: '防长时间挂机弹窗暂停',
            liveFrameChase: '单击「追」立即同步｜开关自动重同步',
            liveHideTopBar: '隐藏右上榜单，保留主播信息',
            liveHideGiftBar: '隐藏底部礼物栏，送礼时关闭'
        };

        function mountSwitchPanel() {
            if (!cleanerBooted) return;
            const shadow = CleanerModule.getShadowRoot();
            if (!shadow) return;
            const mount = typeof CleanerModule.getPanelMountPoint === 'function' ? CleanerModule.getPanelMountPoint() : null;
            if (!mount) return;
            const { panel, beforeNode } = mount;
            ensureUnifiedPanelStyles(shadow);
            enhancePanelButtonHints();
            if (shadow.getElementById('ms-switch-panel')) { syncSwitchUI(); return; }

            const groups = [
                {
                    caption: '净化与显示', scopeType: null,
                    items: [
                        { id: 'cleanerHide', label: '净化总开关', desc: '临时显示，不删规则' },
                        { id: 'cleanerOpacity', label: '区域透明度', desc: '简介与右侧半透明' }
                    ]
                },
                {
                    caption: '推荐页 / 视频', scopeType: 'nonlive',
                    items: ['vodQuality', 'feedLiveQuality', 'feedLiveBgPlay'].map(id => ({ id, label: optFeatures[id].label, desc: optFeatures[id].desc }))
                },
                {
                    caption: '直播间', scopeType: 'live',
                    items: ['liveQuality', 'liveDanmaku', 'liveGiftEffect', 'liveIdlePause', 'liveFrameChase', 'liveHideTopBar', 'liveHideGiftBar'].map(id => ({ id, label: optFeatures[id].label, desc: optFeatures[id].desc }))
                }
            ];

            const tabsBar = document.createElement('div');
            tabsBar.className = 'ms-tabs';
            tabsBar.id = 'ms-panel-tabs';
            tabsBar.setAttribute('role', 'tablist');
            const makeTab = (mode, text, withCount) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'ms-tab' + (panelTabMode === mode ? ' active' : '');
                b.setAttribute('role', 'tab');
                b.setAttribute('data-dy-tab', mode);
                b.textContent = text;
                if (withCount) {
                    const pill = document.createElement('span');
                    pill.className = 'ms-tab-count';
                    pill.textContent = '0/0';
                    b.appendChild(pill);
                    uiRefs.set('__tabCount', { el: pill });
                }
                b.addEventListener('click', () => {
                    panelTabMode = mode;
                    try { localStorage.setItem('douyin-merged:panel-tab:v1', mode); } catch (_) {}
                    applyPanelTabMode();
                });
                return b;
            };
            tabsBar.append(makeTab('switches', '功能开关', true), makeTab('rules', '净化规则', false));

            const msPanelEl = document.createElement('section');
            msPanelEl.className = 'ms-panel';
            msPanelEl.id = 'ms-switch-panel';
            const body = document.createElement('div');
            body.className = 'ms-body';

            groupUiRefs.length = 0;
            for (const g of groups) {
                const groupEl = document.createElement('div');
                groupEl.className = 'ms-group';
                const cap = document.createElement('div');
                cap.className = 'ms-caption';
                cap.setAttribute('role', 'button');
                cap.setAttribute('tabindex', '0');
                const chev = document.createElement('span');
                chev.className = 'ms-cap-chev';
                chev.textContent = '▾';
                const capText = document.createElement('span');
                capText.className = 'ms-cap-text';
                capText.textContent = g.caption;
                const curTag = document.createElement('span');
                curTag.className = 'ms-cur-tag';
                curTag.textContent = '当前页';
                curTag.hidden = true;
                cap.append(chev, capText, curTag);

                const rowsBox = document.createElement('div');
                rowsBox.className = 'ms-group-rows';
                const toggleGroup = () => {
                    const openNext = rowsBox.hidden;
                    rowsBox.hidden = !openNext;
                    chev.textContent = openNext ? '▾' : '▸';
                };
                cap.addEventListener('click', toggleGroup);
                cap.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleGroup(); } });

                for (const item of g.items) {
                    const row = document.createElement('label');
                    row.className = 'ms-row';
                    const baseTip = featureTips[item.id] || item.desc;
                    row.title = baseTip;
                    const info = document.createElement('div');
                    info.className = 'ms-info';
                    const name = document.createElement('div');
                    name.className = 'ms-name';
                    name.textContent = item.label;
                    const sub = document.createElement('div');
                    sub.className = 'ms-sub';
                    sub.textContent = item.desc;
                    info.append(name, sub);

                    const right = document.createElement('div');
                    right.className = 'ms-right';
                    const badge = document.createElement('span');
                    badge.className = 'ms-badge off';
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.className = 'ms-check';
                    cb.setAttribute('aria-label', item.label);
                    cb.addEventListener('change', () => setFeatureEnabled(item.id, cb.checked));
                    right.append(badge, cb);
                    row.append(info, right);
                    rowsBox.appendChild(row);
                    uiRefs.set(item.id, { input: cb, status: badge, sub, row, baseTip });
                }
                groupEl.append(cap, rowsBox);
                body.appendChild(groupEl);
                groupUiRefs.push({ tag: curTag, scopeType: g.scopeType });
            }

            msPanelEl.appendChild(body);
            const actionsAnchor = panel.querySelector('.actions') || beforeNode;
            panel.insertBefore(msPanelEl, actionsAnchor);
            panel.insertBefore(tabsBar, msPanelEl);
            syncSwitchUI();
        }

        function syncSwitchUI() {
            let enabledCount = 0;
            for (const id of switchOrder) {
                if (getFeatureSwitchChecked(id)) enabledCount += 1;
            }
            const countRef = uiRefs.get('__tabCount');
            if (countRef && countRef.el) {
                const t = enabledCount + '/' + switchOrder.length;
                if (countRef.el.textContent !== t) countRef.el.textContent = t;
            }
            const liveNow = isLiveContext();
            for (const id of switchOrder) {
                const ref = uiRefs.get(id);
                if (!ref || !ref.input || !ref.input.isConnected) continue;
                const checked = getFeatureSwitchChecked(id);
                if (ref.input.checked !== checked) ref.input.checked = checked;
                const st = getFeatureRuntimeStatus(id);
                if (ref.status.textContent !== '') ref.status.textContent = '';
                if (ref.status.className !== 'ms-badge ' + st.cls) ref.status.className = 'ms-badge ' + st.cls;
                if (ref.status.title !== st.text) ref.status.title = st.text;
                const rowTip = ref.baseTip + '（' + st.text + '）';
                if (ref.row && ref.row.title !== rowTip) ref.row.title = rowTip;
                if (id === 'cleanerOpacity' && cleanerBooted) {
                    const ov = CleanerModule.getOpacityValues();
                    const subText = '简介 ' + ov.caption + '% · 右侧 ' + ov.right + '%';
                    if (ref.sub.textContent !== subText) ref.sub.textContent = subText;
                }
            }
            for (const g of groupUiRefs) {
                if (!g.tag || !g.scopeType) continue;
                const showTag = g.scopeType === 'live' ? liveNow : !liveNow;
                if (g.tag.hidden === showTag) g.tag.hidden = !showTag;
            }
            applyPanelTabMode();
            syncLiveChaseButtonVisual();
        }

        let cleanerBooted = false;
        let gateLoggedIn = false;

        function readOfficialLoginState() {
            try {
                const liveNow = isLiveContext();
                const store = pageWindow.__STORE__ || window.__STORE__;
                const us = store && store.userStore;
                const hui = us && us.headerUserInfo;
                if (hui && hui.isLogin === true) return true;
                if (us && us.isLogin === true) return true;
                if (isLiveHost && hui && typeof hui.isLogin === 'boolean') return hui.isLogin;
                if (isLiveHost && us && typeof us.isLogin === 'boolean') return us.isLogin;
                if (liveNow && !document.querySelector('header')) {
                    if (/(?:^|;\s*)(?:sessionid|sessionid_ss|sid_tt)=/i.test(document.cookie)) return true;
                    return null;
                }
                const startEl = document.querySelector('header') || document.documentElement;
                const fiberKey = startEl && Object.keys(startEl).find(k => k.startsWith('__reactFiber$'));
                let fiber = fiberKey ? startEl[fiberKey] : null;
                for (let depth = 0; fiber && depth < 120; depth += 1, fiber = fiber.return) {
                    const value = fiber.memoizedProps && fiber.memoizedProps.value;
                    if (value && value.userInfo && typeof value.userInfo.isLogin === 'boolean' && typeof value.dispatch === 'function') {
                        return value.userInfo.isLogin;
                    }
                }
                if (/(?:^|;\s*)(?:sessionid|sessionid_ss|sid_tt)=/i.test(document.cookie)) return true;
                const rawUser = localStorage.getItem('user_info');
                if (rawUser) {
                    const info = JSON.parse(rawUser);
                    if (info && (info.uid || info.id_str || info.secUid || info.sec_uid)) return true;
                }
                return null;
            } catch (_) {
                return null;
            }
        }

        let pendingBallAfterLogin = false;

        function doShowFloatingWindow(mode) {
            CleanerModule.showFloatingWindow(mode === 'panel');
            mountSwitchPanel();
            enhancePanelButtonHints();
            if (mode === 'panel') return '已显示 ☰ 悬浮球并打开悬浮窗面板';
            return '已显示 ☰ 悬浮球（点 ☰ 可展开面板）';
        }

        function startAllAfterLogin() {
            gateLoggedIn = true;
            if (!cleanerBooted) {
                cleanerBooted = true;
                CleanerModule.boot();
                CleanerModule.setMasterHide(prefs.cleanerHide);
                CleanerModule.setMasterOpacity(prefs.cleanerOpacity);
                mountSwitchPanel();
            } else {
                CleanerModule.scheduleScan(0, 'full');
                mountSwitchPanel();
            }
            for (const id of optFeatureIds) startOptFeature(id);
            startLiveChaseBarWatcher();
            syncSwitchUI();
            if (pendingBallAfterLogin) {
                pendingBallAfterLogin = false;
                doShowFloatingWindow('ball');
            }
        }

        function stopAllOnLogout() {
            gateLoggedIn = false;
            cleanupLiveChaseBarButton();
            for (const id of optFeatureIds) {
                if (isOptRunning(id)) stopOptFeature(id);
            }
            for (const [id, f] of Object.entries(optFeatures)) {
                f.configObj[f.configKey] = !!prefs[id];
            }
            syncSwitchUI();
        }

        const CMD_KEY = CORE_CFG.cmdKey;
        const ACK_KEY = CORE_CFG.ackKey;
        function replyAck(cmdId, text) {
            window.postMessage({ [ACK_KEY]: true, cmdId, text }, '*');
        }

        window.addEventListener('message', (event) => {
            const data = event.data;
            if (!data || typeof data !== 'object' || data[CMD_KEY] !== 'showBall') return;
            const cmdId = data.cmdId || 0;
            if (!cleanerBooted) {
                pendingBallAfterLogin = true;
                replyAck(cmdId, '当前尚未完成登录：已记录显示悬浮球请求，登录成功后将自动显示。');
                return;
            }
            replyAck(cmdId, doShowFloatingWindow('ball'));
        });

        window.addEventListener('keydown', (event) => {
            if (!(event.altKey && event.code === 'KeyO') || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
            const tag = (event.target && event.target.tagName || '').toLowerCase();
            if (tag === 'input' || tag === 'textarea' || (event.target && event.target.isContentEditable)) return;
            if (!cleanerBooted || !gateLoggedIn) return;
            event.preventDefault();
            const host = document.querySelector('[data-dac-ui="root"]');
            const shadow = CleanerModule.getShadowRoot();
            const panel = shadow && shadow.querySelector('.panel');
            if (!host || !panel) {
                doShowFloatingWindow('panel');
            } else if (panel.classList.contains('open')) {
                panel.classList.remove('open');
            } else {
                doShowFloatingWindow('panel');
            }
        }, true);

        let trueCount = 0;
        let falseCount = 0;
        let pendingStartTimer = 0;

        console.info('[Douyin Optimizer] 等待账号登录完成，登录前不执行 Cleaner / Optimizer 任何 hook。');
        let gateTimer = 0;
        let lastGateCheckAt = 0;
        const runGateTick = () => {
            gateTimer = setTimeout(runGateTick, gateLoggedIn ? 2000 : 700);
            const nowG = Date.now();
            if (gateLoggedIn && nowG - lastGateCheckAt < 1800) return;
            lastGateCheckAt = nowG;
            const state = readOfficialLoginState();
            if (state === true) {
                trueCount += 1;
                falseCount = 0;
                if (!gateLoggedIn) {
                    if (trueCount >= 2 && !pendingStartTimer) {
                        pendingStartTimer = setTimeout(() => {
                            pendingStartTimer = 0;
                            if (!gateLoggedIn && readOfficialLoginState() === true) {
                                console.info('[Douyin Optimizer] 已确认登录成功，启动 Cleaner 与 Optimizer 已启用功能。');
                                startAllAfterLogin();
                            }
                        }, 1200);
                    }
                }
            } else if (state === false) {
                falseCount += 1;
                trueCount = 0;
                if (pendingStartTimer) { clearTimeout(pendingStartTimer); pendingStartTimer = 0; }
                if (gateLoggedIn && falseCount >= 5) {
                    console.info('[Douyin Optimizer] 检测到退出登录，已停止全部 Optimizer hook（模块净化保持挂载）。');
                    stopAllOnLogout();
                }
            } else if (pendingStartTimer) {
                clearTimeout(pendingStartTimer);
                pendingStartTimer = 0;
                trueCount = 0;
            }
        };
        runGateTick();

        let lastModeWasLive = isLiveContext();
        setInterval(() => {
            const liveNow = isLiveContext();
            const modeChanged = liveNow !== lastModeWasLive;
            lastModeWasLive = liveNow;
            if (gateLoggedIn) {
                for (const id of optFeatureIds) {
                    const applicable = optApplicable(id);
                    const running = isOptRunning(id);
                    if (running && !applicable) {
                        stopOptFeature(id);
                        optFeatures[id].configObj[optFeatures[id].configKey] = !!prefs[id];
                    } else if (!running && applicable && prefs[id]) {
                        startOptFeature(id);
                    } else if (modeChanged) {
                        optFeatures[id].configObj[optFeatures[id].configKey] = !!prefs[id];
                    }
                }
            }
            syncSwitchUI();
            if (cleanerBooted) { try { CleanerModule.keepInViewport(); CleanerModule.syncRestoreButtonUI(); } catch (_) {} }
        }, 1000);

        window.postMessage({ [CORE_CFG.readyKey]: true }, '*');

        window.addEventListener('beforeunload', () => {
            clearTimeout(gateTimer);
            if (pendingStartTimer) clearTimeout(pendingStartTimer);
            stopAllOnLogout();
            try { if (CleanerModule && typeof CleanerModule.stop === 'function') CleanerModule.stop(); } catch (_) {}
        }, { once: true });
    }

    injectCore();
})();
