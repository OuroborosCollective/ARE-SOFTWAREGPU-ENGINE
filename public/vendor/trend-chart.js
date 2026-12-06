// \0rolldown/runtime.js
var e = Object.create, t = Object.defineProperty, n = Object.getOwnPropertyDescriptor, r = Object.getOwnPropertyNames, i = Object.getPrototypeOf, a = Object.prototype.hasOwnProperty, o = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), s = (e, n) => {
	let r = Object.setPrototypeOf({}, null);
	for (var i in e) t(r, i, {
		get: e[i],
		enumerable: !0
	});
	return n & 1 || t(r, Symbol.toStringTag, { value: "Module" }), n & 2 ? r : Object.preventExtensions(r);
}, c = (e, i, o, s) => {
	if (i && typeof i == "object" || typeof i == "function") for (let c of r(i)) !a.call(e, c) && c !== o && (s = n(i, c), t(e, c, {
		get: s && s.get && !s.configurable ? s.get : () => i[c],
		enumerable: !s || s.enumerable
	}));
	return e;
}, l = (n, r, o) => (o = n == null ? {} : e(i(n)), c(r || !n || !n.__esModule || !a.call(n, "default") ? t(o, "default", {
	value: n,
	enumerable: !0
}) : o, n)), u = /* @__PURE__ */ o(((e) => {
	function t(e, t) {
		var n = e.length;
		for (e.push(t); 0 < n;) {
			var r = n - 1 >>> 1, a = e[r];
			if (0 < i(a, t)) e[r] = t, e[n] = a, n = r;
			else break;
		}
	}
	function n(e) {
		return e.length === 0 ? null : e[0];
	}
	function r(e) {
		if (e.length === 0) return null;
		var t = e[0], n = e.pop();
		if (n !== t) {
			e[0] = n;
			for (var r = 0, a = e.length, o = a >>> 1; r < o;) {
				var s = 2 * (r + 1) - 1, c = e[s], l = s + 1, u = e[l];
				if (0 > i(c, n)) l < a && 0 > i(u, c) ? (e[r] = u, e[l] = n, r = l) : (e[r] = c, e[s] = n, r = s);
				else if (l < a && 0 > i(u, n)) e[r] = u, e[l] = n, r = l;
				else break;
			}
		}
		return t;
	}
	function i(e, t) {
		var n = e.sortIndex - t.sortIndex;
		return n === 0 ? e.id - t.id : n;
	}
	if (e.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
		var a = performance;
		e.unstable_now = function() {
			return a.now();
		};
	} else {
		var o = Date, s = o.now();
		e.unstable_now = function() {
			return o.now() - s;
		};
	}
	var c = [], l = [], u = 1, d = null, f = 3, p = !1, m = !1, h = !1, g = !1, _ = typeof setTimeout == "function" ? setTimeout : null, v = typeof clearTimeout == "function" ? clearTimeout : null, y = typeof setImmediate < "u" ? setImmediate : null;
	function b(e) {
		for (var i = n(l); i !== null;) {
			if (i.callback === null) r(l);
			else if (i.startTime <= e) r(l), i.sortIndex = i.expirationTime, t(c, i);
			else break;
			i = n(l);
		}
	}
	function x(e) {
		if (h = !1, b(e), !m) {
			if (n(c) !== null) m = !0, S || (S = !0, O());
			else {
				var t = n(l);
				t !== null && j(x, t.startTime - e);
			}
		}
	}
	var S = !1, C = -1, w = 5, T = -1;
	function E() {
		return g ? !0 : !(e.unstable_now() - T < w);
	}
	function D() {
		if (g = !1, S) {
			var t = e.unstable_now();
			T = t;
			var i = !0;
			try {
				e: {
					m = !1, h && (h = !1, v(C), C = -1), p = !0;
					var a = f;
					try {
						t: {
							for (b(t), d = n(c); d !== null && !(d.expirationTime > t && E());) {
								var o = d.callback;
								if (typeof o == "function") {
									d.callback = null, f = d.priorityLevel;
									var s = o(d.expirationTime <= t);
									if (t = e.unstable_now(), typeof s == "function") {
										d.callback = s, b(t), i = !0;
										break t;
									}
									d === n(c) && r(c), b(t);
								} else r(c);
								d = n(c);
							}
							if (d !== null) i = !0;
							else {
								var u = n(l);
								u !== null && j(x, u.startTime - t), i = !1;
							}
						}
						break e;
					} finally {
						d = null, f = a, p = !1;
					}
					i = void 0;
				}
			} finally {
				i ? O() : S = !1;
			}
		}
	}
	var O;
	if (typeof y == "function") O = function() {
		y(D);
	};
	else if (typeof MessageChannel < "u") {
		var k = new MessageChannel(), A = k.port2;
		k.port1.onmessage = D, O = function() {
			A.postMessage(null);
		};
	} else O = function() {
		_(D, 0);
	};
	function j(t, n) {
		C = _(function() {
			t(e.unstable_now());
		}, n);
	}
	e.unstable_IdlePriority = 5, e.unstable_ImmediatePriority = 1, e.unstable_LowPriority = 4, e.unstable_NormalPriority = 3, e.unstable_Profiling = null, e.unstable_UserBlockingPriority = 2, e.unstable_cancelCallback = function(e) {
		e.callback = null;
	}, e.unstable_forceFrameRate = function(e) {
		0 > e || 125 < e ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : w = 0 < e ? Math.floor(1e3 / e) : 5;
	}, e.unstable_getCurrentPriorityLevel = function() {
		return f;
	}, e.unstable_next = function(e) {
		switch (f) {
			case 1:
			case 2:
			case 3:
				var t = 3;
				break;
			default: t = f;
		}
		var n = f;
		f = t;
		try {
			return e();
		} finally {
			f = n;
		}
	}, e.unstable_requestPaint = function() {
		g = !0;
	}, e.unstable_runWithPriority = function(e, t) {
		switch (e) {
			case 1:
			case 2:
			case 3:
			case 4:
			case 5: break;
			default: e = 3;
		}
		var n = f;
		f = e;
		try {
			return t();
		} finally {
			f = n;
		}
	}, e.unstable_scheduleCallback = function(r, i, a) {
		var o = e.unstable_now();
		switch (typeof a == "object" && a ? (a = a.delay, a = typeof a == "number" && 0 < a ? o + a : o) : a = o, r) {
			case 1:
				var s = -1;
				break;
			case 2:
				s = 250;
				break;
			case 5:
				s = 0x3fffffff;
				break;
			case 4:
				s = 1e4;
				break;
			default: s = 5e3;
		}
		return s = a + s, r = {
			id: u++,
			callback: i,
			priorityLevel: r,
			startTime: a,
			expirationTime: s,
			sortIndex: -1
		}, a > o ? (r.sortIndex = a, t(l, r), n(c) === null && r === n(l) && (h ? (v(C), C = -1) : h = !0, j(x, a - o))) : (r.sortIndex = s, t(c, r), m || p || (m = !0, S || (S = !0, O()))), r;
	}, e.unstable_shouldYield = E, e.unstable_wrapCallback = function(e) {
		var t = f;
		return function() {
			var n = f;
			f = t;
			try {
				return e.apply(this, arguments);
			} finally {
				f = n;
			}
		};
	};
})), d = /* @__PURE__ */ o(((e, t) => {
	t.exports = u();
})), f = /* @__PURE__ */ o(((e) => {
	var t = Symbol.for("react.transitional.element"), n = Symbol.for("react.portal"), r = Symbol.for("react.fragment"), i = Symbol.for("react.strict_mode"), a = Symbol.for("react.profiler"), o = Symbol.for("react.consumer"), s = Symbol.for("react.context"), c = Symbol.for("react.forward_ref"), l = Symbol.for("react.suspense"), u = Symbol.for("react.memo"), d = Symbol.for("react.lazy"), f = Symbol.for("react.activity"), p = Symbol.for("react.view_transition"), m = Symbol.iterator;
	function h(e) {
		return typeof e != "object" || !e ? null : (e = m && e[m] || e["@@iterator"], typeof e == "function" ? e : null);
	}
	var g = {
		isMounted: function() {
			return !1;
		},
		enqueueForceUpdate: function() {},
		enqueueReplaceState: function() {},
		enqueueSetState: function() {}
	}, _ = Object.assign, v = {};
	function y(e, t, n) {
		this.props = e, this.context = t, this.refs = v, this.updater = n || g;
	}
	y.prototype.isReactComponent = {}, y.prototype.setState = function(e, t) {
		if (typeof e != "object" && typeof e != "function" && e != null) throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
		this.updater.enqueueSetState(this, e, t, "setState");
	}, y.prototype.forceUpdate = function(e) {
		this.updater.enqueueForceUpdate(this, e, "forceUpdate");
	};
	function b() {}
	b.prototype = y.prototype;
	function x(e, t, n) {
		this.props = e, this.context = t, this.refs = v, this.updater = n || g;
	}
	var S = x.prototype = new b();
	S.constructor = x, _(S, y.prototype), S.isPureReactComponent = !0;
	var C = Array.isArray;
	function w() {}
	var T = {
		H: null,
		A: null,
		T: null,
		S: null
	}, E = Object.prototype.hasOwnProperty;
	function D(e, n, r) {
		var i = r.ref;
		return {
			$$typeof: t,
			type: e,
			key: n,
			ref: i === void 0 ? null : i,
			props: r
		};
	}
	function O(e, t) {
		return D(e.type, t, e.props);
	}
	function k(e) {
		return typeof e == "object" && !!e && e.$$typeof === t;
	}
	function A(e) {
		var t = {
			"=": "=0",
			":": "=2"
		};
		return "$" + e.replace(/[=:]/g, function(e) {
			return t[e];
		});
	}
	var j = /\/+/g;
	function M(e, t) {
		return typeof e == "object" && e && e.key != null ? A("" + e.key) : t.toString(36);
	}
	function N(e) {
		switch (e.status) {
			case "fulfilled": return e.value;
			case "rejected": throw e.reason;
			default: switch (typeof e.status == "string" ? e.then(w, w) : (e.status = "pending", e.then(function(t) {
				e.status === "pending" && (e.status = "fulfilled", e.value = t);
			}, function(t) {
				e.status === "pending" && (e.status = "rejected", e.reason = t);
			})), e.status) {
				case "fulfilled": return e.value;
				case "rejected": throw e.reason;
			}
		}
		throw e;
	}
	function ee(e, r, i, a, o) {
		var s = typeof e;
		(s === "undefined" || s === "boolean") && (e = null);
		var c = !1;
		if (e === null) c = !0;
		else switch (s) {
			case "bigint":
			case "string":
			case "number":
				c = !0;
				break;
			case "object": switch (e.$$typeof) {
				case t:
				case n:
					c = !0;
					break;
				case d: return c = e._init, ee(c(e._payload), r, i, a, o);
			}
		}
		if (c) return o = o(e), c = a === "" ? "." + M(e, 0) : a, C(o) ? (i = "", c != null && (i = c.replace(j, "$&/") + "/"), ee(o, r, i, "", function(e) {
			return e;
		})) : o != null && (k(o) && (o = O(o, i + (o.key == null || e && e.key === o.key ? "" : ("" + o.key).replace(j, "$&/") + "/") + c)), r.push(o)), 1;
		c = 0;
		var l = a === "" ? "." : a + ":";
		if (C(e)) for (var u = 0; u < e.length; u++) a = e[u], s = l + M(a, u), c += ee(a, r, i, s, o);
		else if (u = h(e), typeof u == "function") for (e = u.call(e), u = 0; !(a = e.next()).done;) a = a.value, s = l + M(a, u++), c += ee(a, r, i, s, o);
		else if (s === "object") {
			if (typeof e.then == "function") return ee(N(e), r, i, a, o);
			throw r = String(e), Error("Objects are not valid as a React child (found: " + (r === "[object Object]" ? "object with keys {" + Object.keys(e).join(", ") + "}" : r) + "). If you meant to render a collection of children, use an array instead.");
		}
		return c;
	}
	function P(e, t, n) {
		if (e == null) return e;
		var r = [], i = 0;
		return ee(e, r, "", "", function(e) {
			return t.call(n, e, i++);
		}), r;
	}
	function te(e) {
		if (e._status === -1) {
			var t = (0, e._result)();
			t.then(function(n) {
				(e._status === 0 || e._status === -1) && (e._status = 1, e._result = n, t.status === void 0 && (t.status = "fulfilled", t.value = n));
			}, function(n) {
				(e._status === 0 || e._status === -1) && (e._status = 2, e._result = n, t.status === void 0 && (t.status = "rejected", t.reason = n));
			}), e._status === -1 && (e._status = 0, e._result = t);
		}
		if (e._status === 1) return e._result.default;
		throw e._result;
	}
	var ne = typeof reportError == "function" ? reportError : function(e) {
		if (typeof window == "object" && typeof window.ErrorEvent == "function") {
			var t = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: typeof e == "object" && e && typeof e.message == "string" ? String(e.message) : String(e),
				error: e
			});
			if (!window.dispatchEvent(t)) return;
		} else if (typeof process == "object" && typeof process.emit == "function") {
			process.emit("uncaughtException", e);
			return;
		}
		console.error(e);
	};
	function re(e) {
		var t = T.T, n = {};
		n.types = t === null ? null : t.types, T.T = n;
		try {
			var r = e(), i = T.S;
			i !== null && i(n, r), typeof r == "object" && r && typeof r.then == "function" && r.then(w, ne);
		} catch (e) {
			ne(e);
		} finally {
			t !== null && n.types !== null && (t.types = n.types), T.T = t;
		}
	}
	function ie(e) {
		var t = T.T;
		if (t !== null) {
			var n = t.types;
			n === null ? t.types = [e] : n.indexOf(e) === -1 && n.push(e);
		} else re(ie.bind(null, e));
	}
	var ae = {
		map: P,
		forEach: function(e, t, n) {
			P(e, function() {
				t.apply(this, arguments);
			}, n);
		},
		count: function(e) {
			var t = 0;
			return P(e, function() {
				t++;
			}), t;
		},
		toArray: function(e) {
			return P(e, function(e) {
				return e;
			}) || [];
		},
		only: function(e) {
			if (!k(e)) throw Error("React.Children.only expected to receive a single React element child.");
			return e;
		}
	};
	e.Activity = f, e.Children = ae, e.Component = y, e.Fragment = r, e.Profiler = a, e.PureComponent = x, e.StrictMode = i, e.Suspense = l, e.ViewTransition = p, e.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = T, e.__COMPILER_RUNTIME = {
		__proto__: null,
		c: function(e) {
			return T.H.useMemoCache(e);
		}
	}, e.addTransitionType = ie, e.cache = function(e) {
		return function() {
			return e.apply(null, arguments);
		};
	}, e.cacheSignal = function() {
		return null;
	}, e.cloneElement = function(e, t, n) {
		if (e == null) throw Error("The argument must be a React element, but you passed " + e + ".");
		var r = _({}, e.props), i = e.key;
		if (t != null) for (a in t.key !== void 0 && (i = "" + t.key), t) !E.call(t, a) || a === "key" || a === "__self" || a === "__source" || a === "ref" && t.ref === void 0 || (r[a] = t[a]);
		var a = arguments.length - 2;
		if (a === 1) r.children = n;
		else if (1 < a) {
			for (var o = Array(a), s = 0; s < a; s++) o[s] = arguments[s + 2];
			r.children = o;
		}
		return D(e.type, i, r);
	}, e.createContext = function(e) {
		return e = {
			$$typeof: s,
			_currentValue: e,
			_currentValue2: e,
			_threadCount: 0,
			Provider: null,
			Consumer: null
		}, e.Provider = e, e.Consumer = {
			$$typeof: o,
			_context: e
		}, e;
	}, e.createElement = function(e, t, n) {
		var r, i = {}, a = null;
		if (t != null) for (r in t.key !== void 0 && (a = "" + t.key), t) E.call(t, r) && r !== "key" && r !== "__self" && r !== "__source" && (i[r] = t[r]);
		var o = arguments.length - 2;
		if (o === 1) i.children = n;
		else if (1 < o) {
			for (var s = Array(o), c = 0; c < o; c++) s[c] = arguments[c + 2];
			i.children = s;
		}
		if (e && e.defaultProps) for (r in o = e.defaultProps, o) i[r] === void 0 && (i[r] = o[r]);
		return D(e, a, i);
	}, e.createRef = function() {
		return { current: null };
	}, e.forwardRef = function(e) {
		return {
			$$typeof: c,
			render: e
		};
	}, e.isValidElement = k, e.lazy = function(e) {
		return {
			$$typeof: d,
			_payload: {
				_status: -1,
				_result: e
			},
			_init: te
		};
	}, e.memo = function(e, t) {
		return {
			$$typeof: u,
			type: e,
			compare: t === void 0 ? null : t
		};
	}, e.startTransition = re, e.unstable_useCacheRefresh = function() {
		return T.H.useCacheRefresh();
	}, e.use = function(e) {
		return T.H.use(e);
	}, e.useActionState = function(e, t, n) {
		return T.H.useActionState(e, t, n);
	}, e.useCallback = function(e, t) {
		return T.H.useCallback(e, t);
	}, e.useContext = function(e) {
		return T.H.useContext(e);
	}, e.useDebugValue = function() {}, e.useDeferredValue = function(e, t) {
		return T.H.useDeferredValue(e, t);
	}, e.useEffect = function(e, t) {
		return T.H.useEffect(e, t);
	}, e.useEffectEvent = function(e) {
		return T.H.useEffectEvent(e);
	}, e.useId = function() {
		return T.H.useId();
	}, e.useImperativeHandle = function(e, t, n) {
		return T.H.useImperativeHandle(e, t, n);
	}, e.useInsertionEffect = function(e, t) {
		return T.H.useInsertionEffect(e, t);
	}, e.useLayoutEffect = function(e, t) {
		return T.H.useLayoutEffect(e, t);
	}, e.useMemo = function(e, t) {
		return T.H.useMemo(e, t);
	}, e.useOptimistic = function(e, t) {
		return T.H.useOptimistic(e, t);
	}, e.useReducer = function(e, t, n) {
		return T.H.useReducer(e, t, n);
	}, e.useRef = function(e) {
		return T.H.useRef(e);
	}, e.useState = function(e) {
		return T.H.useState(e);
	}, e.useSyncExternalStore = function(e, t, n) {
		return T.H.useSyncExternalStore(e, t, n);
	}, e.useTransition = function() {
		return T.H.useTransition();
	}, e.version = "19.3.1";
})), p = /* @__PURE__ */ o(((e, t) => {
	t.exports = f();
})), m = /* @__PURE__ */ o(((e) => {
	var t = p();
	function n(e) {
		var t = "https://react.dev/errors/" + e;
		if (1 < arguments.length) {
			t += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var n = 2; n < arguments.length; n++) t += "&args[]=" + encodeURIComponent(arguments[n]);
		}
		return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function r() {}
	var i = {
		d: {
			f: r,
			r: function() {
				throw Error(n(522));
			},
			D: r,
			C: r,
			L: r,
			m: r,
			X: r,
			S: r,
			M: r
		},
		p: 0,
		findDOMNode: null
	}, a = Symbol.for("react.portal"), o = Symbol.for("react.recoverable"), s = Symbol.for("react.optimistic_key");
	function c(e, t, n) {
		var r = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
		return {
			$$typeof: a,
			key: r == null ? null : r === s ? s : "" + r,
			children: e,
			containerInfo: t,
			implementation: n
		};
	}
	var l = t.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	function u(e, t) {
		if (e === "font") return "";
		if (typeof t == "string") return t === "use-credentials" ? t : "";
	}
	e.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = i, e.browser = function(e) {
		return {
			$$typeof: o,
			_reason: e
		};
	}, e.createPortal = function(e, t) {
		var r = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
		if (!t || t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11) throw Error(n(299));
		return c(e, t, null, r);
	}, e.flushSync = function(e) {
		var t = l.T, n = i.p;
		try {
			if (l.T = null, i.p = 2, e) return e();
		} finally {
			l.T = t, i.p = n, i.d.f();
		}
	}, e.preconnect = function(e, t) {
		typeof e == "string" && (t ? (t = t.crossOrigin, t = typeof t == "string" ? t === "use-credentials" ? t : "" : void 0) : t = null, i.d.C(e, t));
	}, e.prefetchDNS = function(e) {
		typeof e == "string" && i.d.D(e);
	}, e.preinit = function(e, t) {
		if (typeof e == "string" && t && typeof t.as == "string") {
			var n = t.as, r = u(n, t.crossOrigin), a = typeof t.integrity == "string" ? t.integrity : void 0, o = typeof t.fetchPriority == "string" ? t.fetchPriority : void 0;
			n === "style" ? i.d.S(e, typeof t.precedence == "string" ? t.precedence : void 0, {
				crossOrigin: r,
				integrity: a,
				fetchPriority: o
			}) : n === "script" && i.d.X(e, {
				crossOrigin: r,
				integrity: a,
				fetchPriority: o,
				nonce: typeof t.nonce == "string" ? t.nonce : void 0
			});
		}
	}, e.preinitModule = function(e, t) {
		if (typeof e == "string") {
			if (typeof t == "object" && t) {
				if (t.as == null || t.as === "script") {
					var n = u(t.as, t.crossOrigin);
					i.d.M(e, {
						crossOrigin: n,
						integrity: typeof t.integrity == "string" ? t.integrity : void 0,
						nonce: typeof t.nonce == "string" ? t.nonce : void 0,
						fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
					});
				}
			} else t ?? i.d.M(e);
		}
	}, e.preload = function(e, t) {
		if (typeof e == "string" && typeof t == "object" && t && typeof t.as == "string") {
			var n = t.as, r = u(n, t.crossOrigin);
			i.d.L(e, n, {
				crossOrigin: r,
				integrity: typeof t.integrity == "string" ? t.integrity : void 0,
				nonce: typeof t.nonce == "string" ? t.nonce : void 0,
				type: typeof t.type == "string" ? t.type : void 0,
				fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0,
				referrerPolicy: typeof t.referrerPolicy == "string" ? t.referrerPolicy : void 0,
				imageSrcSet: typeof t.imageSrcSet == "string" ? t.imageSrcSet : void 0,
				imageSizes: typeof t.imageSizes == "string" ? t.imageSizes : void 0,
				media: typeof t.media == "string" ? t.media : void 0
			});
		}
	}, e.preloadModule = function(e, t) {
		if (typeof e == "string") {
			if (t) {
				var n = u(t.as, t.crossOrigin);
				i.d.m(e, {
					as: typeof t.as == "string" && t.as !== "script" ? t.as : void 0,
					crossOrigin: n,
					integrity: typeof t.integrity == "string" ? t.integrity : void 0,
					nonce: typeof t.nonce == "string" ? t.nonce : void 0,
					fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
				});
			} else i.d.m(e);
		}
	}, e.requestFormReset = function(e) {
		i.d.r(e);
	}, e.unstable_batchedUpdates = function(e, t) {
		return e(t);
	}, e.useFormState = function(e, t, n) {
		return l.H.useFormState(e, t, n);
	}, e.useFormStatus = function() {
		return l.H.useHostTransitionStatus();
	}, e.version = "19.3.1";
})), h = /* @__PURE__ */ o(((e, t) => {
	function n() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u" && typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE == "function") try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n);
		} catch (e) {
			console.error(e);
		}
	}
	n(), t.exports = m();
})), g = /* @__PURE__ */ o(((e) => {
	var t = d(), n = p(), r = h();
	function i(e) {
		var t = "https://react.dev/errors/" + e;
		if (1 < arguments.length) {
			t += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var n = 2; n < arguments.length; n++) t += "&args[]=" + encodeURIComponent(arguments[n]);
		}
		return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function a(e) {
		return !(!e || e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11);
	}
	function o(e) {
		for (var t = e, n = t; n && !n.alternate;) t = n, t.flags & 4098 && (e = t.return), n = t.return;
		for (; t.return;) t = t.return;
		return t.tag === 3 ? e : null;
	}
	function s(e) {
		if (e.tag === 13) {
			var t = e.memoizedState;
			if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
		}
		return null;
	}
	function c(e) {
		if (e.tag === 31) {
			var t = e.memoizedState;
			if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
		}
		return null;
	}
	function l(e) {
		if (o(e) !== e) throw Error(i(188));
	}
	function u(e) {
		var t = e.alternate;
		if (!t) {
			if (t = o(e), t === null) throw Error(i(188));
			return t === e ? e : null;
		}
		for (var n = e, r = t;;) {
			var a = n.return;
			if (a === null) break;
			var s = a.alternate;
			if (s === null) {
				if (r = a.return, r !== null) {
					n = r;
					continue;
				}
				break;
			}
			if (a.child === s.child) {
				for (s = a.child; s;) {
					if (s === n) return l(a), e;
					if (s === r) return l(a), t;
					s = s.sibling;
				}
				throw Error(i(188));
			}
			if (n.return !== r.return) n = a, r = s;
			else {
				for (var c = !1, u = a.child; u;) {
					if (u === n) {
						c = !0, n = a, r = s;
						break;
					}
					if (u === r) {
						c = !0, r = a, n = s;
						break;
					}
					u = u.sibling;
				}
				if (!c) {
					for (u = s.child; u;) {
						if (u === n) {
							c = !0, n = s, r = a;
							break;
						}
						if (u === r) {
							c = !0, r = s, n = a;
							break;
						}
						u = u.sibling;
					}
					if (!c) throw Error(i(189));
				}
			}
			if (n.alternate !== r) throw Error(i(190));
		}
		if (n.tag !== 3) throw Error(i(188));
		return n.stateNode.current === n ? e : t;
	}
	function f(e) {
		var t = e.tag;
		if (t === 5 || t === 26 || t === 27 || t === 6) return e;
		for (e = e.child; e !== null;) {
			if (t = f(e), t !== null) return t;
			e = e.sibling;
		}
		return null;
	}
	function m(e, t, n, r, i, a) {
		for (; e !== null;) {
			if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && n(e, r, i, a) || (e.tag !== 22 || e.memoizedState === null) && (t || e.tag !== 5 && e.tag !== 27) && m(e.child, t, n, r, i, a)) return !0;
			e = e.sibling;
		}
		return !1;
	}
	function g(e) {
		for (e = e.return; e !== null;) {
			if (e.tag === 3 || e.tag === 5 || e.tag === 27) return e;
			e = e.return;
		}
		return null;
	}
	function _(e) {
		var t = !1;
		for (e = e.return; e !== null && (e.tag === 4 && (t = !0), e.tag !== 3 && e.tag !== 5 && e.tag !== 27);) e = e.return;
		return t;
	}
	function v(e) {
		var t = [null, null], n = g(e);
		return n === null || y(t, e, n.child, { foundSelf: !1 }), t;
	}
	function y(e, t, n, r) {
		for (; n !== null;) {
			if (n === t) r.foundSelf = !0;
			else if (n.tag === 5 || n.tag === 27 || n.tag === 6) {
				if (r.foundSelf) return e[1] = n, !0;
				e[0] = n;
			} else if ((n.tag !== 22 || n.memoizedState === null) && y(e, t, n.child, r)) return !0;
			n = n.sibling;
		}
		return !1;
	}
	function b(e) {
		switch (e.tag) {
			case 5:
			case 27:
			case 6: return e.stateNode;
			case 3: return e.stateNode.containerInfo;
			default: throw Error(i(559));
		}
	}
	var x = null, S = null;
	function C(e, t, n) {
		return e === n || e === t && (x = e, !0);
	}
	function w(e, t, n) {
		return e === n ? (S = e, !1) : e === t && (S !== null && (x = e), !0);
	}
	function T(e) {
		if (e === null) return null;
		do
			e = e === null ? null : e.return;
		while (e && e.tag !== 5 && e.tag !== 27 && e.tag !== 3);
		return e || null;
	}
	function E(e, t, n) {
		for (var r = 0, i = e; i; i = n(i)) r++;
		i = 0;
		for (var a = t; a; a = n(a)) i++;
		for (; 0 < r - i;) e = n(e), r--;
		for (; 0 < i - r;) t = n(t), i--;
		for (; r--;) {
			if (e === t || t !== null && e === t.alternate) return e;
			e = n(e), t = n(t);
		}
		return null;
	}
	var D = Object.assign, O = Symbol.for("react.element"), k = Symbol.for("react.transitional.element"), A = Symbol.for("react.portal"), j = Symbol.for("react.fragment"), M = Symbol.for("react.strict_mode"), N = Symbol.for("react.profiler"), ee = Symbol.for("react.consumer"), P = Symbol.for("react.context"), te = Symbol.for("react.forward_ref"), ne = Symbol.for("react.suspense"), re = Symbol.for("react.suspense_list"), ie = Symbol.for("react.memo"), ae = Symbol.for("react.lazy"), oe = Symbol.for("react.activity"), se = Symbol.for("react.legacy_hidden"), ce = Symbol.for("react.memo_cache_sentinel"), le = Symbol.for("react.view_transition"), ue = Symbol.for("react.recoverable"), de = Symbol.iterator;
	function fe(e) {
		return typeof e != "object" || !e ? null : (e = de && e[de] || e["@@iterator"], typeof e == "function" ? e : null);
	}
	var pe = Symbol.for("react.client.reference");
	function me(e) {
		if (e == null) return null;
		if (typeof e == "function") return e.$$typeof === pe ? null : e.displayName || e.name || null;
		if (typeof e == "string") return e;
		switch (e) {
			case j: return "Fragment";
			case N: return "Profiler";
			case M: return "StrictMode";
			case ne: return "Suspense";
			case re: return "SuspenseList";
			case oe: return "Activity";
			case le: return "ViewTransition";
		}
		if (typeof e == "object") switch (e.$$typeof) {
			case A: return "Portal";
			case P: return e.displayName || "Context";
			case ee: return (e._context.displayName || "Context") + ".Consumer";
			case te:
				var t = e.render;
				return e = e.displayName, e ||= (e = t.displayName || t.name || "", e === "" ? "ForwardRef" : "ForwardRef(" + e + ")"), e;
			case ie: return t = e.displayName || null, t === null ? me(e.type) || "Memo" : t;
			case ae:
				t = e._payload, e = e._init;
				try {
					return me(e(t));
				} catch {}
		}
		return null;
	}
	var he = Array.isArray, F = n.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, I = r.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, ge = {
		pending: !1,
		data: null,
		method: null,
		action: null
	}, _e = [], ve = -1;
	function ye(e) {
		return { current: e };
	}
	function be(e) {
		0 > ve || (e.current = _e[ve], _e[ve] = null, ve--);
	}
	function L(e, t) {
		ve++, _e[ve] = e.current, e.current = t;
	}
	var xe = ye(null), Se = ye(null), Ce = ye(null), we = ye(null);
	function Te(e, t) {
		switch (L(Ce, t), L(Se, e), L(xe, null), t.nodeType) {
			case 9:
			case 11:
				e = (e = t.documentElement) && (e = e.namespaceURI) ? dp(e) : 0;
				break;
			default: if (e = t.tagName, t = t.namespaceURI) t = dp(t), e = fp(t, e);
			else switch (e) {
				case "svg":
					e = 1;
					break;
				case "math":
					e = 2;
					break;
				default: e = 0;
			}
		}
		be(xe), L(xe, e);
	}
	function Ee() {
		be(xe), be(Se), be(Ce);
	}
	function De(e) {
		var t = e.memoizedState;
		t !== null && (sh._currentValue = t.memoizedState, L(we, e)), t = xe.current;
		var n = fp(t, e.type);
		t !== n && (L(Se, e), L(xe, n));
	}
	function Oe(e) {
		Se.current === e && (be(xe), be(Se)), we.current === e && (be(we), sh._currentValue = ge);
	}
	var ke, Ae;
	function je(e) {
		if (ke === void 0) try {
			throw Error();
		} catch (e) {
			var t = e.stack.trim().match(/\n( *(at )?)/);
			ke = t && t[1] || "", Ae = -1 < e.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < e.stack.indexOf("@") ? "@unknown:0:0" : "";
		}
		return "\n" + ke + e + Ae;
	}
	var Me = !1;
	function Ne(e, t) {
		if (!e || Me) return "";
		Me = !0;
		var n = Error.prepareStackTrace;
		Error.prepareStackTrace = void 0;
		try {
			var r = { DetermineComponentFrameRoot: function() {
				try {
					if (t) {
						var n = function() {
							throw Error();
						};
						if (Object.defineProperty(n.prototype, "props", { set: function() {
							throw Error();
						} }), typeof Reflect == "object" && Reflect.construct) {
							try {
								Reflect.construct(n, []);
							} catch (e) {
								var r = e;
							}
							Reflect.construct(e, [], n);
						} else {
							try {
								n.call();
							} catch (e) {
								r = e;
							}
							n = !1;
							try {
								var i = Object.getOwnPropertyDescriptor(e.prototype, "props");
								Object.defineProperty(e.prototype, "props", {
									configurable: !0,
									set: function() {
										throw Error();
									}
								}), n = !0, new e();
							} finally {
								n && (i === void 0 ? delete e.prototype.props : Object.defineProperty(e.prototype, "props", i));
							}
						}
					} else {
						try {
							throw Error();
						} catch (e) {
							r = e;
						}
						(n = e()) && typeof n.catch == "function" && n.catch(function() {});
					}
				} catch (e) {
					if (e && r && typeof e.stack == "string") return [e.stack, r.stack];
				}
				return [null, null];
			} };
			r.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
			var i = Object.getOwnPropertyDescriptor(r.DetermineComponentFrameRoot, "name");
			i && i.configurable && Object.defineProperty(r.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
			var a = r.DetermineComponentFrameRoot(), o = a[0], s = a[1];
			if (o && s) {
				var c = o.split("\n"), l = s.split("\n");
				for (i = r = 0; r < c.length && !c[r].includes("DetermineComponentFrameRoot");) r++;
				for (; i < l.length && !l[i].includes("DetermineComponentFrameRoot");) i++;
				if (r === c.length || i === l.length) for (r = c.length - 1, i = l.length - 1; 1 <= r && 0 <= i && c[r] !== l[i];) i--;
				for (; 1 <= r && 0 <= i; r--, i--) if (c[r] !== l[i]) {
					if (r !== 1 || i !== 1) do
						if (r--, i--, 0 > i || c[r] !== l[i]) {
							var u = "\n" + c[r].replace(" at new ", " at ");
							return e.displayName && u.includes("<anonymous>") && (u = u.replace("<anonymous>", e.displayName)), u;
						}
					while (1 <= r && 0 <= i);
					break;
				}
			}
		} finally {
			Me = !1, Error.prepareStackTrace = n;
		}
		return (n = e ? e.displayName || e.name : "") ? je(n) : "";
	}
	function Pe(e, t) {
		switch (e.tag) {
			case 26:
			case 27:
			case 5: return je(e.type);
			case 16: return je("Lazy");
			case 13: return e.child !== t && t !== null ? je("Suspense Fallback") : je("Suspense");
			case 19: return je("SuspenseList");
			case 0:
			case 15: return Ne(e.type, !1);
			case 11: return Ne(e.type.render, !1);
			case 1: return Ne(e.type, !0);
			case 31: return je("Activity");
			case 30: return je("ViewTransition");
			default: return "";
		}
	}
	function Fe(e) {
		try {
			var t = "", n = null;
			do
				t += Pe(e, n), n = e, e = e.return;
			while (e);
			return t;
		} catch (e) {
			return "\nError generating stack: " + e.message + "\n" + e.stack;
		}
	}
	var Ie = Object.prototype.hasOwnProperty, Le = t.unstable_scheduleCallback, Re = t.unstable_cancelCallback, ze = t.unstable_shouldYield, Be = t.unstable_requestPaint, Ve = t.unstable_now, He = t.unstable_getCurrentPriorityLevel, Ue = t.unstable_ImmediatePriority, We = t.unstable_UserBlockingPriority, Ge = t.unstable_NormalPriority, Ke = t.unstable_LowPriority, qe = t.unstable_IdlePriority, Je = t.log, Ye = t.unstable_setDisableYieldValue, Xe = null, R = null;
	function Ze(e) {
		if (typeof Je == "function" && Ye(e), R && typeof R.setStrictMode == "function") try {
			R.setStrictMode(Xe, e);
		} catch {}
	}
	var Qe = Math.clz32 ? Math.clz32 : tt, $e = Math.log, et = Math.LN2;
	function tt(e) {
		return e >>>= 0, e === 0 ? 32 : 31 - ($e(e) / et | 0) | 0;
	}
	var nt = 256, rt = 262144, it = 4194304;
	function at(e) {
		var t = e & 42;
		if (t !== 0) return t;
		switch (e & -e) {
			case 1: return 1;
			case 2: return 2;
			case 4: return 4;
			case 8: return 8;
			case 16: return 16;
			case 32: return 32;
			case 64: return 64;
			case 128: return 128;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072: return e & -e;
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return e & 3932160;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return e & 62914560;
			case 67108864: return 67108864;
			case 0x8000000: return 0x8000000;
			case 268435456: return 268435456;
			case 536870912: return 536870912;
			case 0x40000000: return 0;
			default: return e;
		}
	}
	function ot(e, t, n) {
		var r = e.pendingLanes;
		if (r === 0) return 0;
		var i = 0, a = e.suspendedLanes, o = e.pingedLanes;
		e = e.warmLanes;
		var s = r & 0x7ffffff;
		return s === 0 ? (s = r & ~a, s === 0 ? o === 0 ? n || (n = r & ~e, n !== 0 && (i = at(n))) : i = at(o) : i = at(s)) : (r = s & ~a, r === 0 ? (o &= s, o === 0 ? n || (n = s & ~e, n !== 0 && (i = at(n))) : i = at(o)) : i = at(r)), i === 0 ? 0 : t !== 0 && t !== i && (t & a) === 0 && (a = i & -i, n = t & -t, a >= n || a === 32 && n & 4194048) ? t : i;
	}
	function st(e, t) {
		return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0;
	}
	function ct(e, t) {
		t & 8 && (t |= t & 32);
		var n = e.entangledLanes;
		if (n !== 0) for (e = e.entanglements, n &= t; 0 < n;) {
			var r = 31 - Qe(n), i = 1 << r;
			t |= e[r], n &= ~i;
		}
		return t;
	}
	function lt(e, t) {
		switch (e) {
			case 1:
			case 2:
			case 4:
			case 8:
			case 64: return t + 250;
			case 16:
			case 32:
			case 128:
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return t + 5e3;
			default: return -1;
		}
	}
	function ut() {
		var e = it;
		return it <<= 1, !(it & 62914560) && (it = 4194304), e;
	}
	function dt(e) {
		for (var t = [], n = 0; 31 > n; n++) t.push(e);
		return t;
	}
	function ft(e, t) {
		e.pendingLanes |= t, t !== 268435456 && (e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0);
	}
	function pt(e, t, n, r, i, a) {
		var o = e.pendingLanes;
		e.pendingLanes = n, e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0, e.expiredLanes &= n, e.entangledLanes &= n, e.errorRecoveryDisabledLanes &= n, e.shellSuspendCounter = 0;
		var s = e.entanglements, c = e.expirationTimes, l = e.hiddenUpdates;
		for (n = o & ~n; 0 < n;) {
			var u = 31 - Qe(n), d = 1 << u;
			s[u] = 0, c[u] = -1;
			var f = l[u];
			if (f !== null) for (l[u] = null, u = 0; u < f.length; u++) {
				var p = f[u];
				p !== null && (p.lane &= -536870913);
			}
			n &= ~d;
		}
		r !== 0 && mt(e, r, 0), a !== 0 && i === 0 && e.tag !== 0 && (e.suspendedLanes |= a & ~(o & ~t));
	}
	function mt(e, t, n) {
		e.pendingLanes |= t, e.suspendedLanes &= ~t;
		var r = 31 - Qe(t);
		e.entangledLanes |= t, e.entanglements[r] = e.entanglements[r] | 0x40000000 | n & 261930;
	}
	function ht(e, t) {
		var n = e.entangledLanes |= t;
		for (e = e.entanglements; n;) {
			var r = 31 - Qe(n), i = 1 << r;
			i & t | e[r] & t && (e[r] |= t), n &= ~i;
		}
	}
	function gt(e, t) {
		var n = t & -t;
		return n = n & 42 ? 1 : _t(n), (n & (e.suspendedLanes | t)) === 0 ? n : 0;
	}
	function _t(e) {
		switch (e) {
			case 2:
				e = 1;
				break;
			case 8:
				e = 4;
				break;
			case 32:
				e = 16;
				break;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152:
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432:
				e = 128;
				break;
			case 268435456:
				e = 0x8000000;
				break;
			default: e = 0;
		}
		return e;
	}
	function vt(e) {
		return e &= -e, 2 < e ? 8 < e ? e & 0x7ffffff ? 32 : 268435456 : 8 : 2;
	}
	function yt() {
		var e = I.p;
		return e === 0 ? (e = window.event, e === void 0 ? 32 : Ch(e.type)) : e;
	}
	function bt(e, t) {
		var n = I.p;
		try {
			return I.p = e, t();
		} finally {
			I.p = n;
		}
	}
	var xt = Math.random().toString(36).slice(2), St = "__reactFiber$" + xt, Ct = "__reactProps$" + xt, wt = "__reactContainer$" + xt, Tt = "__reactEvents$" + xt, Et = "__reactListeners$" + xt, Dt = "__reactHandles$" + xt, Ot = "__reactResources$" + xt, kt = "__reactMarker$" + xt, At = "__reactLoad$" + xt;
	function jt(e) {
		delete e[St], delete e[Ct], delete e[Et], delete e[Dt];
	}
	function Mt(e) {
		var t;
		if (t = e[St]) return t;
		for (var n = e.parentNode; n;) {
			if (t = n[wt] || n[St]) {
				if (n = t.alternate, t.child !== null || n !== null && n.child !== null) for (e = pm(e); e !== null;) {
					if (n = e[St]) return n;
					e = pm(e);
				}
				return t;
			}
			e = n, n = e.parentNode;
		}
		return null;
	}
	function Nt(e) {
		if (e = e[St] || e[wt]) {
			var t = e.tag;
			if (t === 5 || t === 6 || t === 13 || t === 31 || t === 26 || t === 27 || t === 3) return e;
		}
		return null;
	}
	function Pt(e) {
		var t = e.tag;
		if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode;
		throw Error(i(33));
	}
	function Ft(e) {
		var t = e[Ot];
		return t ||= e[Ot] = {
			hoistableStyles: /* @__PURE__ */ new Map(),
			hoistableScripts: /* @__PURE__ */ new Map()
		}, t;
	}
	function It(e) {
		e[kt] = !0;
	}
	function Lt(e) {
		e[At] = void 0;
	}
	var Rt = /* @__PURE__ */ new Set(), zt = {};
	function Bt(e, t) {
		Vt(e, t), Vt(e + "Capture", t);
	}
	function Vt(e, t) {
		for (zt[e] = t, e = 0; e < t.length; e++) Rt.add(t[e]);
	}
	var Ht = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"), Ut = {}, Wt = {};
	function Gt(e) {
		return Ie.call(Wt, e) ? !0 : Ie.call(Ut, e) ? !1 : Ht.test(e) ? Wt[e] = !0 : (Ut[e] = !0, !1);
	}
	var z = !1;
	function Kt() {
		var e = z;
		return z = !1, e;
	}
	function qt(e, t, n) {
		if (Gt(t)) {
			if (n === null) e.removeAttribute(t);
			else {
				switch (typeof n) {
					case "undefined":
					case "function":
					case "symbol":
						e.removeAttribute(t);
						return;
					case "boolean":
						var r = t.toLowerCase().slice(0, 5);
						if (r !== "data-" && r !== "aria-") {
							e.removeAttribute(t);
							return;
						}
				}
				e.setAttribute(t, n);
			}
		}
	}
	function Jt(e, t, n) {
		if (n === null) e.removeAttribute(t);
		else {
			switch (typeof n) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					e.removeAttribute(t);
					return;
			}
			e.setAttribute(t, n);
		}
	}
	function Yt(e, t, n, r) {
		if (r === null) e.removeAttribute(n);
		else {
			switch (typeof r) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					e.removeAttribute(n);
					return;
			}
			e.setAttributeNS(t, n, r);
		}
	}
	function Xt(e) {
		switch (typeof e) {
			case "bigint":
			case "boolean":
			case "number":
			case "string":
			case "undefined":
			case "object": return e;
			default: return "";
		}
	}
	function Zt(e) {
		var t = e.type;
		return (e = e.nodeName) && e.toLowerCase() === "input" && (t === "checkbox" || t === "radio");
	}
	function Qt(e, t, n) {
		var r = Object.getOwnPropertyDescriptor(e.constructor.prototype, t);
		if (!e.hasOwnProperty(t) && r !== void 0 && typeof r.get == "function" && typeof r.set == "function") {
			var i = r.get, a = r.set;
			return Object.defineProperty(e, t, {
				configurable: !0,
				get: function() {
					return i.call(this);
				},
				set: function(e) {
					n = "" + e, a.call(this, e);
				}
			}), Object.defineProperty(e, t, { enumerable: r.enumerable }), {
				getValue: function() {
					return n;
				},
				setValue: function(e) {
					n = "" + e;
				},
				stopTracking: function() {
					e._valueTracker = null, delete e[t];
				}
			};
		}
	}
	function $t(e) {
		if (!e._valueTracker) {
			var t = Zt(e) ? "checked" : "value";
			e._valueTracker = Qt(e, t, "" + e[t]);
		}
	}
	function en(e) {
		if (!e) return !1;
		var t = e._valueTracker;
		if (!t) return !0;
		var n = t.getValue(), r = "";
		return e && (r = Zt(e) ? e.checked ? "true" : "false" : e.value), e = r, e !== n && (t.setValue(e), !0);
	}
	var tn = /[\n"\\]/g;
	function nn(e) {
		return e.replace(tn, function(e) {
			return "\\" + e.charCodeAt(0).toString(16) + " ";
		});
	}
	function rn(e, t, n, r, i, a, o, s) {
		e.name = "", o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" ? e.type = o : e.removeAttribute("type"), t == null ? o !== "submit" && o !== "reset" || e.removeAttribute("value") : o === "number" ? (t === 0 && e.value === "" || e.value != t) && (e.value = "" + Xt(t)) : e.value !== "" + Xt(t) && (e.value = "" + Xt(t)), t == null ? n == null ? r != null && e.removeAttribute("value") : on(e, Xt(n)) : o === "number" && e.value == t ? on(e, Xt(e.value)) : on(e, Xt(t)), i == null && a != null && (e.defaultChecked = !!a), i != null && (e.checked = i && typeof i != "function" && typeof i != "symbol"), s != null && typeof s != "function" && typeof s != "symbol" && typeof s != "boolean" ? e.name = "" + Xt(s) : e.removeAttribute("name");
	}
	function an(e, t, n, r, i, a, o, s) {
		if (a != null && typeof a != "function" && typeof a != "symbol" && typeof a != "boolean" && (e.type = a), t != null || n != null) {
			if (!(a !== "submit" && a !== "reset" || t != null)) {
				$t(e);
				return;
			}
			n = n == null ? "" : "" + Xt(n), t = t == null ? n : "" + Xt(t), s || t === e.value || (e.value = t), e.defaultValue = t;
		}
		r ??= i, r = typeof r != "function" && typeof r != "symbol" && !!r, e.checked = s ? e.checked : !!r, e.defaultChecked = !!r, o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" && (e.name = o), $t(e);
	}
	function on(e, t) {
		e.defaultValue !== "" + t && (e.defaultValue = "" + t);
	}
	function sn(e, t, n, r) {
		if (e = e.options, t) {
			t = {};
			for (var i = 0; i < n.length; i++) t["$" + n[i]] = !0;
			for (n = 0; n < e.length; n++) i = t.hasOwnProperty("$" + e[n].value), e[n].selected !== i && (e[n].selected = i), i && r && (e[n].defaultSelected = !0);
		} else {
			for (n = "" + Xt(n), t = null, i = 0; i < e.length; i++) {
				if (e[i].value === n) {
					e[i].selected = !0, r && (e[i].defaultSelected = !0);
					return;
				}
				t !== null || e[i].disabled || (t = e[i]);
			}
			t !== null && (t.selected = !0);
		}
	}
	function cn(e, t, n) {
		t != null && (t = "" + Xt(t), t !== e.value && (e.value = t), n == null) ? e.defaultValue !== t && (e.defaultValue = t) : e.defaultValue = n == null ? "" : "" + Xt(n);
	}
	function ln(e, t, n, r) {
		if (t == null) {
			if (r != null) {
				if (n != null) throw Error(i(92));
				if (he(r)) {
					if (1 < r.length) throw Error(i(93));
					r = r[0];
				}
				n = r;
			}
			n ??= "", t = n;
		}
		n = Xt(t), e.defaultValue = n, r = e.textContent, r === n && r !== "" && r !== null && (e.value = r), $t(e);
	}
	function un(e, t) {
		if (t) {
			var n = e.firstChild;
			if (n && n === e.lastChild && n.nodeType === 3) {
				n.nodeValue = t;
				return;
			}
		}
		e.textContent = t;
	}
	var dn = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
	function fn(e, t, n) {
		var r = t.indexOf("--") === 0;
		n == null || typeof n == "boolean" || n === "" ? r ? e.setProperty(t, "") : t === "float" ? e.cssFloat = "" : e[t] = "" : r ? e.setProperty(t, n) : typeof n != "number" || n === 0 || dn.has(t) ? t === "float" ? e.cssFloat = n : e[t] = ("" + n).trim() : e[t] = n + "px";
	}
	function pn(e, t, n) {
		if (t != null && typeof t != "object") throw Error(i(62));
		if (e = e.style, n != null) {
			for (var r in n) !n.hasOwnProperty(r) || t != null && t.hasOwnProperty(r) || (r.indexOf("--") === 0 ? e.setProperty(r, "") : r === "float" ? e.cssFloat = "" : e[r] = "", z = !0);
			for (var a in t) r = t[a], t.hasOwnProperty(a) && n[a] !== r && (fn(e, a, r), z = !0);
		} else for (var o in t) t.hasOwnProperty(o) && fn(e, o, t[o]);
	}
	function mn(e) {
		if (e.indexOf("-") === -1) return !1;
		switch (e) {
			case "annotation-xml":
			case "color-profile":
			case "font-face":
			case "font-face-src":
			case "font-face-uri":
			case "font-face-format":
			case "font-face-name":
			case "missing-glyph": return !1;
			default: return !0;
		}
	}
	var hn = /* @__PURE__ */ new Map([
		["acceptCharset", "accept-charset"],
		["htmlFor", "for"],
		["httpEquiv", "http-equiv"],
		["crossOrigin", "crossorigin"],
		["accentHeight", "accent-height"],
		["alignmentBaseline", "alignment-baseline"],
		["arabicForm", "arabic-form"],
		["baselineShift", "baseline-shift"],
		["capHeight", "cap-height"],
		["clipPath", "clip-path"],
		["clipRule", "clip-rule"],
		["colorInterpolation", "color-interpolation"],
		["colorInterpolationFilters", "color-interpolation-filters"],
		["colorProfile", "color-profile"],
		["colorRendering", "color-rendering"],
		["dominantBaseline", "dominant-baseline"],
		["enableBackground", "enable-background"],
		["fillOpacity", "fill-opacity"],
		["fillRule", "fill-rule"],
		["floodColor", "flood-color"],
		["floodOpacity", "flood-opacity"],
		["fontFamily", "font-family"],
		["fontSize", "font-size"],
		["fontSizeAdjust", "font-size-adjust"],
		["fontStretch", "font-stretch"],
		["fontStyle", "font-style"],
		["fontVariant", "font-variant"],
		["fontWeight", "font-weight"],
		["glyphName", "glyph-name"],
		["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
		["glyphOrientationVertical", "glyph-orientation-vertical"],
		["horizAdvX", "horiz-adv-x"],
		["horizOriginX", "horiz-origin-x"],
		["imageRendering", "image-rendering"],
		["letterSpacing", "letter-spacing"],
		["lightingColor", "lighting-color"],
		["markerEnd", "marker-end"],
		["markerMid", "marker-mid"],
		["markerStart", "marker-start"],
		["maskType", "mask-type"],
		["overlinePosition", "overline-position"],
		["overlineThickness", "overline-thickness"],
		["paintOrder", "paint-order"],
		["panose-1", "panose-1"],
		["pointerEvents", "pointer-events"],
		["renderingIntent", "rendering-intent"],
		["shapeRendering", "shape-rendering"],
		["stopColor", "stop-color"],
		["stopOpacity", "stop-opacity"],
		["strikethroughPosition", "strikethrough-position"],
		["strikethroughThickness", "strikethrough-thickness"],
		["strokeDasharray", "stroke-dasharray"],
		["strokeDashoffset", "stroke-dashoffset"],
		["strokeLinecap", "stroke-linecap"],
		["strokeLinejoin", "stroke-linejoin"],
		["strokeMiterlimit", "stroke-miterlimit"],
		["strokeOpacity", "stroke-opacity"],
		["strokeWidth", "stroke-width"],
		["textAnchor", "text-anchor"],
		["textDecoration", "text-decoration"],
		["textRendering", "text-rendering"],
		["transformOrigin", "transform-origin"],
		["underlinePosition", "underline-position"],
		["underlineThickness", "underline-thickness"],
		["unicodeBidi", "unicode-bidi"],
		["unicodeRange", "unicode-range"],
		["unitsPerEm", "units-per-em"],
		["vAlphabetic", "v-alphabetic"],
		["vHanging", "v-hanging"],
		["vIdeographic", "v-ideographic"],
		["vMathematical", "v-mathematical"],
		["vectorEffect", "vector-effect"],
		["vertAdvY", "vert-adv-y"],
		["vertOriginX", "vert-origin-x"],
		["vertOriginY", "vert-origin-y"],
		["wordSpacing", "word-spacing"],
		["writingMode", "writing-mode"],
		["xmlnsXlink", "xmlns:xlink"],
		["xHeight", "x-height"]
	]), gn = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
	function _n(e) {
		return gn.test("" + e) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : e;
	}
	function vn() {}
	var yn = null;
	function bn(e) {
		return e = e.target || e.srcElement || window, e.correspondingUseElement && (e = e.correspondingUseElement), e.nodeType === 3 ? e.parentNode : e;
	}
	var xn = null, Sn = null;
	function Cn(e) {
		var t = Nt(e);
		if (t && (e = t.stateNode)) {
			var n = e[Ct] || null;
			switch (e = t.stateNode, t.type) {
				case "input":
					if (rn(e, n.value, n.defaultValue, n.defaultValue, n.checked, n.defaultChecked, n.type, n.name), t = n.name, n.type === "radio" && t != null) {
						for (n = e; n.parentNode;) n = n.parentNode;
						for (n = n.querySelectorAll("input[name=\"" + nn("" + t) + "\"][type=\"radio\"]"), t = 0; t < n.length; t++) {
							var r = n[t];
							if (r !== e && r.form === e.form) {
								var a = r[Ct] || null;
								if (!a) throw Error(i(90));
								rn(r, a.value, a.defaultValue, a.defaultValue, a.checked, a.defaultChecked, a.type, a.name);
							}
						}
						for (t = 0; t < n.length; t++) r = n[t], r.form === e.form && en(r);
					}
					break;
				case "textarea":
					cn(e, n.value, n.defaultValue);
					break;
				case "select": t = n.value, t != null && sn(e, !!n.multiple, t, !1);
			}
		}
	}
	var wn = !1;
	function Tn(e, t, n) {
		if (wn) return e(t, n);
		wn = !0;
		try {
			return e(t);
		} finally {
			if (wn = !1, (xn !== null || Sn !== null) && (Rd(), xn && (t = xn, e = Sn, Sn = xn = null, Cn(t), e))) for (t = 0; t < e.length; t++) Cn(e[t]);
		}
	}
	function En(e, t) {
		var n = e.stateNode;
		if (n === null) return null;
		var r = n[Ct] || null;
		if (r === null) return null;
		switch (n = r[t], t) {
			case "onClick":
			case "onClickCapture":
			case "onDoubleClick":
			case "onDoubleClickCapture":
			case "onMouseDown":
			case "onMouseDownCapture":
			case "onMouseMove":
			case "onMouseMoveCapture":
			case "onMouseUp":
			case "onMouseUpCapture":
			case "onMouseEnter":
				(r = !r.disabled) || (e = e.type, r = e !== "button" && e !== "input" && e !== "select" && e !== "textarea"), e = !r;
				break;
			default: e = !1;
		}
		if (e) return null;
		if (n && typeof n != "function") throw Error(i(231, t, typeof n));
		return n;
	}
	var Dn = typeof window < "u" && window.document !== void 0 && window.document.createElement !== void 0, On = !1;
	if (Dn) try {
		var kn = {};
		Object.defineProperty(kn, "passive", { get: function() {
			On = !0;
		} }), window.addEventListener("test", kn, kn), window.removeEventListener("test", kn, kn);
	} catch {
		On = !1;
	}
	var An = null, jn = null, Mn = null;
	function Nn() {
		if (Mn) return Mn;
		var e, t = jn, n = t.length, r, i = "value" in An ? An.value : An.textContent, a = i.length;
		for (e = 0; e < n && t[e] === i[e]; e++);
		var o = n - e;
		for (r = 1; r <= o && t[n - r] === i[a - r]; r++);
		return Mn = i.slice(e, 1 < r ? 1 - r : void 0);
	}
	function Pn(e) {
		var t = e.keyCode;
		return "charCode" in e ? (e = e.charCode, e === 0 && t === 13 && (e = 13)) : e = t, e === 10 && (e = 13), 32 <= e || e === 13 ? e : 0;
	}
	function Fn() {
		return !0;
	}
	function In() {
		return !1;
	}
	function Ln(e) {
		function t(t, n, r, i, a) {
			for (var o in this._reactName = t, this._targetInst = r, this.type = n, this.nativeEvent = i, this.target = a, this.currentTarget = null, e) e.hasOwnProperty(o) && (t = e[o], this[o] = t ? t(i) : i[o]);
			return this.isDefaultPrevented = (i.defaultPrevented == null ? !1 === i.returnValue : i.defaultPrevented) ? Fn : In, this.isPropagationStopped = In, this;
		}
		return D(t.prototype, {
			preventDefault: function() {
				this.defaultPrevented = !0;
				var e = this.nativeEvent;
				e && (e.preventDefault ? e.preventDefault() : typeof e.returnValue != "unknown" && (e.returnValue = !1), this.isDefaultPrevented = Fn);
			},
			stopPropagation: function() {
				var e = this.nativeEvent;
				e && (e.stopPropagation ? e.stopPropagation() : typeof e.cancelBubble != "unknown" && (e.cancelBubble = !0), this.isPropagationStopped = Fn);
			},
			persist: function() {},
			isPersistent: Fn
		}), t;
	}
	var Rn = {
		eventPhase: 0,
		bubbles: 0,
		cancelable: 0,
		timeStamp: function(e) {
			return e.timeStamp || Date.now();
		},
		defaultPrevented: 0,
		isTrusted: 0
	}, zn = Ln(Rn), Bn = D({}, Rn, {
		view: 0,
		detail: 0
	}), Vn = Ln(Bn), Hn, Un, Wn, Gn = D({}, Bn, {
		screenX: 0,
		screenY: 0,
		clientX: 0,
		clientY: 0,
		pageX: 0,
		pageY: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		getModifierState: nr,
		button: 0,
		buttons: 0,
		relatedTarget: function(e) {
			return e.relatedTarget === void 0 ? e.fromElement === e.srcElement ? e.toElement : e.fromElement : e.relatedTarget;
		},
		movementX: function(e) {
			return "movementX" in e ? e.movementX : (e !== Wn && (Wn && e.type === "mousemove" ? (Hn = e.screenX - Wn.screenX, Un = e.screenY - Wn.screenY) : Un = Hn = 0, Wn = e), Hn);
		},
		movementY: function(e) {
			return "movementY" in e ? e.movementY : Un;
		}
	}), Kn = Ln(Gn), qn = Ln(D({}, Gn, { dataTransfer: 0 })), Jn = Ln(D({}, Bn, { relatedTarget: 0 })), Yn = Ln(D({}, Rn, {
		animationName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	})), Xn = Ln(D({}, Rn, { clipboardData: function(e) {
		return "clipboardData" in e ? e.clipboardData : window.clipboardData;
	} })), Zn = Ln(D({}, Rn, { data: 0 })), Qn = {
		Esc: "Escape",
		Spacebar: " ",
		Left: "ArrowLeft",
		Up: "ArrowUp",
		Right: "ArrowRight",
		Down: "ArrowDown",
		Del: "Delete",
		Win: "OS",
		Menu: "ContextMenu",
		Apps: "ContextMenu",
		Scroll: "ScrollLock",
		MozPrintableKey: "Unidentified"
	}, $n = {
		8: "Backspace",
		9: "Tab",
		12: "Clear",
		13: "Enter",
		16: "Shift",
		17: "Control",
		18: "Alt",
		19: "Pause",
		20: "CapsLock",
		27: "Escape",
		32: " ",
		33: "PageUp",
		34: "PageDown",
		35: "End",
		36: "Home",
		37: "ArrowLeft",
		38: "ArrowUp",
		39: "ArrowRight",
		40: "ArrowDown",
		45: "Insert",
		46: "Delete",
		112: "F1",
		113: "F2",
		114: "F3",
		115: "F4",
		116: "F5",
		117: "F6",
		118: "F7",
		119: "F8",
		120: "F9",
		121: "F10",
		122: "F11",
		123: "F12",
		144: "NumLock",
		145: "ScrollLock",
		224: "Meta"
	}, er = {
		Alt: "altKey",
		Control: "ctrlKey",
		Meta: "metaKey",
		Shift: "shiftKey"
	};
	function tr(e) {
		var t = this.nativeEvent;
		return t.getModifierState ? t.getModifierState(e) : (e = er[e]) ? !!t[e] : !1;
	}
	function nr() {
		return tr;
	}
	var rr = Ln(D({}, Bn, {
		key: function(e) {
			if (e.key) {
				var t = Qn[e.key] || e.key;
				if (t !== "Unidentified") return t;
			}
			return e.type === "keypress" ? (e = Pn(e), e === 13 ? "Enter" : String.fromCharCode(e)) : e.type === "keydown" || e.type === "keyup" ? $n[e.keyCode] || "Unidentified" : "";
		},
		code: 0,
		location: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		repeat: 0,
		locale: 0,
		getModifierState: nr,
		charCode: function(e) {
			return e.type === "keypress" ? Pn(e) : 0;
		},
		keyCode: function(e) {
			return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
		},
		which: function(e) {
			return e.type === "keypress" ? Pn(e) : e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
		}
	})), ir = Ln(D({}, Gn, {
		pointerId: 0,
		width: 0,
		height: 0,
		pressure: 0,
		tangentialPressure: 0,
		tiltX: 0,
		tiltY: 0,
		twist: 0,
		pointerType: 0,
		isPrimary: 0
	})), ar = Ln(D({}, Rn, { submitter: 0 })), or = Ln(D({}, Bn, {
		touches: 0,
		targetTouches: 0,
		changedTouches: 0,
		altKey: 0,
		metaKey: 0,
		ctrlKey: 0,
		shiftKey: 0,
		getModifierState: nr
	})), sr = Ln(D({}, Rn, {
		propertyName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	})), cr = Ln(D({}, Gn, {
		deltaX: function(e) {
			return "deltaX" in e ? e.deltaX : "wheelDeltaX" in e ? -e.wheelDeltaX : 0;
		},
		deltaY: function(e) {
			return "deltaY" in e ? e.deltaY : "wheelDeltaY" in e ? -e.wheelDeltaY : "wheelDelta" in e ? -e.wheelDelta : 0;
		},
		deltaZ: 0,
		deltaMode: 0
	})), lr = Ln(D({}, Rn, {
		newState: 0,
		oldState: 0,
		source: 0
	})), ur = [
		9,
		13,
		27,
		32
	], dr = Dn && "CompositionEvent" in window, fr = null;
	Dn && "documentMode" in document && (fr = document.documentMode);
	var pr = Dn && "TextEvent" in window && !fr, mr = Dn && (!dr || fr && 8 < fr && 11 >= fr), hr = " ", gr = !1;
	function _r(e, t) {
		switch (e) {
			case "keyup": return ur.indexOf(t.keyCode) !== -1;
			case "keydown": return t.keyCode !== 229;
			case "keypress":
			case "mousedown":
			case "focusout": return !0;
			default: return !1;
		}
	}
	function vr(e) {
		return e = e.detail, typeof e == "object" && "data" in e ? e.data : null;
	}
	var yr = !1;
	function br(e, t) {
		switch (e) {
			case "compositionend": return vr(t);
			case "keypress": return t.which === 32 ? (gr = !0, hr) : null;
			case "textInput": return e = t.data, e === hr && gr ? null : e;
			default: return null;
		}
	}
	function xr(e, t) {
		if (yr) return e === "compositionend" || !dr && _r(e, t) ? (e = Nn(), Mn = jn = An = null, yr = !1, e) : null;
		switch (e) {
			case "paste": return null;
			case "keypress":
				if (!(t.ctrlKey || t.altKey || t.metaKey) || t.ctrlKey && t.altKey) {
					if (t.char && 1 < t.char.length) return t.char;
					if (t.which) return String.fromCharCode(t.which);
				}
				return null;
			case "compositionend": return mr && t.locale !== "ko" ? null : t.data;
			default: return null;
		}
	}
	var Sr = {
		color: !0,
		date: !0,
		datetime: !0,
		"datetime-local": !0,
		email: !0,
		month: !0,
		number: !0,
		password: !0,
		range: !0,
		search: !0,
		tel: !0,
		text: !0,
		time: !0,
		url: !0,
		week: !0
	};
	function Cr(e) {
		var t = e && e.nodeName && e.nodeName.toLowerCase();
		return t === "input" ? !!Sr[e.type] : t === "textarea";
	}
	function wr(e, t, n, r) {
		xn ? Sn ? Sn.push(r) : Sn = [r] : xn = r, t = Jf(t, "onChange"), 0 < t.length && (n = new zn("onChange", "change", null, n, r), e.push({
			event: n,
			listeners: t
		}));
	}
	var Tr = null, Er = null;
	function Dr(e) {
		Vf(e, 0);
	}
	function Or(e) {
		if (en(Pt(e))) return e;
	}
	function kr(e, t) {
		if (e === "change") return t;
	}
	var Ar = !1;
	if (Dn) {
		var jr;
		if (Dn) {
			var Mr = "oninput" in document;
			if (!Mr) {
				var Nr = document.createElement("div");
				Nr.setAttribute("oninput", "return;"), Mr = typeof Nr.oninput == "function";
			}
			jr = Mr;
		} else jr = !1;
		Ar = jr && (!document.documentMode || 9 < document.documentMode);
	}
	function Pr() {
		Tr && (Tr.detachEvent("onpropertychange", Fr), Er = Tr = null);
	}
	function Fr(e) {
		if (e.propertyName === "value" && Or(Er)) {
			var t = [];
			wr(t, Er, e, bn(e)), Tn(Dr, t);
		}
	}
	function Ir(e, t, n) {
		e === "focusin" ? (Pr(), Tr = t, Er = n, Tr.attachEvent("onpropertychange", Fr)) : e === "focusout" && Pr();
	}
	function Lr(e) {
		if (e === "selectionchange" || e === "keyup" || e === "keydown") return Or(Er);
	}
	function Rr(e, t) {
		if (e === "click") return Or(t);
	}
	function zr(e, t) {
		if (e === "input" || e === "change") return Or(t);
	}
	function Br(e, t) {
		return e === t && (e !== 0 || 1 / e == 1 / t) || e !== e && t !== t;
	}
	var Vr = typeof Object.is == "function" ? Object.is : Br;
	function Hr(e, t) {
		if (Vr(e, t)) return !0;
		if (typeof e != "object" || !e || typeof t != "object" || !t) return !1;
		var n = Object.keys(e), r = Object.keys(t);
		if (n.length !== r.length) return !1;
		for (r = 0; r < n.length; r++) {
			var i = n[r];
			if (!Ie.call(t, i) || !Vr(e[i], t[i])) return !1;
		}
		return !0;
	}
	function Ur(e) {
		if (e ||= typeof document < "u" ? document : void 0, e === void 0) return null;
		try {
			return e.activeElement || e.body;
		} catch {
			return e.body;
		}
	}
	function Wr(e) {
		for (; e && e.firstChild;) e = e.firstChild;
		return e;
	}
	function Gr(e, t) {
		var n = Wr(e);
		e = 0;
		for (var r; n;) {
			if (n.nodeType === 3) {
				if (r = e + n.textContent.length, e <= t && r >= t) return {
					node: n,
					offset: t - e
				};
				e = r;
			}
			e: {
				for (; n;) {
					if (n.nextSibling) {
						n = n.nextSibling;
						break e;
					}
					n = n.parentNode;
				}
				n = void 0;
			}
			n = Wr(n);
		}
	}
	function Kr(e, t) {
		return e && t ? e === t ? !0 : e && e.nodeType === 3 ? !1 : t && t.nodeType === 3 ? Kr(e, t.parentNode) : "contains" in e ? e.contains(t) : e.compareDocumentPosition ? !!(e.compareDocumentPosition(t) & 16) : !1 : !1;
	}
	function qr(e) {
		e = e != null && e.ownerDocument != null && e.ownerDocument.defaultView != null ? e.ownerDocument.defaultView : window;
		for (var t = Ur(e.document); t instanceof e.HTMLIFrameElement;) {
			try {
				var n = typeof t.contentWindow.location.href == "string";
			} catch {
				n = !1;
			}
			if (n) e = t.contentWindow;
			else break;
			t = Ur(e.document);
		}
		return t;
	}
	function Jr(e) {
		var t = e && e.nodeName && e.nodeName.toLowerCase();
		return t && (t === "input" && (e.type === "text" || e.type === "search" || e.type === "tel" || e.type === "url" || e.type === "password") || t === "textarea" || e.contentEditable === "true");
	}
	var Yr = Dn && "documentMode" in document && 11 >= document.documentMode, Xr = null, Zr = null, Qr = null, $r = !1;
	function ei(e, t, n) {
		var r = n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument;
		$r || Xr == null || Xr !== Ur(r) || (r = Xr, "selectionStart" in r && Jr(r) ? r = {
			start: r.selectionStart,
			end: r.selectionEnd
		} : (r = (r.ownerDocument && r.ownerDocument.defaultView || window).getSelection(), r = {
			anchorNode: r.anchorNode,
			anchorOffset: r.anchorOffset,
			focusNode: r.focusNode,
			focusOffset: r.focusOffset
		}), Qr && Hr(Qr, r) || (Qr = r, r = Jf(Zr, "onSelect"), 0 < r.length && (t = new zn("onSelect", "select", null, t, n), e.push({
			event: t,
			listeners: r
		}), t.target = Xr)));
	}
	function ti(e, t) {
		var n = {};
		return n[e.toLowerCase()] = t.toLowerCase(), n["Webkit" + e] = "webkit" + t, n["Moz" + e] = "moz" + t, n;
	}
	var ni = {
		animationend: ti("Animation", "AnimationEnd"),
		animationiteration: ti("Animation", "AnimationIteration"),
		animationstart: ti("Animation", "AnimationStart"),
		transitionrun: ti("Transition", "TransitionRun"),
		transitionstart: ti("Transition", "TransitionStart"),
		transitioncancel: ti("Transition", "TransitionCancel"),
		transitionend: ti("Transition", "TransitionEnd")
	}, ri = {}, ii = {};
	Dn && (ii = document.createElement("div").style, "AnimationEvent" in window || (delete ni.animationend.animation, delete ni.animationiteration.animation, delete ni.animationstart.animation), "TransitionEvent" in window || delete ni.transitionend.transition);
	function ai(e) {
		if (ri[e]) return ri[e];
		if (!ni[e]) return e;
		var t = ni[e], n;
		for (n in t) if (t.hasOwnProperty(n) && n in ii) return ri[e] = t[n];
		return e;
	}
	var oi = ai("animationend"), si = ai("animationiteration"), ci = ai("animationstart"), li = ai("transitionrun"), ui = ai("transitionstart"), di = ai("transitioncancel"), fi = ai("transitionend"), pi = /* @__PURE__ */ new Map(), mi = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
	mi.push("scrollEnd");
	function hi(e, t) {
		pi.set(e, t), Bt(t, [e]);
	}
	var gi = 0;
	function _i(e, t) {
		if (e.name != null && e.name !== "auto") return e.name;
		if (t.autoName !== null) return t.autoName;
		e = yd.identifierPrefix;
		var n = gi++;
		return e = "_" + e + "t_" + n.toString(32) + "_", t.autoName = e;
	}
	function vi(e) {
		if (e == null || typeof e == "string") return e;
		var t = null, n = Dd;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var i = e[n[r]];
			if (i != null) {
				if (i === "none") return "none";
				t = t == null ? i : t + (" " + i);
			}
		}
		return t ?? e.default;
	}
	function yi(e, t) {
		return e = vi(e), t = vi(t), t == null ? e === "auto" ? null : e : t === "auto" ? null : t;
	}
	var bi = typeof reportError == "function" ? reportError : function(e) {
		if (typeof window == "object" && typeof window.ErrorEvent == "function") {
			var t = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: typeof e == "object" && e && typeof e.message == "string" ? String(e.message) : String(e),
				error: e
			});
			if (!window.dispatchEvent(t)) return;
		} else if (typeof process == "object" && typeof process.emit == "function") {
			process.emit("uncaughtException", e);
			return;
		}
		console.error(e);
	}, xi = [], Si = 0, Ci = 0;
	function wi() {
		for (var e = Si, t = Ci = Si = 0; t < e;) {
			var n = xi[t];
			xi[t++] = null;
			var r = xi[t];
			xi[t++] = null;
			var i = xi[t];
			xi[t++] = null;
			var a = xi[t];
			if (xi[t++] = null, r !== null && i !== null) {
				var o = r.pending;
				o === null ? i.next = i : (i.next = o.next, o.next = i), r.pending = i;
			}
			a !== 0 && Oi(n, i, a);
		}
	}
	function Ti(e, t, n, r) {
		xi[Si++] = e, xi[Si++] = t, xi[Si++] = n, xi[Si++] = r, Ci |= r, e.lanes |= r, e = e.alternate, e !== null && (e.lanes |= r);
	}
	function Ei(e, t, n, r) {
		return Ti(e, t, n, r), ki(e);
	}
	function Di(e, t) {
		return Ti(e, null, null, t), ki(e);
	}
	function Oi(e, t, n) {
		e.lanes |= n;
		var r = e.alternate;
		r !== null && (r.lanes |= n);
		for (var i = !1, a = e.return; a !== null;) a.childLanes |= n, r = a.alternate, r !== null && (r.childLanes |= n), a.tag === 22 && (e = a.stateNode, e === null || e._visibility & 1 || (i = !0)), e = a, a = a.return;
		return e.tag === 3 ? (a = e.stateNode, i && t !== null && (i = 31 - Qe(n), e = a.hiddenUpdates, r = e[i], r === null ? e[i] = [t] : r.push(t), t.lane = n | 536870912), a) : null;
	}
	function ki(e) {
		if (50 < Od) throw Od = 0, kd = null, Error(i(185));
		for (var t = e.return; t !== null;) e = t, t = e.return;
		return e.tag === 3 ? e.stateNode : null;
	}
	var Ai = {};
	function ji(e, t, n, r) {
		this.tag = e, this.key = n, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = t, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = r, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
	}
	function Mi(e, t, n, r) {
		return new ji(e, t, n, r);
	}
	function Ni(e) {
		return e = e.prototype, !(!e || !e.isReactComponent);
	}
	function Pi(e, t) {
		var n = e.alternate;
		return n === null ? (n = Mi(e.tag, t, e.key, e.mode), n.elementType = e.elementType, n.type = e.type, n.stateNode = e.stateNode, n.alternate = e, e.alternate = n) : (n.pendingProps = t, n.type = e.type, n.flags = 0, n.subtreeFlags = 0, n.deletions = null), n.flags = e.flags & 0x47f00000, n.childLanes = e.childLanes, n.lanes = e.lanes, n.child = e.child, n.memoizedProps = e.memoizedProps, n.memoizedState = e.memoizedState, n.updateQueue = e.updateQueue, t = e.dependencies, n.dependencies = t === null ? null : {
			lanes: t.lanes,
			firstContext: t.firstContext
		}, n.sibling = e.sibling, n.index = e.index, n.ref = e.ref, n.refCleanup = e.refCleanup, n;
	}
	function Fi(e, t) {
		e.flags &= 0x47f00002;
		var n = e.alternate;
		return n === null ? (e.childLanes = 0, e.lanes = t, e.child = null, e.subtreeFlags = 0, e.memoizedProps = null, e.memoizedState = null, e.updateQueue = null, e.dependencies = null, e.stateNode = null) : (e.childLanes = n.childLanes, e.lanes = n.lanes, e.child = n.child, e.subtreeFlags = 0, e.deletions = null, e.memoizedProps = n.memoizedProps, e.memoizedState = n.memoizedState, e.updateQueue = n.updateQueue, e.type = n.type, t = n.dependencies, e.dependencies = t === null ? null : {
			lanes: t.lanes,
			firstContext: t.firstContext
		}), e;
	}
	function Ii(e, t, n, r, a, o) {
		var s = 0;
		if (r = e, typeof r == "function") Ni(r) && (s = 1);
		else if (typeof r == "string") s = qm(e, n, xe.current) ? 26 : e === "html" || e === "head" || e === "body" ? 27 : 5;
		else e: switch (r) {
			case oe: return e = Mi(31, n, t, a), e.elementType = oe, e.lanes = o, e;
			case j: return Li(n.children, a, o, t);
			case M:
				s = 8, a |= 24;
				break;
			case N: return e = Mi(12, n, t, a | 2), e.elementType = N, e.lanes = o, e;
			case ne: return e = Mi(13, n, t, a), e.elementType = ne, e.lanes = o, e;
			case re: return e = Mi(19, n, t, a), e.elementType = re, e.lanes = o, e;
			case se:
			case le: return e = a | 32, e = Mi(30, n, t, e), e.elementType = le, e.lanes = o, e.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}, e;
			default:
				if (typeof r == "object" && r) switch (r.$$typeof) {
					case P:
						s = 10;
						break e;
					case ee:
						s = 9;
						break e;
					case te:
						s = 11;
						break e;
					case ie:
						s = 14;
						break e;
					case ae:
						s = 16, r = null;
						break e;
				}
				s = 29, n = Error(i(130, e === null ? "null" : typeof e, "")), r = null;
		}
		return t = Mi(s, n, t, a), t.elementType = e, t.type = r, t.lanes = o, t;
	}
	function Li(e, t, n, r) {
		return e = Mi(7, e, r, t), e.lanes = n, e;
	}
	function Ri(e, t, n) {
		return e = Mi(6, e, null, t), e.lanes = n, e;
	}
	function zi(e) {
		var t = Mi(18, null, null, 0);
		return t.stateNode = e, t;
	}
	function Bi(e, t, n) {
		return t = Mi(4, e.children === null ? [] : e.children, e.key, t), t.lanes = n, t.stateNode = {
			containerInfo: e.containerInfo,
			pendingChildren: null,
			implementation: e.implementation
		}, t;
	}
	var Vi = /* @__PURE__ */ new WeakMap();
	function Hi(e, t) {
		if (typeof e == "object" && e) {
			var n = Vi.get(e);
			return n === void 0 ? (t = {
				value: e,
				source: t,
				stack: Fe(t)
			}, Vi.set(e, t), t) : n;
		}
		return {
			value: e,
			source: t,
			stack: Fe(t)
		};
	}
	var Ui = [], Wi = 0, Gi = null, Ki = 0, qi = [], Ji = 0, Yi = null, B = 1, Xi = "";
	function Zi(e, t) {
		Ui[Wi++] = Ki, Ui[Wi++] = Gi, Gi = e, Ki = t;
	}
	function Qi(e, t, n) {
		qi[Ji++] = B, qi[Ji++] = Xi, qi[Ji++] = Yi, Yi = e;
		var r = B;
		e = Xi;
		var i = 32 - Qe(r) - 1;
		r &= ~(1 << i), n += 1;
		var a = 32 - Qe(t) + i;
		if (30 < a) {
			var o = i - i % 5;
			a = (r & (1 << o) - 1).toString(32), r >>= o, i -= o, B = 1 << 32 - Qe(t) + i | n << i | r, Xi = a + e;
		} else B = 1 << a | n << i | r, Xi = e;
	}
	function $i(e) {
		e.return !== null && (Zi(e, 1), Qi(e, 1, 0));
	}
	function ea(e) {
		for (; e === Gi;) Gi = Ui[--Wi], Ui[Wi] = null, Ki = Ui[--Wi], Ui[Wi] = null;
		for (; e === Yi;) Yi = qi[--Ji], qi[Ji] = null, Xi = qi[--Ji], qi[Ji] = null, B = qi[--Ji], qi[Ji] = null;
	}
	function ta(e, t) {
		qi[Ji++] = B, qi[Ji++] = Xi, qi[Ji++] = Yi, B = t.id, Xi = t.overflow, Yi = e;
	}
	var na = null, ra = null, V = !1, ia = null, aa = !1, oa = Error(i(519));
	function sa(e) {
		throw fa(Hi(Error(i(418, 1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML", "")), e)), oa;
	}
	function H(e) {
		var t = e.stateNode, n = e.type, r = e.memoizedProps;
		switch (t[St] = e, t[Ct] = r, n) {
			case "dialog":
				Q("cancel", t), Q("close", t);
				break;
			case "iframe":
			case "object":
			case "embed":
				Q("load", t);
				break;
			case "video":
			case "audio":
				for (n = 0; n < zf.length; n++) Q(zf[n], t);
				break;
			case "source":
				Q("error", t);
				break;
			case "img":
			case "image":
			case "link":
				Q("error", t), Q("load", t);
				break;
			case "details":
				Q("toggle", t);
				break;
			case "input":
				Q("invalid", t), an(t, r.value, r.defaultValue, r.checked, r.defaultChecked, r.type, r.name, !0);
				break;
			case "select":
				Q("invalid", t);
				break;
			case "textarea": Q("invalid", t), ln(t, r.value, r.defaultValue, r.children);
		}
		n = r.children, typeof n != "string" && typeof n != "number" && typeof n != "bigint" || t.textContent === "" + n || !0 === r.suppressHydrationWarning || ep(t.textContent, n) ? (r.popover != null && (Q("beforetoggle", t), Q("toggle", t)), r.onScroll != null && Q("scroll", t), r.onScrollEnd != null && Q("scrollend", t), r.onClick != null && (t.onclick = vn), t = !0) : t = !1, t || sa(e, !0);
	}
	function ca(e) {
		for (na = e.return; na;) switch (na.tag) {
			case 5:
			case 31:
			case 13:
				aa = !1;
				return;
			case 27:
			case 3:
				aa = !0;
				return;
			default: na = na.return;
		}
	}
	function la(e) {
		if (e !== na) return !1;
		if (!V) return ca(e), V = !0, !1;
		var t = e.tag, n;
		if ((n = t !== 3 && t !== 27) && ((n = t === 5) && (n = e.type, n = n === "form" || n === "button" || mp(e.type, e.memoizedProps)), n = !n), n && ra && sa(e), ca(e), t === 13) {
			if (e = e.memoizedState, e = e === null ? null : e.dehydrated, !e) throw Error(i(317));
			ra = fm(e);
		} else if (t === 31) {
			if (e = e.memoizedState, e = e === null ? null : e.dehydrated, !e) throw Error(i(317));
			ra = fm(e);
		} else t === 27 ? (t = ra, Cp(e.type) ? (e = dm, dm = null, ra = e) : ra = t) : ra = na ? um(e.stateNode.nextSibling) : null;
		return !0;
	}
	function ua() {
		ra = na = null, V = !1;
	}
	function da() {
		var e = ia;
		return e !== null && (dd === null ? dd = e : dd.push.apply(dd, e), ia = null), e;
	}
	function fa(e) {
		ia === null ? ia = [e] : ia.push(e);
	}
	var pa = ye(null), ma = null, ha = null;
	function ga(e, t, n) {
		L(pa, t._currentValue), t._currentValue = n;
	}
	function _a(e) {
		e._currentValue = pa.current, be(pa);
	}
	function va(e, t, n) {
		for (; e !== null;) {
			var r = e.alternate;
			if ((e.childLanes & t) === t ? r !== null && (r.childLanes & t) !== t && (r.childLanes |= t) : (e.childLanes |= t, r !== null && (r.childLanes |= t)), e === n) break;
			e = e.return;
		}
	}
	function ya(e, t, n, r) {
		var a = e.child;
		for (a !== null && (a.return = e); a !== null;) {
			var o = a.dependencies;
			if (o !== null) {
				var s = a.child;
				o = o.firstContext;
				e: for (; o !== null;) {
					var c = o;
					o = a;
					for (var l = 0; l < t.length; l++) if (c.context === t[l]) {
						o.lanes |= n, c = o.alternate, c !== null && (c.lanes |= n), va(o.return, n, e), r || (s = null);
						break e;
					}
					o = c.next;
				}
			} else if (a.tag === 18) {
				if (s = a.return, s === null) throw Error(i(341));
				s.lanes |= n, o = s.alternate, o !== null && (o.lanes |= n), va(s, n, e), s = null;
			} else a.tag === 13 && a.memoizedState !== null && a.memoizedState.dehydrated === null ? (a.lanes |= n, s = a.alternate, s !== null && (s.lanes |= n), va(a.return, n, e), s = a.child, s = s === null ? null : s.sibling) : s = a.child;
			if (s !== null) s.return = a;
			else for (s = a; s !== null;) {
				if (s === e) {
					s = null;
					break;
				}
				if (a = s.sibling, a !== null) {
					a.return = s.return, s = a;
					break;
				}
				s = s.return;
			}
			a = s;
		}
	}
	function ba(e, t, n, r) {
		e = null;
		for (var a = t, o = !1; a !== null;) {
			if (!o) {
				if (a.flags & 524288) o = !0;
				else if (a.flags & 262144) break;
			}
			if (a.tag === 10) {
				var s = a.alternate;
				if (s === null) throw Error(i(387));
				if (s = s.memoizedProps, s !== null) {
					var c = a.type;
					Vr(a.pendingProps.value, s.value) || (e === null ? e = [c] : e.push(c));
				}
			} else if (a === we.current) {
				if (s = a.alternate, s === null) throw Error(i(387));
				s.memoizedState.memoizedState !== a.memoizedState.memoizedState && (e === null ? e = [sh] : e.push(sh));
			}
			a = a.return;
		}
		return e !== null && ya(t, e, n, r), t.flags |= 262144, e !== null;
	}
	function xa(e) {
		for (e = e.firstContext; e !== null;) {
			if (!Vr(e.context._currentValue, e.memoizedValue)) return !0;
			e = e.next;
		}
		return !1;
	}
	function Sa(e) {
		ma = e, ha = null, e = e.dependencies, e !== null && (e.firstContext = null);
	}
	function Ca(e) {
		return Ta(ma, e);
	}
	function wa(e, t) {
		return ma === null && Sa(e), Ta(e, t);
	}
	function Ta(e, t) {
		var n = t._currentValue;
		if (t = {
			context: t,
			memoizedValue: n,
			next: null
		}, ha === null) {
			if (e === null) throw Error(i(308));
			ha = t, e.dependencies = {
				lanes: 0,
				firstContext: t
			}, e.flags |= 524288;
		} else ha = ha.next = t;
		return n;
	}
	var Ea = typeof AbortController < "u" ? AbortController : function() {
		var e = [], t = this.signal = {
			aborted: !1,
			addEventListener: function(t, n) {
				e.push(n);
			}
		};
		this.abort = function() {
			t.aborted = !0, e.forEach(function(e) {
				return e();
			});
		};
	}, Da = t.unstable_scheduleCallback, Oa = t.unstable_NormalPriority, U = {
		$$typeof: P,
		Consumer: null,
		Provider: null,
		_currentValue: null,
		_currentValue2: null,
		_threadCount: 0
	};
	function ka() {
		return {
			controller: new Ea(),
			data: /* @__PURE__ */ new Map(),
			refCount: 0
		};
	}
	function Aa(e) {
		e.refCount--, e.refCount === 0 && Da(Oa, function() {
			e.controller.abort();
		});
	}
	function ja(e, t) {
		if (e.pendingLanes & 4194048) {
			var n = e.transitionTypes;
			for (n === null && (n = e.transitionTypes = []), e = 0; e < t.length; e++) {
				var r = t[e];
				n.indexOf(r) === -1 && n.push(r);
			}
		}
	}
	var Ma = null;
	function Na(e) {
		var t = e.transitionTypes;
		return e.transitionTypes = null, t;
	}
	var Pa = null, Fa = 0, Ia = 0, La = null;
	function Ra(e, t) {
		if (Pa === null) {
			var n = Pa = [];
			Fa = 0, Ia = Pf(), La = {
				status: "pending",
				value: void 0,
				then: function(e) {
					n.push(e);
				}
			};
		}
		return Fa++, t.then(za, za), t;
	}
	function za() {
		if (--Fa === 0 && (Ma = null, Pa !== null)) {
			La !== null && (La.status = "fulfilled");
			var e = Pa;
			Pa = null, Ia = 0, La = null;
			for (var t = 0; t < e.length; t++) (0, e[t])();
		}
	}
	function Ba(e, t) {
		var n = [], r = {
			status: "pending",
			value: null,
			reason: null,
			then: function(e) {
				n.push(e);
			}
		};
		return e.then(function() {
			r.status = "fulfilled", r.value = t;
			for (var e = 0; e < n.length; e++) (0, n[e])(t);
		}, function(e) {
			for (r.status = "rejected", r.reason = e, e = 0; e < n.length; e++) (0, n[e])(void 0);
		}), r;
	}
	var Va = F.S;
	F.S = function(e, t) {
		if (md = Ve(), typeof t == "object" && t && typeof t.then == "function" && Ra(e, t), Ma !== null) for (var n = bf; n !== null;) ja(n, Ma), n = n.next;
		if (n = e.types, n !== null) {
			for (var r = bf; r !== null;) ja(r, n), r = r.next;
			if (Ia !== 0) {
				r = Ma, r === null && (r = Ma = []);
				for (var i = 0; i < n.length; i++) {
					var a = n[i];
					r.indexOf(a) === -1 && r.push(a);
				}
			}
		}
		Va !== null && Va(e, t);
	};
	var Ha = ye(null);
	function Ua() {
		var e = Ha.current;
		return e === null ? Qu.pooledCache : e;
	}
	function Wa(e, t) {
		t === null ? L(Ha, Ha.current) : L(Ha, t.pool);
	}
	function Ga() {
		var e = Ua();
		return e === null ? null : {
			parent: U._currentValue,
			pool: e
		};
	}
	var Ka = Error(i(460)), qa = Error(i(474)), Ja = Error(i(542)), Ya = { then: function() {} };
	function Xa(e) {
		return e = e.status, e === "fulfilled" || e === "rejected";
	}
	function Za(e, t, n) {
		switch (n = e[n], n === void 0 ? e.push(t) : n !== t && (t.then(vn, vn), t = n), t.status) {
			case "fulfilled": return t.value;
			case "rejected": throw e = t.reason, to(e), e === void 0 && !("reason" in t) ? Error(i(600)) : e;
			default:
				if (typeof t.status == "string") t.then(vn, vn);
				else {
					if (e = Qu, e !== null && 100 < e.shellSuspendCounter) throw Error(i(482));
					e = t, e.status = "pending", e.then(function(e) {
						if (t.status === "pending") {
							var n = t;
							n.status = "fulfilled", n.value = e;
						}
					}, function(e) {
						if (t.status === "pending") {
							var n = t;
							n.status = "rejected", n.reason = e;
						}
					});
				}
				switch (t.status) {
					case "fulfilled": return t.value;
					case "rejected": throw e = t.reason, to(e), e;
				}
				throw $a = t, Ka;
		}
	}
	function Qa(e) {
		try {
			return (0, e._init)(e._payload);
		} catch (e) {
			throw typeof e == "object" && e && typeof e.then == "function" ? ($a = e, Ka) : e;
		}
	}
	var $a = null;
	function eo() {
		if ($a === null) throw Error(i(459));
		var e = $a;
		return $a = null, e;
	}
	function to(e) {
		if (e === Ka || e === Ja) throw Error(i(483));
	}
	var no = null, ro = 0;
	function io(e) {
		var t = ro;
		return ro += 1, no === null && (no = []), Za(no, e, t);
	}
	function ao(e, t) {
		t = t.props.ref, e.ref = t === void 0 ? null : t;
	}
	function oo(e, t) {
		throw t.$$typeof === O ? Error(i(525)) : (e = Object.prototype.toString.call(t), Error(i(31, e === "[object Object]" ? "object with keys {" + Object.keys(t).join(", ") + "}" : e)));
	}
	function so(e) {
		function t(t, n) {
			if (e) {
				var r = t.deletions;
				r === null ? (t.deletions = [n], t.flags |= 16) : r.push(n);
			}
		}
		function n(n, r) {
			if (!e) return null;
			for (; r !== null;) t(n, r), r = r.sibling;
			return null;
		}
		function r(e) {
			for (var t = /* @__PURE__ */ new Map(); e !== null;) e.key === null ? t.set(e.index, e) : t.set(e.key, e), e = e.sibling;
			return t;
		}
		function a(e, t) {
			return e = Pi(e, t), e.index = 0, e.sibling = null, e;
		}
		function o(t, n, r) {
			return t.index = r, e ? (r = t.alternate, r === null ? (t.flags |= 0x8000002, n) : (r = r.index, r < n ? (t.flags |= 2, n) : r)) : (t.flags |= 1048576, n);
		}
		function s(t) {
			return e && t.alternate === null && (t.flags |= 0x8000002), t;
		}
		function c(e, t, n, r) {
			return t === null || t.tag !== 6 ? (t = Ri(n, e.mode, r), t.return = e, t) : (t = a(t, n), t.return = e, t);
		}
		function l(e, t, n, r) {
			var i = n.type;
			return i === j ? (e = d(e, t, n.props.children, r, n.key), ao(e, n), e) : t !== null && (t.elementType === i || typeof i == "object" && i && i.$$typeof === ae && Qa(i) === t.type) ? (t = a(t, n.props), ao(t, n), t.return = e, t) : (t = Ii(n.type, n.key, n.props, null, e.mode, r), ao(t, n), t.return = e, t);
		}
		function u(e, t, n, r) {
			return t === null || t.tag !== 4 || t.stateNode.containerInfo !== n.containerInfo || t.stateNode.implementation !== n.implementation ? (t = Bi(n, e.mode, r), t.return = e, t) : (t = a(t, n.children || []), t.return = e, t);
		}
		function d(e, t, n, r, i) {
			return t === null || t.tag !== 7 ? (t = Li(n, e.mode, r, i), t.return = e, t) : (t = a(t, n), t.return = e, t);
		}
		function f(e, t, n) {
			if (typeof t == "string" && t !== "" || typeof t == "number" || typeof t == "bigint") return t = Ri("" + t, e.mode, n), t.return = e, t;
			if (typeof t == "object" && t) {
				switch (t.$$typeof) {
					case k: return n = Ii(t.type, t.key, t.props, null, e.mode, n), ao(n, t), n.return = e, n;
					case A: return t = Bi(t, e.mode, n), t.return = e, t;
					case ae: return t = Qa(t), f(e, t, n);
				}
				if (he(t) || fe(t)) return t = Li(t, e.mode, n, null), t.return = e, t;
				if (typeof t.then == "function") return f(e, io(t), n);
				if (t.$$typeof === P) return f(e, wa(e, t), n);
				oo(e, t);
			}
			return null;
		}
		function p(e, t, n, r) {
			var i = t === null ? null : t.key;
			if (typeof n == "string" && n !== "" || typeof n == "number" || typeof n == "bigint") return i === null ? c(e, t, "" + n, r) : null;
			if (typeof n == "object" && n) {
				switch (n.$$typeof) {
					case k: return n.key === i ? l(e, t, n, r) : null;
					case A: return n.key === i ? u(e, t, n, r) : null;
					case ae: return n = Qa(n), p(e, t, n, r);
				}
				if (he(n) || fe(n)) return i === null ? d(e, t, n, r, null) : null;
				if (typeof n.then == "function") return p(e, t, io(n), r);
				if (n.$$typeof === P) return p(e, t, wa(e, n), r);
				oo(e, n);
			}
			return null;
		}
		function m(e, t, n, r, i) {
			if (typeof r == "string" && r !== "" || typeof r == "number" || typeof r == "bigint") return e = e.get(n) || null, c(t, e, "" + r, i);
			if (typeof r == "object" && r) {
				switch (r.$$typeof) {
					case k: return e = e.get(r.key === null ? n : r.key) || null, l(t, e, r, i);
					case A: return e = e.get(r.key === null ? n : r.key) || null, u(t, e, r, i);
					case ae: return r = Qa(r), m(e, t, n, r, i);
				}
				if (he(r) || fe(r)) return e = e.get(n) || null, d(t, e, r, i, null);
				if (typeof r.then == "function") return m(e, t, n, io(r), i);
				if (r.$$typeof === P) return m(e, t, n, wa(t, r), i);
				oo(t, r);
			}
			return null;
		}
		function h(i, a, s, c) {
			for (var l = null, u = null, d = a, h = a = 0, g = null; d !== null && h < s.length; h++) {
				d.index > h ? (g = d, d = null) : g = d.sibling;
				var _ = p(i, d, s[h], c);
				if (_ === null) {
					d === null && (d = g);
					break;
				}
				e && d && _.alternate === null && t(i, d), a = o(_, a, h), u === null ? l = _ : u.sibling = _, u = _, d = g;
			}
			if (h === s.length) return n(i, d), V && Zi(i, h), l;
			if (d === null) {
				for (; h < s.length; h++) d = f(i, s[h], c), d !== null && (a = o(d, a, h), u === null ? l = d : u.sibling = d, u = d);
				return V && Zi(i, h), l;
			}
			for (d = r(d); h < s.length; h++) g = m(d, i, h, s[h], c), g !== null && (e && (_ = g.alternate, _ !== null && d.delete(_.key === null ? h : _.key)), a = o(g, a, h), u === null ? l = g : u.sibling = g, u = g);
			return e && d.forEach(function(e) {
				return t(i, e);
			}), V && Zi(i, h), l;
		}
		function g(a, s, c, l) {
			if (c == null) throw Error(i(151));
			for (var u = null, d = null, h = s, g = s = 0, _ = null, v = c.next(); h !== null && !v.done; g++, v = c.next()) {
				h.index > g ? (_ = h, h = null) : _ = h.sibling;
				var y = p(a, h, v.value, l);
				if (y === null) {
					h === null && (h = _);
					break;
				}
				e && h && y.alternate === null && t(a, h), s = o(y, s, g), d === null ? u = y : d.sibling = y, d = y, h = _;
			}
			if (v.done) return n(a, h), V && Zi(a, g), u;
			if (h === null) {
				for (; !v.done; g++, v = c.next()) v = f(a, v.value, l), v !== null && (s = o(v, s, g), d === null ? u = v : d.sibling = v, d = v);
				return V && Zi(a, g), u;
			}
			for (h = r(h); !v.done; g++, v = c.next()) v = m(h, a, g, v.value, l), v !== null && (e && (_ = v.alternate, _ !== null && h.delete(_.key === null ? g : _.key)), s = o(v, s, g), d === null ? u = v : d.sibling = v, d = v);
			return e && h.forEach(function(e) {
				return t(a, e);
			}), V && Zi(a, g), u;
		}
		function _(e, r, o, c) {
			if (typeof o == "object" && o && o.type === j && o.key === null && o.props.ref === void 0 && (o = o.props.children), typeof o == "object" && o) {
				switch (o.$$typeof) {
					case k:
						e: {
							for (var l = o.key; r !== null;) {
								if (r.key === l) {
									if (l = o.type, l === j) {
										if (r.tag === 7) {
											n(e, r.sibling), c = a(r, o.props.children), ao(c, o), c.return = e, e = c;
											break e;
										}
									} else if (r.elementType === l || typeof l == "object" && l && l.$$typeof === ae && Qa(l) === r.type) {
										n(e, r.sibling), c = a(r, o.props), ao(c, o), c.return = e, e = c;
										break e;
									}
									n(e, r);
									break;
								}
								t(e, r), r = r.sibling;
							}
							o.type === j ? (c = Li(o.props.children, e.mode, c, o.key), ao(c, o), c.return = e, e = c) : (c = Ii(o.type, o.key, o.props, null, e.mode, c), ao(c, o), c.return = e, e = c);
						}
						return s(e);
					case A:
						e: {
							for (l = o.key; r !== null;) {
								if (r.key === l) {
									if (r.tag === 4 && r.stateNode.containerInfo === o.containerInfo && r.stateNode.implementation === o.implementation) {
										n(e, r.sibling), c = a(r, o.children || []), c.return = e, e = c;
										break e;
									}
									n(e, r);
									break;
								}
								t(e, r), r = r.sibling;
							}
							c = Bi(o, e.mode, c), c.return = e, e = c;
						}
						return s(e);
					case ae: return o = Qa(o), _(e, r, o, c);
				}
				if (he(o)) return h(e, r, o, c);
				if (fe(o)) {
					if (l = fe(o), typeof l != "function") throw Error(i(150));
					return o = l.call(o), g(e, r, o, c);
				}
				if (typeof o.then == "function") return _(e, r, io(o), c);
				if (o.$$typeof === P) return _(e, r, wa(e, o), c);
				oo(e, o);
			}
			return typeof o == "string" && o !== "" || typeof o == "number" || typeof o == "bigint" ? (o = "" + o, r !== null && r.tag === 6 ? (n(e, r.sibling), c = a(r, o), c.return = e, e = c) : (n(e, r), c = Ri(o, e.mode, c), c.return = e, e = c), s(e)) : n(e, r);
		}
		return function(e, t, n, r) {
			try {
				ro = 0;
				var i = _(e, t, n, r);
				return no = null, i;
			} catch (t) {
				if (t === Ka || t === Ja) throw t;
				var a = Mi(29, t, null, e.mode);
				return a.lanes = r, a.return = e, a;
			}
		};
	}
	var co = so(!0), lo = so(!1), uo = !1;
	function fo(e) {
		e.updateQueue = {
			baseState: e.memoizedState,
			firstBaseUpdate: null,
			lastBaseUpdate: null,
			shared: {
				pending: null,
				lanes: 0,
				hiddenCallbacks: null
			},
			callbacks: null
		};
	}
	function po(e, t) {
		e = e.updateQueue, t.updateQueue === e && (t.updateQueue = {
			baseState: e.baseState,
			firstBaseUpdate: e.firstBaseUpdate,
			lastBaseUpdate: e.lastBaseUpdate,
			shared: e.shared,
			callbacks: null
		});
	}
	function mo(e) {
		return {
			lane: e,
			tag: 0,
			payload: null,
			callback: null,
			next: null
		};
	}
	function ho(e, t, n) {
		var r = e.updateQueue;
		if (r === null) return null;
		if (r = r.shared, Zu & 2) {
			var i = r.pending;
			return i === null ? t.next = t : (t.next = i.next, i.next = t), r.pending = t, t = ki(e), Oi(e, null, n), t;
		}
		return Ti(e, r, t, n), ki(e);
	}
	function go(e, t, n) {
		if (t = t.updateQueue, t !== null && (t = t.shared, n & 4194048)) {
			var r = t.lanes;
			r &= e.pendingLanes, n |= r, t.lanes = n, ht(e, n);
		}
	}
	function _o(e, t) {
		var n = e.updateQueue, r = e.alternate;
		if (r !== null && (r = r.updateQueue, n === r)) {
			var i = null, a = null;
			if (n = n.firstBaseUpdate, n !== null) {
				do {
					var o = {
						lane: n.lane,
						tag: n.tag,
						payload: n.payload,
						callback: null,
						next: null
					};
					a === null ? i = a = o : a = a.next = o, n = n.next;
				} while (n !== null);
				a === null ? i = a = t : a = a.next = t;
			} else i = a = t;
			n = {
				baseState: r.baseState,
				firstBaseUpdate: i,
				lastBaseUpdate: a,
				shared: r.shared,
				callbacks: r.callbacks
			}, e.updateQueue = n;
		} else e = n.lastBaseUpdate, e === null ? n.firstBaseUpdate = t : e.next = t, n.lastBaseUpdate = t;
	}
	var vo = !1;
	function yo() {
		if (vo) {
			var e = La;
			if (e !== null) throw e;
		}
	}
	function bo(e, t, n, r) {
		vo = !1;
		var i = e.updateQueue;
		uo = !1;
		var a = i.firstBaseUpdate, o = i.lastBaseUpdate, s = i.shared.pending;
		if (s !== null) {
			i.shared.pending = null;
			var c = s, l = c.next;
			c.next = null, o === null ? a = l : o.next = l, o = c;
			var u = e.alternate;
			u !== null && (u = u.updateQueue, s = u.lastBaseUpdate, s !== o && (s === null ? u.firstBaseUpdate = l : s.next = l, u.lastBaseUpdate = c));
		}
		if (a !== null) {
			var d = i.baseState;
			o = 0, u = l = c = null, s = a;
			do {
				var f = s.lane & -536870913, p = f !== s.lane;
				if (p ? (X & f) === f : (r & f) === f) {
					f !== 0 && f === Ia && (vo = !0), u !== null && (u = u.next = {
						lane: 0,
						tag: s.tag,
						payload: s.payload,
						callback: null,
						next: null
					});
					e: {
						var m = e, h = s;
						f = t;
						var g = n;
						switch (h.tag) {
							case 1:
								if (m = h.payload, typeof m == "function") {
									d = m.call(g, d, f);
									break e;
								}
								d = m;
								break e;
							case 3: m.flags = m.flags & -65537 | 128;
							case 0:
								if (m = h.payload, f = typeof m == "function" ? m.call(g, d, f) : m, f == null) break e;
								d = D({}, d, f);
								break e;
							case 2: uo = !0;
						}
					}
					f = s.callback, f !== null && (e.flags |= 64, p && (e.flags |= 8192), p = i.callbacks, p === null ? i.callbacks = [f] : p.push(f));
				} else p = {
					lane: f,
					tag: s.tag,
					payload: s.payload,
					callback: s.callback,
					next: null
				}, u === null ? (l = u = p, c = d) : u = u.next = p, o |= f;
				if (s = s.next, s === null) {
					if (s = i.shared.pending, s === null) break;
					p = s, s = p.next, p.next = null, i.lastBaseUpdate = p, i.shared.pending = null;
				}
			} while (1);
			u === null && (c = d), i.baseState = c, i.firstBaseUpdate = l, i.lastBaseUpdate = u, a === null && (i.shared.lanes = 0), ad |= o, e.lanes = o, e.memoizedState = d;
		}
	}
	function xo(e, t) {
		if (typeof e != "function") throw Error(i(191, e));
		e.call(t);
	}
	function So(e, t) {
		var n = e.callbacks;
		if (n !== null) for (e.callbacks = null, e = 0; e < n.length; e++) xo(n[e], t);
	}
	var Co = ye(null), wo = ye(0);
	function To(e, t) {
		e = rd, L(wo, e), L(Co, t), rd = e | t.baseLanes;
	}
	function Eo() {
		L(wo, rd), L(Co, Co.current);
	}
	function Do() {
		rd = wo.current, be(Co), be(wo);
	}
	var Oo = ye(null), ko = null;
	function Ao(e) {
		var t = e.alternate;
		L(Fo, Fo.current & 1), L(Oo, e), ko === null && (t === null || Co.current !== null || t.memoizedState !== null) && (ko = e);
	}
	function jo(e) {
		L(Fo, Fo.current), L(Oo, e), ko === null && (ko = e);
	}
	function Mo(e) {
		e.tag === 22 ? (L(Fo, Fo.current), L(Oo, e), ko === null && (ko = e)) : No();
	}
	function No() {
		L(Fo, Fo.current), L(Oo, Oo.current);
	}
	function Po(e) {
		be(Oo), ko === e && (ko = null), be(Fo);
	}
	var Fo = ye(0);
	function Io(e, t) {
		L(Oo, Oo.current), L(Fo, t);
	}
	function Lo(e) {
		be(Fo), be(Oo), ko === e && (ko = null);
	}
	function Ro(e) {
		for (var t = e; t !== null;) {
			if (t.tag === 13) {
				var n = t.memoizedState;
				if (n !== null && (n = n.dehydrated, n === null || sm(n) || cm(n))) return t;
			} else if (t.tag === 19 && t.memoizedProps.revealOrder !== "independent") {
				if (t.flags & 128) return t;
			} else if (t.child !== null) {
				t.child.return = t, t = t.child;
				continue;
			}
			if (t === e) break;
			for (; t.sibling === null;) {
				if (t.return === null || t.return === e) return null;
				t = t.return;
			}
			t.sibling.return = t.return, t = t.sibling;
		}
		return null;
	}
	var zo = 0, W = null, Bo = null, Vo = null, Ho = !1, Uo = !1, Wo = !1, Go = 0, Ko = 0, qo = null, Jo = 0;
	function Yo() {
		throw Error(i(321));
	}
	function Xo(e, t) {
		if (t === null) return !1;
		for (var n = 0; n < t.length && n < e.length; n++) if (!Vr(e[n], t[n])) return !1;
		return !0;
	}
	function Zo(e, t, n, r, i, a) {
		return zo = a, W = t, t.memoizedState = null, t.updateQueue = null, t.lanes = 0, F.H = e === null || e.memoizedState === null ? pc : mc, Wo = !1, a = n(r, i), Wo = !1, Uo && (a = $o(t, n, r, i)), Qo(e), a;
	}
	function Qo(e) {
		F.H = fc;
		var t = Bo !== null && Bo.next !== null;
		if (zo = 0, Vo = Bo = W = null, Ho = !1, Ko = 0, qo = null, t) throw Error(i(300));
		e === null || jc || (e = e.dependencies, e !== null && xa(e) && (jc = !0));
	}
	function $o(e, t, n, r) {
		W = e;
		var a = 0;
		do {
			if (Uo && (qo = null), Ko = 0, Uo = !1, 25 <= a) throw Error(i(301));
			if (a += 1, Vo = Bo = null, e.updateQueue != null) {
				var o = e.updateQueue;
				o.lastEffect = null, o.events = null, o.stores = null, o.memoCache != null && (o.memoCache.index = 0);
			}
			F.H = hc, o = t(n, r);
		} while (Uo);
		return o;
	}
	function es() {
		var e = F.H, t = e.useState()[0];
		return t = typeof t.then == "function" ? ss(t) : t, e = e.useState()[0], (Bo === null ? null : Bo.memoizedState) !== e && (W.flags |= 1024), t;
	}
	function ts() {
		var e = Go !== 0;
		return Go = 0, e;
	}
	function ns(e, t, n) {
		t.updateQueue = e.updateQueue, t.flags &= -2053, e.lanes &= ~n;
	}
	function rs(e) {
		if (Ho) {
			for (e = e.memoizedState; e !== null;) {
				var t = e.queue;
				t !== null && (t.pending = null), e = e.next;
			}
			Ho = !1;
		}
		zo = 0, Vo = Bo = W = null, Uo = !1, Ko = Go = 0, qo = null;
	}
	function is() {
		var e = {
			memoizedState: null,
			baseState: null,
			baseQueue: null,
			queue: null,
			next: null
		};
		return Vo === null ? W.memoizedState = Vo = e : Vo = Vo.next = e, Vo;
	}
	function as() {
		if (Bo === null) {
			var e = W.alternate;
			e = e === null ? null : e.memoizedState;
		} else e = Bo.next;
		var t = Vo === null ? W.memoizedState : Vo.next;
		if (t !== null) Vo = t, Bo = e;
		else {
			if (e === null) throw W.alternate === null ? Error(i(467)) : Error(i(310));
			Bo = e, e = {
				memoizedState: Bo.memoizedState,
				baseState: Bo.baseState,
				baseQueue: Bo.baseQueue,
				queue: Bo.queue,
				next: null
			}, Vo === null ? W.memoizedState = Vo = e : Vo = Vo.next = e;
		}
		return Vo;
	}
	function os() {
		return {
			lastEffect: null,
			events: null,
			stores: null,
			memoCache: null
		};
	}
	function ss(e) {
		var t = Ko;
		return Ko += 1, qo === null && (qo = []), e = Za(qo, e, t), t = W, (Vo === null ? t.memoizedState : Vo.next) === null && (t = t.alternate, F.H = t === null || t.memoizedState === null ? pc : mc), e;
	}
	function cs(e) {
		if (typeof e == "object" && e) {
			if (typeof e.then == "function") return ss(e);
			if (e.$$typeof === ue) return;
			if (e.$$typeof === P) return Ca(e);
		}
		throw Error(i(438, String(e)));
	}
	function ls(e) {
		var t = null, n = W.updateQueue;
		if (n !== null && (t = n.memoCache), t == null) {
			var r = W.alternate;
			r !== null && (r = r.updateQueue, r !== null && (r = r.memoCache, r != null && (t = {
				data: r.data.map(function(e) {
					return e.slice();
				}),
				index: 0
			})));
		}
		if (t ??= {
			data: [],
			index: 0
		}, n === null && (n = os(), W.updateQueue = n), n.memoCache = t, n = t.data[t.index], n === void 0) for (n = t.data[t.index] = Array(e), r = 0; r < e; r++) n[r] = ce;
		return t.index++, n;
	}
	function us(e, t) {
		return typeof t == "function" ? t(e) : t;
	}
	function ds(e) {
		return fs(as(), Bo, e);
	}
	function fs(e, t, n) {
		var r = e.queue;
		if (r === null) throw Error(i(311));
		r.lastRenderedReducer = n;
		var a = e.baseQueue, o = r.pending;
		if (o !== null) {
			if (a !== null) {
				var s = a.next;
				a.next = o.next, o.next = s;
			}
			t.baseQueue = a = o, r.pending = null;
		}
		if (o = e.baseState, a === null) e.memoizedState = o;
		else {
			t = a.next;
			var c = s = null, l = null, u = t, d = !1;
			do {
				var f = u.lane & -536870913;
				if (f === u.lane ? (zo & f) === f : (X & f) === f) {
					var p = u.revertLane;
					if (p === 0) l !== null && (l = l.next = {
						lane: 0,
						revertLane: 0,
						gesture: null,
						action: u.action,
						hasEagerState: u.hasEagerState,
						eagerState: u.eagerState,
						next: null
					}), f === Ia && (d = !0);
					else if ((zo & p) === p) {
						u = u.next, p === Ia && (d = !0);
						continue;
					} else f = {
						lane: 0,
						revertLane: u.revertLane,
						gesture: null,
						action: u.action,
						hasEagerState: u.hasEagerState,
						eagerState: u.eagerState,
						next: null
					}, l === null ? (c = l = f, s = o) : l = l.next = f, W.lanes |= p, ad |= p;
					f = u.action, Wo && n(o, f), o = u.hasEagerState ? u.eagerState : n(o, f);
				} else p = {
					lane: f,
					revertLane: u.revertLane,
					gesture: u.gesture,
					action: u.action,
					hasEagerState: u.hasEagerState,
					eagerState: u.eagerState,
					next: null
				}, l === null ? (c = l = p, s = o) : l = l.next = p, W.lanes |= f, ad |= f;
				u = u.next;
			} while (u !== null && u !== t);
			if (l === null ? s = o : l.next = c, !Vr(o, e.memoizedState) && (jc = !0, d && (n = La, n !== null))) throw n;
			e.memoizedState = o, e.baseState = s, e.baseQueue = l, r.lastRenderedState = o;
		}
		return a === null && (r.lanes = 0), [e.memoizedState, r.dispatch];
	}
	function ps(e) {
		var t = as(), n = t.queue;
		if (n === null) throw Error(i(311));
		n.lastRenderedReducer = e;
		var r = n.dispatch, a = n.pending, o = t.memoizedState;
		if (a !== null) {
			n.pending = null;
			var s = a = a.next;
			do
				o = e(o, s.action), s = s.next;
			while (s !== a);
			Vr(o, t.memoizedState) || (jc = !0), t.memoizedState = o, t.baseQueue === null && (t.baseState = o), n.lastRenderedState = o;
		}
		return [o, r];
	}
	function ms(e, t, n) {
		var r = W, a = as(), o = V;
		if (o) {
			if (n === void 0) throw Error(i(407));
			n = n();
		} else n = t();
		var s = !Vr((Bo || a).memoizedState, n);
		if (s && (a.memoizedState = n, jc = !0), a = a.queue, Rs(_s.bind(null, r, a, e), [e]), e = a.getSnapshot !== t || s || Vo !== null && !!(Vo.memoizedState.tag & 1), Ns(e ? 9 : 8, { destroy: void 0 }, gs.bind(null, r, a, n, t), null), e) {
			if (r.flags |= 2048, Qu === null) throw Error(i(349));
			o || zo & 127 || hs(r, t, n);
		}
		return n;
	}
	function hs(e, t, n) {
		e.flags |= 16384, e = {
			getSnapshot: t,
			value: n
		}, t = W.updateQueue, t === null ? (t = os(), W.updateQueue = t, t.stores = [e]) : (n = t.stores, n === null ? t.stores = [e] : n.push(e));
	}
	function gs(e, t, n, r) {
		t.value = n, t.getSnapshot = r, vs(t) && ys(e);
	}
	function _s(e, t, n) {
		return n(function() {
			vs(t) && ys(e);
		});
	}
	function vs(e) {
		var t = e.getSnapshot;
		e = e.value;
		try {
			var n = t();
			return !Vr(e, n);
		} catch {
			return !0;
		}
	}
	function ys(e) {
		var t = Di(e, 2);
		t !== null && Nd(t, e, 2);
	}
	function G(e) {
		var t = is();
		if (typeof e == "function") {
			var n = e;
			if (e = n(), Wo) {
				Ze(!0);
				try {
					n();
				} finally {
					Ze(!1);
				}
			}
		}
		return t.memoizedState = t.baseState = e, t.queue = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: us,
			lastRenderedState: e
		}, t;
	}
	function bs(e, t, n, r) {
		return e.baseState = n, fs(e, Bo, typeof r == "function" ? r : us);
	}
	function xs(e, t, n, r, a) {
		if (lc(e)) throw Error(i(485));
		if (e = t.action, e !== null) {
			var o = {
				payload: a,
				action: e,
				next: null,
				isTransition: !0,
				status: "pending",
				value: null,
				reason: null,
				listeners: [],
				then: function(e) {
					o.listeners.push(e);
				}
			};
			F.T === null ? o.isTransition = !1 : n(!0), r(o), n = t.pending, n === null ? (o.next = t.pending = o, Ss(t, o)) : (o.next = n.next, t.pending = n.next = o);
		}
	}
	function Ss(e, t) {
		var n = t.action, r = t.payload, i = e.state;
		if (t.isTransition) {
			var a = F.T, o = {};
			o.types = a === null ? null : a.types, F.T = o;
			try {
				var s = n(i, r), c = F.S;
				c !== null && c(o, s), Cs(e, t, s);
			} catch (n) {
				Ts(e, t, n);
			} finally {
				a !== null && o.types !== null && (a.types = o.types), F.T = a;
			}
		} else try {
			a = n(i, r), Cs(e, t, a);
		} catch (n) {
			Ts(e, t, n);
		}
	}
	function Cs(e, t, n) {
		typeof n == "object" && n && typeof n.then == "function" ? n.then(function(n) {
			ws(e, t, n);
		}, function(n) {
			return Ts(e, t, n);
		}) : ws(e, t, n);
	}
	function ws(e, t, n) {
		t.status = "fulfilled", t.value = n, Es(t), e.state = n, t = e.pending, t !== null && (n = t.next, n === t ? e.pending = null : (n = n.next, t.next = n, Ss(e, n)));
	}
	function Ts(e, t, n) {
		var r = e.pending;
		if (e.pending = null, r !== null) {
			r = r.next;
			do
				t.status = "rejected", t.reason = n, Es(t), t = t.next;
			while (t !== r);
		}
		e.action = null;
	}
	function Es(e) {
		e = e.listeners;
		for (var t = 0; t < e.length; t++) (0, e[t])();
	}
	function Ds(e, t) {
		return t;
	}
	function Os(e, t) {
		if (V) {
			var n = Qu.formState;
			if (n !== null) {
				e: {
					var r = W;
					if (V) {
						if (ra) {
							t: {
								for (var i = ra, a = aa; i.nodeType !== 8;) if (!a || (i = um(i.nextSibling), i === null)) {
									i = null;
									break t;
								}
								a = i.data, i = a === "F!" || a === "F" ? i : null;
							}
							if (i) {
								ra = um(i.nextSibling), r = i.data === "F!";
								break e;
							}
						}
						sa(r);
					}
					r = !1;
				}
				r && (t = n[0]);
			}
		}
		return n = is(), n.memoizedState = n.baseState = t, r = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: Ds,
			lastRenderedState: t
		}, n.queue = r, n = oc.bind(null, W, r), r.dispatch = n, r = G(!1), a = cc.bind(null, W, !1, r.queue), r = is(), i = {
			state: t,
			dispatch: null,
			action: e,
			pending: null
		}, r.queue = i, n = xs.bind(null, W, i, a, n), i.dispatch = n, r.memoizedState = e, [
			t,
			n,
			!1
		];
	}
	function ks(e) {
		return As(as(), Bo, e);
	}
	function As(e, t, n) {
		if (t = fs(e, t, Ds)[0], e = ds(us)[0], typeof t == "object" && t && typeof t.then == "function") try {
			var r = ss(t);
		} catch (e) {
			throw e === Ka ? Ja : e;
		}
		else r = t;
		t = as();
		var i = t.queue, a = i.dispatch;
		return n !== t.memoizedState && (W.flags |= 2048, Ns(9, { destroy: void 0 }, js.bind(null, i, n), null)), [
			r,
			a,
			e
		];
	}
	function js(e, t) {
		e.action = t;
	}
	function Ms(e) {
		var t = as(), n = Bo;
		if (n !== null) return As(t, n, e);
		as(), t = t.memoizedState, n = as();
		var r = n.queue.dispatch;
		return n.memoizedState = e, [
			t,
			r,
			!1
		];
	}
	function Ns(e, t, n, r) {
		return e = {
			tag: e,
			create: n,
			deps: r,
			inst: t,
			next: null
		}, t = W.updateQueue, t === null && (t = os(), W.updateQueue = t), n = t.lastEffect, n === null ? t.lastEffect = e.next = e : (r = n.next, n.next = e, e.next = r, t.lastEffect = e), e;
	}
	function Ps() {
		return as().memoizedState;
	}
	function Fs(e, t, n, r) {
		var i = is();
		W.flags |= e, i.memoizedState = Ns(1 | t, { destroy: void 0 }, n, r === void 0 ? null : r);
	}
	function Is(e, t, n, r) {
		var i = as();
		r = r === void 0 ? null : r;
		var a = i.memoizedState.inst;
		Bo !== null && r !== null && Xo(r, Bo.memoizedState.deps) ? i.memoizedState = Ns(t, a, n, r) : (W.flags |= e, i.memoizedState = Ns(1 | t, a, n, r));
	}
	function Ls(e, t) {
		Fs(8390656, 8, e, t);
	}
	function Rs(e, t) {
		Is(2048, 8, e, t);
	}
	function zs(e) {
		W.flags |= 4;
		var t = W.updateQueue;
		if (t === null) t = os(), W.updateQueue = t, t.events = [e];
		else {
			var n = t.events;
			n === null ? t.events = [e] : n.push(e);
		}
	}
	function Bs(e) {
		var t = as().memoizedState;
		return zs({
			ref: t,
			nextImpl: e
		}), function() {
			if (Zu & 2) throw Error(i(440));
			return t.impl.apply(void 0, arguments);
		};
	}
	function Vs(e, t) {
		return Is(4, 2, e, t);
	}
	function Hs(e, t) {
		return Is(4, 4, e, t);
	}
	function Us(e, t) {
		if (typeof t == "function") {
			e = e();
			var n = t(e);
			return function() {
				typeof n == "function" ? n() : t(null);
			};
		}
		if (t != null) return e = e(), t.current = e, function() {
			t.current = null;
		};
	}
	function Ws(e, t, n) {
		n = n == null ? null : n.concat([e]), Is(4, 4, Us.bind(null, t, e), n);
	}
	function Gs() {}
	function Ks(e, t) {
		var n = as();
		t = t === void 0 ? null : t;
		var r = n.memoizedState;
		return t !== null && Xo(t, r[1]) ? r[0] : (n.memoizedState = [e, t], e);
	}
	function qs(e, t) {
		var n = as();
		t = t === void 0 ? null : t;
		var r = n.memoizedState;
		if (t !== null && Xo(t, r[1])) return r[0];
		if (r = e(), Wo) {
			Ze(!0);
			try {
				e();
			} finally {
				Ze(!1);
			}
		}
		return n.memoizedState = [r, t], r;
	}
	function Js(e, t, n) {
		return n === void 0 || zo & 0x40000000 && !(X & 261930) ? e.memoizedState = t : (e.memoizedState = n, e = jd(), W.lanes |= e, ad |= e, n);
	}
	function Ys(e, t, n, r) {
		return Vr(n, t) ? n : Co.current === null ? !(zo & 106) || zo & 0x40000000 && !(X & 261930) ? (jc = !0, e.memoizedState = n) : (e = jd(), W.lanes |= e, ad |= e, t) : (e = Js(e, n, r), Vr(e, t) || (jc = !0), e);
	}
	function Xs(e, t, n, r, i) {
		var a = I.p;
		I.p = a !== 0 && 8 > a ? a : 8;
		var o = F.T, s = {};
		s.types = o === null ? null : o.types, F.T = s, cc(e, !1, t, n);
		try {
			var c = i(), l = F.S;
			l !== null && l(s, c), typeof c == "object" && c && typeof c.then == "function" ? sc(e, t, Ba(c, r), Ad(e)) : sc(e, t, r, Ad(e));
		} catch (n) {
			sc(e, t, {
				then: function() {},
				status: "rejected",
				reason: n
			}, Ad());
		} finally {
			I.p = a, o !== null && s.types !== null && (o.types = s.types), F.T = o;
		}
	}
	function Zs() {}
	function Qs(e, t, n, r) {
		if (e.tag !== 5) throw Error(i(476));
		Xs(e, $s(e).queue, t, ge, n === null ? Zs : function() {
			return ec(e), n(r);
		});
	}
	function $s(e) {
		var t = e.memoizedState;
		if (t !== null) return t;
		t = {
			memoizedState: ge,
			baseState: ge,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: us,
				lastRenderedState: ge
			},
			next: null
		};
		var n = {};
		return t.next = {
			memoizedState: n,
			baseState: n,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: us,
				lastRenderedState: n
			},
			next: null
		}, e.memoizedState = t, e = e.alternate, e !== null && (e.memoizedState = t), t;
	}
	function ec(e) {
		var t = $s(e);
		t.next === null && (t = e.alternate.memoizedState), sc(e, t.next.queue, {}, Ad());
	}
	function tc() {
		return Ca(sh);
	}
	function nc() {
		return as().memoizedState;
	}
	function rc() {
		return as().memoizedState;
	}
	function ic(e) {
		for (var t = e.return; t !== null;) {
			switch (t.tag) {
				case 24:
				case 3:
					var n = Ad();
					e = mo(n);
					var r = ho(t, e, n);
					r !== null && (Nd(r, t, n), go(r, t, n)), t = { cache: ka() }, e.payload = t;
					return;
			}
			t = t.return;
		}
	}
	function ac(e, t, n) {
		var r = Ad();
		n = {
			lane: r,
			revertLane: 0,
			gesture: null,
			action: n,
			hasEagerState: !1,
			eagerState: null,
			next: null
		}, lc(e) ? uc(t, n) : (n = Ei(e, t, n, r), n !== null && (Nd(n, e, r), dc(n, t, r)));
	}
	function oc(e, t, n) {
		sc(e, t, n, Ad());
	}
	function sc(e, t, n, r) {
		var i = {
			lane: r,
			revertLane: 0,
			gesture: null,
			action: n,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (lc(e)) uc(t, i);
		else {
			var a = e.alternate;
			if (e.lanes === 0 && (a === null || a.lanes === 0) && (a = t.lastRenderedReducer, a !== null)) try {
				var o = t.lastRenderedState, s = a(o, n);
				if (i.hasEagerState = !0, i.eagerState = s, Vr(s, o)) return Ti(e, t, i, 0), Qu === null && wi(), !1;
			} catch {}
			if (n = Ei(e, t, i, r), n !== null) return Nd(n, e, r), dc(n, t, r), !0;
		}
		return !1;
	}
	function cc(e, t, n, r) {
		if (r = {
			lane: 2,
			revertLane: Pf(),
			gesture: null,
			action: r,
			hasEagerState: !1,
			eagerState: null,
			next: null
		}, lc(e)) {
			if (t) throw Error(i(479));
		} else t = Ei(e, n, r, 2), t !== null && Nd(t, e, 2);
	}
	function lc(e) {
		var t = e.alternate;
		return e === W || t !== null && t === W;
	}
	function uc(e, t) {
		Uo = Ho = !0;
		var n = e.pending;
		n === null ? t.next = t : (t.next = n.next, n.next = t), e.pending = t;
	}
	function dc(e, t, n) {
		if (n & 4194048) {
			var r = t.lanes;
			r &= e.pendingLanes, n |= r, t.lanes = n, ht(e, n);
		}
	}
	var fc = {
		readContext: Ca,
		use: cs,
		useCallback: Yo,
		useContext: Yo,
		useEffect: Yo,
		useImperativeHandle: Yo,
		useLayoutEffect: Yo,
		useInsertionEffect: Yo,
		useMemo: Yo,
		useReducer: Yo,
		useRef: Yo,
		useState: Yo,
		useDebugValue: Yo,
		useDeferredValue: Yo,
		useTransition: Yo,
		useSyncExternalStore: Yo,
		useId: Yo,
		useHostTransitionStatus: Yo,
		useFormState: Yo,
		useActionState: Yo,
		useOptimistic: Yo,
		useMemoCache: Yo,
		useCacheRefresh: Yo,
		useEffectEvent: Yo
	}, pc = {
		readContext: Ca,
		use: cs,
		useCallback: function(e, t) {
			return is().memoizedState = [e, t === void 0 ? null : t], e;
		},
		useContext: Ca,
		useEffect: Ls,
		useImperativeHandle: function(e, t, n) {
			n = n == null ? null : n.concat([e]), Fs(4194308, 4, Us.bind(null, t, e), n);
		},
		useLayoutEffect: function(e, t) {
			return Fs(4194308, 4, e, t);
		},
		useInsertionEffect: function(e, t) {
			Fs(4, 2, e, t);
		},
		useMemo: function(e, t) {
			var n = is();
			t = t === void 0 ? null : t;
			var r = e();
			if (Wo) {
				Ze(!0);
				try {
					e();
				} finally {
					Ze(!1);
				}
			}
			return n.memoizedState = [r, t], r;
		},
		useReducer: function(e, t, n) {
			var r = is();
			if (n !== void 0) {
				var i = n(t);
				if (Wo) {
					Ze(!0);
					try {
						n(t);
					} finally {
						Ze(!1);
					}
				}
			} else i = t;
			return r.memoizedState = r.baseState = i, e = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: e,
				lastRenderedState: i
			}, r.queue = e, e = e.dispatch = ac.bind(null, W, e), [r.memoizedState, e];
		},
		useRef: function(e) {
			var t = is();
			return e = { current: e }, t.memoizedState = e;
		},
		useState: function(e) {
			e = G(e);
			var t = e.queue, n = oc.bind(null, W, t);
			return t.dispatch = n, [e.memoizedState, n];
		},
		useDebugValue: Gs,
		useDeferredValue: function(e, t) {
			return Js(is(), e, t);
		},
		useTransition: function() {
			var e = G(!1);
			return e = Xs.bind(null, W, e.queue, !0, !1), is().memoizedState = e, [!1, e];
		},
		useSyncExternalStore: function(e, t, n) {
			var r = W, a = is();
			if (V) {
				if (n === void 0) throw Error(i(407));
				n = n();
			} else {
				if (n = t(), Qu === null) throw Error(i(349));
				X & 127 || hs(r, t, n);
			}
			a.memoizedState = n;
			var o = {
				value: n,
				getSnapshot: t
			};
			return a.queue = o, Ls(_s.bind(null, r, o, e), [e]), r.flags |= 2048, Ns(9, { destroy: void 0 }, gs.bind(null, r, o, n, t), null), n;
		},
		useId: function() {
			var e = is(), t = Qu.identifierPrefix;
			if (V) {
				var n = Xi, r = B;
				n = (r & ~(1 << 32 - Qe(r) - 1)).toString(32) + n, t = "_" + t + "R_" + n, n = Go++, 0 < n && (t += "H" + n.toString(32)), t += "_";
			} else n = Jo++, t = "_" + t + "r_" + n.toString(32) + "_";
			return e.memoizedState = t;
		},
		useHostTransitionStatus: tc,
		useFormState: Os,
		useActionState: Os,
		useOptimistic: function(e) {
			var t = is();
			t.memoizedState = t.baseState = e;
			var n = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: null,
				lastRenderedState: null
			};
			return t.queue = n, t = cc.bind(null, W, !0, n), n.dispatch = t, [e, t];
		},
		useMemoCache: ls,
		useCacheRefresh: function() {
			return is().memoizedState = ic.bind(null, W);
		},
		useEffectEvent: function(e) {
			var t = is(), n = { impl: e };
			return t.memoizedState = n, function() {
				if (Zu & 2) throw Error(i(440));
				return n.impl.apply(void 0, arguments);
			};
		}
	}, mc = {
		readContext: Ca,
		use: cs,
		useCallback: Ks,
		useContext: Ca,
		useEffect: Rs,
		useImperativeHandle: Ws,
		useInsertionEffect: Vs,
		useLayoutEffect: Hs,
		useMemo: qs,
		useReducer: ds,
		useRef: Ps,
		useState: function() {
			return ds(us);
		},
		useDebugValue: Gs,
		useDeferredValue: function(e, t) {
			return Ys(as(), Bo.memoizedState, e, t);
		},
		useTransition: function() {
			var e = ds(us)[0], t = as().memoizedState;
			return [typeof e == "boolean" ? e : ss(e), t];
		},
		useSyncExternalStore: ms,
		useId: nc,
		useHostTransitionStatus: tc,
		useFormState: ks,
		useActionState: ks,
		useOptimistic: function(e, t) {
			return bs(as(), Bo, e, t);
		},
		useMemoCache: ls,
		useCacheRefresh: rc,
		useEffectEvent: Bs
	}, hc = {
		readContext: Ca,
		use: cs,
		useCallback: Ks,
		useContext: Ca,
		useEffect: Rs,
		useImperativeHandle: Ws,
		useInsertionEffect: Vs,
		useLayoutEffect: Hs,
		useMemo: qs,
		useReducer: ps,
		useRef: Ps,
		useState: function() {
			return ps(us);
		},
		useDebugValue: Gs,
		useDeferredValue: function(e, t) {
			var n = as();
			return Bo === null ? Js(n, e, t) : Ys(n, Bo.memoizedState, e, t);
		},
		useTransition: function() {
			var e = ps(us)[0], t = as().memoizedState;
			return [typeof e == "boolean" ? e : ss(e), t];
		},
		useSyncExternalStore: ms,
		useId: nc,
		useHostTransitionStatus: tc,
		useFormState: Ms,
		useActionState: Ms,
		useOptimistic: function(e, t) {
			var n = as();
			return Bo === null ? (n.baseState = e, [e, n.queue.dispatch]) : bs(n, Bo, e, t);
		},
		useMemoCache: ls,
		useCacheRefresh: rc,
		useEffectEvent: Bs
	};
	function gc(e, t, n, r) {
		t = e.memoizedState, n = n(r, t), n = n == null ? t : D({}, t, n), e.memoizedState = n, e.lanes === 0 && (e.updateQueue.baseState = n);
	}
	var _c = {
		enqueueSetState: function(e, t, n) {
			e = e._reactInternals;
			var r = Ad(), i = mo(r);
			i.payload = t, n != null && (i.callback = n), t = ho(e, i, r), t !== null && (Nd(t, e, r), go(t, e, r));
		},
		enqueueReplaceState: function(e, t, n) {
			e = e._reactInternals;
			var r = Ad(), i = mo(r);
			i.tag = 1, i.payload = t, n != null && (i.callback = n), t = ho(e, i, r), t !== null && (Nd(t, e, r), go(t, e, r));
		},
		enqueueForceUpdate: function(e, t) {
			e = e._reactInternals;
			var n = Ad(), r = mo(n);
			r.tag = 2, t != null && (r.callback = t), t = ho(e, r, n), t !== null && (Nd(t, e, n), go(t, e, n));
		}
	};
	function vc(e, t, n, r, i, a, o) {
		return e = e.stateNode, typeof e.shouldComponentUpdate == "function" ? e.shouldComponentUpdate(r, a, o) : t.prototype && t.prototype.isPureReactComponent ? !Hr(n, r) || !Hr(i, a) : !0;
	}
	function yc(e, t, n, r) {
		e = t.state, typeof t.componentWillReceiveProps == "function" && t.componentWillReceiveProps(n, r), typeof t.UNSAFE_componentWillReceiveProps == "function" && t.UNSAFE_componentWillReceiveProps(n, r), t.state !== e && _c.enqueueReplaceState(t, t.state, null);
	}
	function bc(e, t) {
		var n = t;
		if ("ref" in t) for (var r in n = {}, t) r !== "ref" && (n[r] = t[r]);
		if (e = e.defaultProps) for (var i in n === t && (n = D({}, n)), e) n[i] === void 0 && (n[i] = e[i]);
		return n;
	}
	function xc(e) {
		bi(e);
	}
	function Sc(e) {
		console.error(e);
	}
	function Cc(e) {
		bi(e);
	}
	function wc(e, t) {
		try {
			(0, e.onUncaughtError)(t.value, { componentStack: t.stack });
		} catch (e) {
			setTimeout(function() {
				throw e;
			});
		}
	}
	function Tc(e, t, n) {
		try {
			(0, e.onCaughtError)(n.value, {
				componentStack: n.stack,
				errorBoundary: t.tag === 1 ? t.stateNode : null
			});
		} catch (e) {
			setTimeout(function() {
				throw e;
			});
		}
	}
	function Ec(e, t, n) {
		return n = mo(n), n.tag = 3, n.payload = { element: null }, n.callback = function() {
			wc(e, t);
		}, n;
	}
	function Dc(e) {
		return e = mo(e), e.tag = 3, e;
	}
	function Oc(e, t, n, r) {
		var i = n.type.getDerivedStateFromError;
		if (typeof i == "function") {
			var a = r.value;
			e.payload = function() {
				return i(a);
			}, e.callback = function() {
				Tc(t, n, r);
			};
		}
		var o = n.stateNode;
		o !== null && typeof o.componentDidCatch == "function" && (e.callback = function() {
			Tc(t, n, r), typeof i != "function" && (_d === null ? _d = /* @__PURE__ */ new Set([this]) : _d.add(this));
			var e = r.stack;
			this.componentDidCatch(r.value, { componentStack: e === null ? "" : e });
		});
	}
	function kc(e, t, n, r, a) {
		if (n.flags |= 32768, typeof r == "object" && r && typeof r.then == "function") {
			if (t = n.alternate, t !== null && ba(t, n, a, !0), n = Oo.current, n !== null) {
				switch (n.tag) {
					case 31:
					case 13:
					case 19: return ko === null ? Gd() : n.alternate === null && id === 0 && (id = 3), n.flags &= -257, n.flags |= 65536, n.lanes = a, r === Ya ? n.flags |= 16384 : (t = n.updateQueue, t === null ? n.updateQueue = /* @__PURE__ */ new Set([r]) : t.add(r), mf(e, r, a)), !1;
					case 22: return n.flags |= 65536, r === Ya ? n.flags |= 16384 : (t = n.updateQueue, t === null ? (t = {
						transitions: null,
						markerInstances: null,
						retryQueue: /* @__PURE__ */ new Set([r])
					}, n.updateQueue = t) : (n = t.retryQueue, n === null ? t.retryQueue = /* @__PURE__ */ new Set([r]) : n.add(r)), mf(e, r, a)), !1;
				}
				throw Error(i(435, n.tag));
			}
			return mf(e, r, a), Gd(), !1;
		}
		if (V) return t = Oo.current, t === null ? (r !== oa && (t = Error(i(423), { cause: r }), fa(Hi(t, n))), e = e.current.alternate, e.flags |= 65536, a &= -a, e.lanes |= a, r = Hi(r, n), a = Ec(e.stateNode, r, a), _o(e, a), id !== 4 && (id = 2)) : (!(t.flags & 65536) && (t.flags |= 256), t.flags |= 65536, t.lanes = a, r !== oa && (e = Error(i(422), { cause: r }), fa(Hi(e, n)))), !1;
		var o = Error(i(520), { cause: r });
		if (o = Hi(o, n), ud === null ? ud = [o] : ud.push(o), id !== 4 && (id = 2), t === null) return !0;
		r = Hi(r, n), n = t;
		do {
			switch (n.tag) {
				case 3: return n.flags |= 65536, e = a & -a, n.lanes |= e, e = Ec(n.stateNode, r, e), _o(n, e), !1;
				case 1:
					if (t = n.type, o = n.stateNode, !(n.flags & 128) && (typeof t.getDerivedStateFromError == "function" || o !== null && typeof o.componentDidCatch == "function" && (_d === null || !_d.has(o)))) return n.flags |= 65536, a &= -a, n.lanes |= a, a = Dc(a), Oc(a, e, n, r), _o(n, a), !1;
					break;
				case 22: if (n.memoizedState !== null) return n.flags |= 65536, !1;
			}
			n = n.return;
		} while (n !== null);
		return !1;
	}
	var Ac = Error(i(461)), jc = !1;
	function Mc(e, t, n, r) {
		t.child = e === null ? lo(t, null, n, r) : co(t, e.child, n, r);
	}
	function Nc(e, t, n, r, i) {
		n = n.render;
		var a = t.ref;
		if ("ref" in r) {
			var o = {};
			for (var s in r) s !== "ref" && (o[s] = r[s]);
		} else o = r;
		return Sa(t), r = Zo(e, t, n, o, a, i), s = ts(), e !== null && !jc ? (ns(e, t, i), ol(e, t, i)) : (V && s && $i(t), t.flags |= 1, Mc(e, t, r, i), t.child);
	}
	function Pc(e, t, n, r, i) {
		if (e === null) {
			var a = n.type;
			return typeof a == "function" && !Ni(a) && a.defaultProps === void 0 && n.compare === null ? (t.tag = 15, t.type = a, Fc(e, t, a, r, i)) : (e = Ii(n.type, null, r, t, t.mode, i), e.ref = t.ref, e.return = t, t.child = e);
		}
		if (a = e.child, !sl(e, i)) {
			var o = a.memoizedProps;
			if (n = n.compare, n = n === null ? Hr : n, n(o, r) && e.ref === t.ref) return ol(e, t, i);
		}
		return t.flags |= 1, e = Pi(a, r), e.ref = t.ref, e.return = t, t.child = e;
	}
	function Fc(e, t, n, r, i) {
		if (e !== null) {
			var a = e.memoizedProps;
			if (Hr(a, r) && e.ref === t.ref) {
				if (jc = !1, t.pendingProps = r = a, sl(e, i)) e.flags & 131072 && (jc = !0);
				else return t.lanes = e.lanes, ol(e, t, i);
			}
		}
		return Hc(e, t, n, r, i);
	}
	function Ic(e, t, n, r) {
		var i = r.children, a = e === null ? null : e.memoizedState;
		if (e === null && t.stateNode === null && (t.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		}), r.mode === "hidden") {
			if (t.flags & 128) {
				if (a = a === null ? n : a.baseLanes | n, e !== null) {
					for (r = t.child = e.child, i = 0; r !== null;) i = i | r.lanes | r.childLanes, r = r.sibling;
					r = i & ~a;
				} else r = 0, t.child = null;
				return Rc(e, t, a, n, r);
			}
			if (n & 536870912) t.memoizedState = {
				baseLanes: 0,
				cachePool: null
			}, e !== null && Wa(t, a === null ? null : a.cachePool), a === null ? Eo() : To(t, a), Mo(t);
			else return r = t.lanes = 536870912, Rc(e, t, a === null ? n : a.baseLanes | n, n, r);
		} else a === null ? (e !== null && Wa(t, null), Eo(), No()) : (Wa(t, a.cachePool), To(t, a), No(), t.memoizedState = null);
		return Mc(e, t, i, n), t.child;
	}
	function Lc(e, t) {
		return e !== null && e.tag === 22 || t.stateNode !== null || (t.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		}), t.sibling;
	}
	function Rc(e, t, n, r, i) {
		var a = Ua();
		return a = a === null ? null : {
			parent: U._currentValue,
			pool: a
		}, t.memoizedState = {
			baseLanes: n,
			cachePool: a
		}, e !== null && Wa(t, null), Eo(), Mo(t), e !== null && ba(e, t, r, !0), t.childLanes = i, null;
	}
	function zc(e, t) {
		return t = Zc({
			mode: t.mode,
			children: t.children
		}, e.mode), t.ref = e.ref, e.child = t, t.return = e, t;
	}
	function Bc(e, t, n) {
		return co(t, e.child, null, n), e = zc(t, t.pendingProps), e.flags |= 2, Po(t), t.memoizedState = null, e;
	}
	function Vc(e, t, n) {
		var r = t.pendingProps, a = !!(t.flags & 128);
		if (t.flags &= -129, e === null) {
			if (V) {
				if (r.mode === "hidden") return e = zc(t, r), t.lanes = 536870912, e.memoizedState = {
					baseLanes: 0,
					cachePool: null
				}, Lc(null, e);
				if (jo(t), (e = ra) ? (e = om(e, aa), e = e !== null && e.data === "&" ? e : null, e !== null && (t.memoizedState = {
					dehydrated: e,
					treeContext: Yi === null ? null : {
						id: B,
						overflow: Xi
					},
					retryLane: 536870912,
					hydrationErrors: null
				}, n = zi(e), n.return = t, t.child = n, na = t, ra = null)) : e = null, e === null) throw sa(t);
				return t.lanes = 536870912, null;
			}
			return zc(t, r);
		}
		var o = e.memoizedState;
		if (o !== null) {
			var s = o.dehydrated;
			if (jo(t), a) {
				if (t.flags & 256) t.flags &= -257, t = Bc(e, t, n);
				else if (t.memoizedState !== null) t.child = e.child, t.flags |= 128, t = null;
				else throw Error(i(558));
			} else if (jc || ba(e, t, n, !1), a = (n & e.childLanes) !== 0, jc || a) {
				if (Co.current === null) {
					if (r = Qu, r !== null && (s = gt(r, n), s !== 0 && s !== o.retryLane)) throw o.retryLane = s, Di(e, s), Nd(r, e, s), Ac;
					Gd();
				}
				t = Bc(e, t, n);
			} else e = o.treeContext, ra = um(s.nextSibling), na = t, V = !0, ia = null, aa = !1, e !== null && ta(t, e), t = zc(t, r), t.flags |= 0x8001000;
			return t;
		}
		return e = Pi(e.child, {
			mode: r.mode,
			children: r.children
		}), e.ref = t.ref, t.child = e, e.return = t, e;
	}
	function K(e, t) {
		var n = t.ref;
		if (n === null) e !== null && e.ref !== null && (t.flags |= 4194816);
		else {
			if (typeof n != "function" && typeof n != "object") throw Error(i(284));
			(e === null || e.ref !== n) && (t.flags |= 4194816);
		}
	}
	function Hc(e, t, n, r, i) {
		return Sa(t), n = Zo(e, t, n, r, void 0, i), r = ts(), e !== null && !jc ? (ns(e, t, i), ol(e, t, i)) : (V && r && $i(t), t.flags |= 1, Mc(e, t, n, i), t.child);
	}
	function Uc(e, t, n, r, i, a) {
		return Sa(t), t.updateQueue = null, n = $o(t, r, n, i), Qo(e), r = ts(), e !== null && !jc ? (ns(e, t, a), ol(e, t, a)) : (V && r && $i(t), t.flags |= 1, Mc(e, t, n, a), t.child);
	}
	function Wc(e, t, n, r, i) {
		if (Sa(t), t.stateNode === null) {
			var a = Ai, o = n.contextType;
			typeof o == "object" && o && (a = Ca(o)), a = new n(r, a), t.memoizedState = a.state !== null && a.state !== void 0 ? a.state : null, a.updater = _c, t.stateNode = a, a._reactInternals = t, a = t.stateNode, a.props = r, a.state = t.memoizedState, a.refs = {}, fo(t), o = n.contextType, a.context = typeof o == "object" && o ? Ca(o) : Ai, a.state = t.memoizedState, o = n.getDerivedStateFromProps, typeof o == "function" && (gc(t, n, o, r), a.state = t.memoizedState), typeof n.getDerivedStateFromProps == "function" || typeof a.getSnapshotBeforeUpdate == "function" || typeof a.UNSAFE_componentWillMount != "function" && typeof a.componentWillMount != "function" || (o = a.state, typeof a.componentWillMount == "function" && a.componentWillMount(), typeof a.UNSAFE_componentWillMount == "function" && a.UNSAFE_componentWillMount(), o !== a.state && _c.enqueueReplaceState(a, a.state, null), bo(t, r, a, i), yo(), a.state = t.memoizedState), typeof a.componentDidMount == "function" && (t.flags |= 4194308), r = !0;
		} else if (e === null) {
			a = t.stateNode;
			var s = t.memoizedProps, c = bc(n, s);
			a.props = c;
			var l = a.context, u = n.contextType;
			o = Ai, typeof u == "object" && u && (o = Ca(u));
			var d = n.getDerivedStateFromProps;
			u = typeof d == "function" || typeof a.getSnapshotBeforeUpdate == "function", s = t.pendingProps !== s, u || typeof a.UNSAFE_componentWillReceiveProps != "function" && typeof a.componentWillReceiveProps != "function" || (s || l !== o) && yc(t, a, r, o), uo = !1;
			var f = t.memoizedState;
			a.state = f, bo(t, r, a, i), yo(), l = t.memoizedState, s || f !== l || uo ? (typeof d == "function" && (gc(t, n, d, r), l = t.memoizedState), (c = uo || vc(t, n, c, r, f, l, o)) ? (u || typeof a.UNSAFE_componentWillMount != "function" && typeof a.componentWillMount != "function" || (typeof a.componentWillMount == "function" && a.componentWillMount(), typeof a.UNSAFE_componentWillMount == "function" && a.UNSAFE_componentWillMount()), typeof a.componentDidMount == "function" && (t.flags |= 4194308)) : (typeof a.componentDidMount == "function" && (t.flags |= 4194308), t.memoizedProps = r, t.memoizedState = l), a.props = r, a.state = l, a.context = o, r = c) : (typeof a.componentDidMount == "function" && (t.flags |= 4194308), r = !1);
		} else {
			a = t.stateNode, po(e, t), o = t.memoizedProps, u = bc(n, o), a.props = u, d = t.pendingProps, f = a.context, l = n.contextType, c = Ai, typeof l == "object" && l && (c = Ca(l)), s = n.getDerivedStateFromProps, (l = typeof s == "function" || typeof a.getSnapshotBeforeUpdate == "function") || typeof a.UNSAFE_componentWillReceiveProps != "function" && typeof a.componentWillReceiveProps != "function" || (o !== d || f !== c) && yc(t, a, r, c), uo = !1, f = t.memoizedState, a.state = f, bo(t, r, a, i), yo();
			var p = t.memoizedState;
			o !== d || f !== p || uo || e !== null && e.dependencies !== null && xa(e.dependencies) ? (typeof s == "function" && (gc(t, n, s, r), p = t.memoizedState), (u = uo || vc(t, n, u, r, f, p, c) || e !== null && e.dependencies !== null && xa(e.dependencies)) ? (l || typeof a.UNSAFE_componentWillUpdate != "function" && typeof a.componentWillUpdate != "function" || (typeof a.componentWillUpdate == "function" && a.componentWillUpdate(r, p, c), typeof a.UNSAFE_componentWillUpdate == "function" && a.UNSAFE_componentWillUpdate(r, p, c)), typeof a.componentDidUpdate == "function" && (t.flags |= 4), typeof a.getSnapshotBeforeUpdate == "function" && (t.flags |= 1024)) : (typeof a.componentDidUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 4), typeof a.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 1024), t.memoizedProps = r, t.memoizedState = p), a.props = r, a.state = p, a.context = c, r = u) : (typeof a.componentDidUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 4), typeof a.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 1024), r = !1);
		}
		return a = r, K(e, t), r = !!(t.flags & 128), a || r ? (a = t.stateNode, n = r && typeof n.getDerivedStateFromError != "function" ? null : a.render(), t.flags |= 1, e !== null && r ? (t.child = co(t, e.child, null, i), t.child = co(t, null, n, i)) : Mc(e, t, n, i), t.memoizedState = a.state, e = t.child) : e = ol(e, t, i), e;
	}
	function Gc(e, t, n, r) {
		return ua(), t.flags |= 256, Mc(e, t, n, r), t.child;
	}
	var Kc = {
		dehydrated: null,
		treeContext: null,
		retryLane: 0,
		hydrationErrors: null
	};
	function qc(e) {
		return {
			baseLanes: e,
			cachePool: Ga()
		};
	}
	function Jc(e, t, n) {
		return e = e === null ? 0 : e.childLanes & ~n, t && (e |= cd), e;
	}
	function Yc(e, t, n) {
		var r = t.pendingProps, i = !1, a = !!(t.flags & 128), o;
		if ((o = a) || (o = e !== null && e.memoizedState === null ? !1 : !!(Fo.current & 2)), o && (i = !0, t.flags &= -129), o = !!(t.flags & 32), t.flags &= -33, e === null) {
			if (V) {
				if (i ? Ao(t) : No(), (e = ra) ? (e = om(e, aa), e = e !== null && e.data !== "&" ? e : null, e !== null && (t.memoizedState = {
					dehydrated: e,
					treeContext: Yi === null ? null : {
						id: B,
						overflow: Xi
					},
					retryLane: 536870912,
					hydrationErrors: null
				}, n = zi(e), n.return = t, t.child = n, na = t, ra = null)) : e = null, e === null) throw sa(t);
				return t.lanes = cm(e) ? 32 : 536870912, null;
			}
			return a = r.children, r = r.fallback, i ? (No(), i = t.mode, a = Zc({
				mode: "hidden",
				children: a
			}, i), r = Li(r, i, n, null), a.return = t, r.return = t, a.sibling = r, t.child = a, r = t.child, r.memoizedState = qc(n), r.childLanes = Jc(e, o, n), t.memoizedState = Kc, Lc(null, r)) : (Ao(t), Xc(t, a));
		}
		var s = e.memoizedState;
		if (s !== null) {
			var c = s.dehydrated;
			if (c !== null) return $c(e, t, a, o, r, c, s, n);
		}
		return i ? (No(), i = r.fallback, a = t.mode, s = e.child, c = s.sibling, r = Pi(s, {
			mode: "hidden",
			children: r.children
		}), r.subtreeFlags = s.subtreeFlags & 0x47f00000, c === null ? (i = Li(i, a, n, null), i.flags |= 2) : i = Pi(c, i), i.return = t, r.return = t, r.sibling = i, t.child = r, Lc(null, r), r = t.child, i = e.child.memoizedState, i === null ? i = qc(n) : (a = i.cachePool, a === null ? a = Ga() : (s = U._currentValue, a = a.parent === s ? a : {
			parent: s,
			pool: s
		}), i = {
			baseLanes: i.baseLanes | n,
			cachePool: a
		}), r.memoizedState = i, r.childLanes = Jc(e, o, n), t.memoizedState = Kc, Lc(e.child, r)) : (Ao(t), n = e.child, e = n.sibling, n = Pi(n, {
			mode: "visible",
			children: r.children
		}), n.return = t, n.sibling = null, e !== null && (o = t.deletions, o === null ? (t.deletions = [e], t.flags |= 16) : o.push(e)), t.child = n, t.memoizedState = null, n);
	}
	function Xc(e, t) {
		return t = Zc({
			mode: "visible",
			children: t
		}, e.mode), t.return = e, e.child = t;
	}
	function Zc(e, t) {
		return e = Mi(22, e, null, t), e.lanes = 0, e;
	}
	function Qc(e, t, n) {
		return co(t, e.child, null, n), e = Xc(t, t.pendingProps.children), e.flags |= 2, t.memoizedState = null, e;
	}
	function $c(e, t, n, r, a, o, s, c) {
		if (n) return t.flags & 256 ? (Ao(t), t.flags &= -257, Qc(e, t, c)) : t.memoizedState === null ? (No(), o = a.fallback, s = t.mode, a = Zc({
			mode: "visible",
			children: a.children
		}, s), o = Li(o, s, c, null), o.flags |= 2, a.return = t, o.return = t, a.sibling = o, t.child = a, co(t, e.child, null, c), a = t.child, a.memoizedState = qc(c), a.childLanes = Jc(e, r, c), t.memoizedState = Kc, Lc(null, a)) : (No(), t.child = e.child, t.flags |= 128, null);
		if (Ao(t), cm(o)) {
			if (r = o.nextSibling && o.nextSibling.dataset, r) var l = r.dgst;
			return r = l, r !== "" && (a = Error(i(419)), a.stack = "", a.digest = r, fa({
				value: a,
				source: null,
				stack: null
			})), Qc(e, t, c);
		}
		if (jc || ba(e, t, c, !1), r = (c & e.childLanes) !== 0, jc || r) {
			if (Co.current !== null) return Qc(e, t, c);
			if (r = Qu, r !== null && (a = gt(r, c), a !== 0 && a !== s.retryLane)) throw s.retryLane = a, Di(e, a), Nd(r, e, a), Ac;
			return sm(o) || Gd(), Qc(e, t, c);
		}
		return sm(o) ? (t.flags |= 192, t.child = e.child, null) : (e = s.treeContext, ra = um(o.nextSibling), na = t, V = !0, ia = null, aa = !1, e !== null && ta(t, e), t = Xc(t, a.children), t.flags |= 0x8001000, t);
	}
	function el(e, t, n) {
		e.lanes |= t;
		var r = e.alternate;
		r !== null && (r.lanes |= t), va(e.return, t, n);
	}
	function tl(e) {
		for (var t = null; e !== null;) {
			var n = e.alternate;
			n !== null && Ro(n) === null && (t = e), e = e.sibling;
		}
		return t;
	}
	function nl(e, t, n, r, i, a) {
		var o = e.memoizedState;
		o === null ? e.memoizedState = {
			isBackwards: t,
			rendering: null,
			renderingStartTime: 0,
			last: r,
			tail: n,
			tailMode: i,
			treeForkCount: a
		} : (o.isBackwards = t, o.rendering = null, o.renderingStartTime = 0, o.last = r, o.tail = n, o.tailMode = i, o.treeForkCount = a);
	}
	function rl(e) {
		var t = e.child;
		for (e.child = null; t !== null;) {
			var n = t.sibling;
			t.sibling = e.child, e.child = t, t = n;
		}
	}
	function il(e, t, n) {
		var r = t.pendingProps, i = r.revealOrder, a = r.tail;
		r = r.children;
		var o = Fo.current;
		if (t.flags & 128) return Io(t, o), null;
		var s = !!(o & 2);
		if (s ? (o = o & 1 | 2, t.flags |= 128) : o &= 1, Io(t, o), i === "backwards" && e !== null ? (rl(e), Mc(e, t, r, n), rl(e)) : Mc(e, t, r, n), r = V ? Ki : 0, !s && e !== null && e.flags & 128) e: for (e = t.child; e !== null;) {
			if (e.tag === 13) e.memoizedState !== null && el(e, n, t);
			else if (e.tag === 19) el(e, n, t);
			else if (e.child !== null) {
				e.child.return = e, e = e.child;
				continue;
			}
			if (e === t) break;
			for (; e.sibling === null;) {
				if (e.return === null || e.return === t) break e;
				e = e.return;
			}
			e.sibling.return = e.return, e = e.sibling;
		}
		switch (i) {
			case "backwards":
				n = tl(t.child), n === null ? (i = t.child, t.child = null) : (i = n.sibling, n.sibling = null, rl(t)), nl(t, !0, i, null, a, r);
				break;
			case "unstable_legacy-backwards":
				for (n = null, i = t.child, t.child = null; i !== null;) {
					if (e = i.alternate, e !== null && Ro(e) === null) {
						t.child = i;
						break;
					}
					e = i.sibling, i.sibling = n, n = i, i = e;
				}
				nl(t, !0, n, null, a, r);
				break;
			case "together":
				nl(t, !1, null, null, void 0, r);
				break;
			case "independent":
				t.memoizedState = null;
				break;
			default: n = tl(t.child), n === null ? (i = t.child, t.child = null) : (i = n.sibling, n.sibling = null), nl(t, !1, i, n, a, r);
		}
		return t.child;
	}
	function al(e, t, n) {
		var r = t.pendingProps;
		return ga(t, t.type, r.value), Mc(e, t, r.children, n), t.child;
	}
	function ol(e, t, n) {
		if (e !== null && (t.dependencies = e.dependencies), ad |= t.lanes, (n & t.childLanes) === 0) {
			if (e !== null) {
				if (ba(e, t, n, !1), (n & t.childLanes) === 0) return null;
			} else return null;
		}
		if (e !== null && t.child !== e.child) throw Error(i(153));
		if (t.child !== null) {
			for (e = t.child, n = Pi(e, e.pendingProps), t.child = n, n.return = t; e.sibling !== null;) e = e.sibling, n = n.sibling = Pi(e, e.pendingProps), n.return = t;
			n.sibling = null;
		}
		return t.child;
	}
	function sl(e, t) {
		return (e.lanes & t) !== 0 || (e = e.dependencies, !!(e !== null && xa(e)));
	}
	function cl(e, t, n) {
		switch (t.tag) {
			case 3:
				Te(t, t.stateNode.containerInfo), ga(t, U, e.memoizedState.cache), ua();
				break;
			case 27:
			case 5:
				De(t);
				break;
			case 4:
				Te(t, t.stateNode.containerInfo);
				break;
			case 10:
				ga(t, t.type, t.memoizedProps.value);
				break;
			case 31:
				if (t.memoizedState !== null) return t.flags |= 128, jo(t), null;
				break;
			case 13:
				var r = t.memoizedState;
				if (r !== null) {
					if (r.dehydrated !== null) return Ao(t), t.flags |= 128, null;
					r = ba(e, t, n, !1);
					var i = t.child.childLanes;
					return r || (n & i) !== 0 ? Yc(e, t, n) : (Ao(t), e = ol(e, t, n), e === null ? null : e.sibling);
				}
				Ao(t);
				break;
			case 19:
				if (t.flags & 128) return il(e, t, n);
				if (i = !!(e.flags & 128), r = (n & t.childLanes) !== 0, r ||= (ba(e, t, n, !1), (n & t.childLanes) !== 0), i) {
					if (r) return il(e, t, n);
					t.flags |= 128;
				}
				if (i = t.memoizedState, i !== null && (i.rendering = null, i.tail = null, i.lastEffect = null), Io(t, Fo.current), r) break;
				return null;
			case 22: return t.lanes = 0, Ic(e, t, n, t.pendingProps);
			case 24: ga(t, U, e.memoizedState.cache);
		}
		return ol(e, t, n);
	}
	function ll(e, t, n) {
		if (e !== null) {
			if (e.memoizedProps !== t.pendingProps) jc = !0;
			else {
				if (!sl(e, n) && !(t.flags & 128)) return jc = !1, cl(e, t, n);
				jc = !!(e.flags & 131072);
			}
		} else jc = !1, V && t.flags & 1048576 && Qi(t, Ki, t.index);
		switch (t.lanes = 0, t.tag) {
			case 16:
				e: {
					var r = t.pendingProps;
					if (e = Qa(t.elementType), t.type = e, typeof e == "function") Ni(e) ? (r = bc(e, r), t.tag = 1, t = Wc(null, t, e, r, n)) : (t.tag = 0, t = Hc(null, t, e, r, n));
					else {
						if (e != null) {
							var a = e.$$typeof;
							if (a === te) {
								t.tag = 11, t = Nc(null, t, e, r, n);
								break e;
							}
							if (a === ie) {
								t.tag = 14, t = Pc(null, t, e, r, n);
								break e;
							}
							if (a === P) {
								t.tag = 10, t.type = e, t = al(null, t, n);
								break e;
							}
						}
						throw t = me(e) || e, Error(i(306, t, ""));
					}
				}
				return t;
			case 0: return Hc(e, t, t.type, t.pendingProps, n);
			case 1: return r = t.type, a = bc(r, t.pendingProps), Wc(e, t, r, a, n);
			case 3:
				e: {
					if (Te(t, t.stateNode.containerInfo), e === null) throw Error(i(387));
					r = t.pendingProps;
					var o = t.memoizedState;
					a = o.element, po(e, t), bo(t, r, null, n);
					var s = t.memoizedState;
					if (r = s.cache, ga(t, U, r), r !== o.cache && ya(t, [U], n, !0), yo(), r = s.element, o.isDehydrated) {
						if (o = {
							element: r,
							isDehydrated: !1,
							cache: s.cache
						}, t.updateQueue.baseState = o, t.memoizedState = o, t.flags & 256) {
							t = Gc(e, t, r, n);
							break e;
						}
						if (r !== a) {
							a = Hi(Error(i(424)), t), fa(a), t = Gc(e, t, r, n);
							break e;
						}
						for (e = t.stateNode.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, ra = um(e.firstChild), na = t, V = !0, ia = null, aa = !0, n = lo(t, null, r, n), t.child = n; n;) n.flags = n.flags & -3 | 0x8001000, n = n.sibling;
					} else {
						if (ua(), r === a) {
							t = ol(e, t, n);
							break e;
						}
						Mc(e, t, r, n);
					}
					t = t.child;
				}
				return t;
			case 26: return K(e, t), e === null ? (n = Pm(t.type, null, t.pendingProps, null)) ? t.memoizedState = n : V || (t.stateNode = pp(t.type, t.pendingProps, Ce.current, t)) : t.memoizedState = Pm(t.type, e.memoizedProps, t.pendingProps, e.memoizedState), null;
			case 27: return De(t), e === null && V && (r = t.stateNode = gm(t.type, t.pendingProps, Ce.current), na = t, aa = !0, a = ra, Cp(t.type) ? (dm = a, ra = um(r.firstChild)) : ra = a), Mc(e, t, t.pendingProps.children, n), K(e, t), e === null && (t.flags |= 4194304), t.child;
			case 5: return e === null && V && ((a = r = ra) && (r = im(r, t.type, t.pendingProps, aa), r === null ? a = !1 : (t.stateNode = r, na = t, ra = um(r.firstChild), aa = !1, a = !0)), a || sa(t)), De(t), a = t.type, o = t.pendingProps, s = e === null ? null : e.memoizedProps, r = o.children, mp(a, o) ? r = null : s !== null && mp(a, s) && (t.flags |= 32), t.memoizedState !== null && (a = Zo(e, t, es, null, null, n), sh._currentValue = a), K(e, t), Mc(e, t, r, n), t.child;
			case 6: return e === null && V && ((e = n = ra) && (n = am(n, t.pendingProps, aa), n === null ? e = !1 : (t.stateNode = n, na = t, ra = null, e = !0)), e || sa(t)), null;
			case 13: return Yc(e, t, n);
			case 4: return Te(t, t.stateNode.containerInfo), r = t.pendingProps, e === null ? t.child = co(t, null, r, n) : Mc(e, t, r, n), t.child;
			case 11: return Nc(e, t, t.type, t.pendingProps, n);
			case 7: return r = t.pendingProps, K(e, t), Mc(e, t, r, n), t.child;
			case 8:
			case 12: return Mc(e, t, t.pendingProps.children, n), t.child;
			case 10: return al(e, t, n);
			case 9: return a = t.type._context, r = t.pendingProps.children, Sa(t), a = Ca(a), r = r(a), t.flags |= 1, Mc(e, t, r, n), t.child;
			case 14: return Pc(e, t, t.type, t.pendingProps, n);
			case 15: return Fc(e, t, t.type, t.pendingProps, n);
			case 19: return il(e, t, n);
			case 31: return Vc(e, t, n);
			case 22: return Ic(e, t, n, t.pendingProps);
			case 24: return Sa(t), r = Ca(U), e === null ? (a = Ua(), a === null && (a = Qu, o = ka(), a.pooledCache = o, o.refCount++, o !== null && (a.pooledCacheLanes |= n), a = o), t.memoizedState = {
				parent: r,
				cache: a
			}, fo(t), ga(t, U, a)) : ((e.lanes & n) !== 0 && (po(e, t), bo(t, null, null, n), yo()), a = e.memoizedState, o = t.memoizedState, a.parent === r ? (r = o.cache, ga(t, U, r), r !== a.cache && ya(t, [U], n, !0)) : (a = {
				parent: r,
				cache: r
			}, t.memoizedState = a, t.lanes === 0 && (t.memoizedState = t.updateQueue.baseState = a), ga(t, U, r))), Mc(e, t, t.pendingProps.children, n), t.child;
			case 30: return t.stateNode === null && (t.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}), r = t.pendingProps, r.name != null && r.name !== "auto" ? t.flags |= e === null ? 18882560 : 18874368 : V && $i(t), e !== null && e.memoizedProps.name !== r.name ? t.flags |= 4194816 : K(e, t), Mc(e, t, r.children, n), t.child;
			case 29: throw t.pendingProps;
		}
		throw Error(i(156, t.tag));
	}
	function ul(e) {
		e.flags |= 4;
	}
	function dl(e, t, n, r, i) {
		var a;
		if ((a = !!(e.mode & 32)) && (a = n === null ? Jm(t, r) : Jm(t, r) && (r.src !== n.src || r.srcSet !== n.srcSet)), a) {
			if (e.flags |= 16777216, (i & 335544128) === i) {
				if (e.stateNode.complete) e.flags |= 8192;
				else if (Hd()) e.flags |= 8192;
				else throw $a = Ya, qa;
			}
		} else e.flags &= -16777217;
	}
	function fl(e, t) {
		if (t.type !== "stylesheet" || t.state.loading & 4) e.flags &= -16777217;
		else if (e.flags |= 16777216, !Ym(t)) {
			if (Hd()) e.flags |= 8192;
			else throw $a = Ya, qa;
		}
	}
	function pl(e, t) {
		t !== null && (e.flags |= 4), e.flags & 16384 && (t = e.tag === 22 ? 536870912 : ut(), e.lanes |= t, ld |= t);
	}
	function ml(e, t) {
		if (!V) switch (e.tailMode) {
			case "visible": break;
			case "collapsed":
				for (var n = e.tail, r = null; n !== null;) n.alternate !== null && (r = n), n = n.sibling;
				r === null ? t || e.tail === null ? e.tail = null : e.tail.sibling = null : r.sibling = null;
				break;
			default:
				for (t = e.tail, n = null; t !== null;) t.alternate !== null && (n = t), t = t.sibling;
				n === null ? e.tail = null : n.sibling = null;
		}
	}
	function hl(e) {
		var t = e.alternate !== null && e.alternate.child === e.child, n = 0, r = 0;
		if (t) for (var i = e.child; i !== null;) n |= i.lanes | i.childLanes, r |= i.subtreeFlags & 0x47f00000, r |= i.flags & 0x47f00000, i.return = e, i = i.sibling;
		else for (i = e.child; i !== null;) n |= i.lanes | i.childLanes, r |= i.subtreeFlags, r |= i.flags, i.return = e, i = i.sibling;
		return e.subtreeFlags |= r, e.childLanes = n, t;
	}
	function gl(e, t, n) {
		var r = t.pendingProps;
		switch (ea(t), t.tag) {
			case 16:
			case 15:
			case 0:
			case 11:
			case 7:
			case 8:
			case 12:
			case 9:
			case 14:
			case 1: return hl(t), null;
			case 3: return n = t.stateNode, r = null, e !== null && (r = e.memoizedState.cache), t.memoizedState.cache !== r && (t.flags |= 2048), _a(U), Ee(), n.pendingContext && (n.context = n.pendingContext, n.pendingContext = null), (e === null || e.child === null) && (la(t) ? ul(t) : e === null || e.memoizedState.isDehydrated && !(t.flags & 256) || (t.flags |= 1024, da())), hl(t), null;
			case 26:
				var a = t.type, o = t.memoizedState;
				return e === null ? (ul(t), o === null ? (hl(t), dl(t, a, null, r, n)) : (hl(t), fl(t, o))) : o ? o === e.memoizedState ? (hl(t), t.flags &= -16777217) : (ul(t), hl(t), fl(t, o)) : (e = e.memoizedProps, e !== r && ul(t), hl(t), dl(t, a, e, r, n)), null;
			case 27:
				if (Oe(t), n = Ce.current, a = t.type, e !== null && t.stateNode != null) e.memoizedProps !== r && ul(t);
				else {
					if (!r) {
						if (t.stateNode === null) throw Error(i(166));
						return hl(t), t.subtreeFlags &= -33554433, null;
					}
					e = xe.current, la(t) ? H(t, e) : (e = gm(a, r, n), t.stateNode = e, ul(t));
				}
				return hl(t), t.subtreeFlags &= -33554433, null;
			case 5:
				if (Oe(t), a = t.type, e !== null && t.stateNode != null) e.memoizedProps !== r && ul(t);
				else {
					if (!r) {
						if (t.stateNode === null) throw Error(i(166));
						return hl(t), t.subtreeFlags &= -33554433, null;
					}
					if (o = xe.current, la(t)) H(t, o);
					else {
						var s = up(Ce.current);
						switch (o) {
							case 1:
								o = s.createElementNS("http://www.w3.org/2000/svg", a);
								break;
							case 2:
								o = s.createElementNS("http://www.w3.org/1998/Math/MathML", a);
								break;
							default: switch (a) {
								case "svg":
									o = s.createElementNS("http://www.w3.org/2000/svg", a);
									break;
								case "math":
									o = s.createElementNS("http://www.w3.org/1998/Math/MathML", a);
									break;
								case "script":
									o = s.createElement("div"), o.innerHTML = "<script><\/script>", o = o.removeChild(o.firstChild);
									break;
								case "select":
									o = typeof r.is == "string" ? s.createElement("select", { is: r.is }) : s.createElement("select"), r.multiple ? o.multiple = !0 : r.size && (o.size = r.size);
									break;
								default: o = typeof r.is == "string" ? s.createElement(a, { is: r.is }) : s.createElement(a);
							}
						}
						o[St] = t, o[Ct] = r;
						e: for (s = t.child; s !== null;) {
							if (s.tag === 5 || s.tag === 6) o.appendChild(s.stateNode);
							else if (s.tag !== 4 && s.tag !== 27 && s.child !== null) {
								s.child.return = s, s = s.child;
								continue;
							}
							if (s === t) break;
							for (; s.sibling === null;) {
								if (s.return === null || s.return === t) break e;
								s = s.return;
							}
							s.sibling.return = s.return, s = s.sibling;
						}
						switch (t.stateNode = o, rp(o, a, r), a) {
							case "button":
							case "input":
							case "select":
							case "textarea":
								r = !!r.autoFocus;
								break;
							case "img":
								r = !0;
								break;
							default: r = !1;
						}
						r && ul(t);
					}
				}
				return hl(t), t.subtreeFlags &= -33554433, dl(t, t.type, e === null ? null : e.memoizedProps, t.pendingProps, n), null;
			case 6:
				if (e && t.stateNode != null) e.memoizedProps !== r && ul(t);
				else {
					if (typeof r != "string" && t.stateNode === null) throw Error(i(166));
					if (e = Ce.current, la(t)) {
						if (e = t.stateNode, n = t.memoizedProps, r = null, a = na, a !== null) switch (a.tag) {
							case 27:
							case 5: r = a.memoizedProps;
						}
						e[St] = t, e = !!(e.nodeValue === n || r !== null && !0 === r.suppressHydrationWarning || ep(e.nodeValue, n)), e || sa(t, !0);
					} else e = up(e).createTextNode(r), e[St] = t, t.stateNode = e;
				}
				return hl(t), null;
			case 31:
				if (n = t.memoizedState, e === null || e.memoizedState !== null) {
					if (r = la(t), n !== null) {
						if (e === null) {
							if (!r) throw Error(i(318));
							if (e = t.memoizedState, e = e === null ? null : e.dehydrated, !e) throw Error(i(557));
							e[St] = t;
						} else ua(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
						hl(t), e = !1;
					} else n = da(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = n), e = !0;
					if (!e) return t.flags & 256 ? (Po(t), t) : (Po(t), null);
					if (t.flags & 128) throw Error(i(558));
				}
				return hl(t), null;
			case 13:
				if (r = t.memoizedState, e === null || e.memoizedState !== null && e.memoizedState.dehydrated !== null) {
					if (a = la(t), r !== null && r.dehydrated !== null) {
						if (e === null) {
							if (!a) throw Error(i(318));
							if (a = t.memoizedState, a = a === null ? null : a.dehydrated, !a) throw Error(i(317));
							a[St] = t;
						} else ua(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
						hl(t), a = !1;
					} else a = da(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = a), a = !0;
					if (!a) return t.flags & 256 ? (Po(t), t) : (Po(t), null);
				}
				return Po(t), t.flags & 128 ? (t.lanes = n, t) : (n = r !== null, e = e !== null && e.memoizedState !== null, n && (r = t.child, a = null, r.alternate !== null && r.alternate.memoizedState !== null && r.alternate.memoizedState.cachePool !== null && (a = r.alternate.memoizedState.cachePool.pool), o = null, r.memoizedState !== null && r.memoizedState.cachePool !== null && (o = r.memoizedState.cachePool.pool), o !== a && (r.flags |= 2048)), n !== e && n && (t.child.flags |= 8192), pl(t, t.updateQueue), hl(t), null);
			case 4: return Ee(), e === null && Wf(t.stateNode.containerInfo), t.flags |= 67108864, hl(t), null;
			case 10: return _a(t.type), hl(t), null;
			case 19:
				if (Lo(t), r = t.memoizedState, r === null) return hl(t), null;
				if (a = !!(t.flags & 128), o = r.rendering, o === null) {
					if (a) ml(r, !1);
					else {
						if (id !== 0 || e !== null && e.flags & 128) for (e = t.child; e !== null;) {
							if (o = Ro(e), o !== null) {
								for (t.flags |= 128, ml(r, !1), e = o.updateQueue, t.updateQueue = e, pl(t, e), t.subtreeFlags = 0, e = n, n = t.child; n !== null;) Fi(n, e), n = n.sibling;
								return Io(t, Fo.current & 1 | 2), V && Zi(t, r.treeForkCount), t.child;
							}
							e = e.sibling;
						}
						r.tail !== null && Ve() > hd && (t.flags |= 128, a = !0, ml(r, !1), t.lanes = 4194304);
					}
				} else {
					if (!a) {
						if (e = Ro(o), e !== null) {
							if (t.flags |= 128, a = !0, e = e.updateQueue, t.updateQueue = e, pl(t, e), ml(r, !0), r.tail === null && r.tailMode !== "collapsed" && r.tailMode !== "visible" && !o.alternate && !V) return hl(t), null;
						} else 2 * Ve() - r.renderingStartTime > hd && n !== 536870912 && (t.flags |= 128, a = !0, ml(r, !1), t.lanes = 4194304);
					}
					r.isBackwards ? (o.sibling = t.child, t.child = o) : (e = r.last, e === null ? t.child = o : e.sibling = o, r.last = o);
				}
				if (r.tail !== null) {
					e = r.tail;
					e: {
						for (n = e; n !== null;) {
							if (n.alternate !== null) {
								n = !1;
								break e;
							}
							n = n.sibling;
						}
						n = !0;
					}
					return r.rendering = e, r.tail = e.sibling, r.renderingStartTime = Ve(), e.sibling = null, o = Fo.current, o = a ? o & 1 | 2 : o & 1, r.tailMode === "visible" || r.tailMode === "collapsed" || !n || V ? Io(t, o) : (n = o, L(Oo, t), L(Fo, n), ko === null && (ko = t)), V && Zi(t, r.treeForkCount), e;
				}
				return hl(t), null;
			case 22:
			case 23: return Po(t), Do(), r = t.memoizedState !== null, e === null ? r && (t.flags |= 8192) : e.memoizedState !== null !== r && (t.flags |= 8192), r ? n & 536870912 && !(t.flags & 128) && (hl(t), t.subtreeFlags & 6 && (t.flags |= 8192)) : hl(t), n = t.updateQueue, n !== null && pl(t, n.retryQueue), n = null, e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), r = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (r = t.memoizedState.cachePool.pool), r !== n && (t.flags |= 2048), e !== null && be(Ha), null;
			case 24: return n = null, e !== null && (n = e.memoizedState.cache), t.memoizedState.cache !== n && (t.flags |= 2048), _a(U), hl(t), null;
			case 25: return null;
			case 30: return t.flags |= 33554432, hl(t), null;
		}
		throw Error(i(156, t.tag));
	}
	function _l(e, t) {
		switch (ea(t), t.tag) {
			case 1: return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 3: return _a(U), Ee(), e = t.flags, e & 65536 && !(e & 128) ? (t.flags = e & -65537 | 128, t) : null;
			case 26:
			case 27:
			case 5: return Oe(t), null;
			case 31:
				if (t.memoizedState !== null) {
					if (Po(t), t.alternate === null) throw Error(i(340));
					ua();
				}
				return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 13:
				if (Po(t), e = t.memoizedState, e !== null && e.dehydrated !== null) {
					if (t.alternate === null) throw Error(i(340));
					ua();
				}
				return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 19: return Lo(t), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, e = t.memoizedState, e !== null && (e.rendering = null, e.tail = null), t.flags |= 4, t) : null;
			case 4: return Ee(), null;
			case 10: return _a(t.type), null;
			case 22:
			case 23: return Po(t), Do(), e !== null && be(Ha), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 24: return _a(U), null;
			default: return null;
		}
	}
	function vl(e, t) {
		switch (ea(t), t.tag) {
			case 3:
				_a(U), Ee();
				break;
			case 26:
			case 27:
			case 5:
				Oe(t);
				break;
			case 4:
				Ee();
				break;
			case 31:
				t.memoizedState !== null && Po(t);
				break;
			case 13:
				Po(t);
				break;
			case 19:
				Lo(t);
				break;
			case 10:
				_a(t.type);
				break;
			case 22:
			case 23:
				Po(t), Do(), e !== null && be(Ha);
				break;
			case 24: _a(U);
		}
	}
	function yl(e, t) {
		try {
			var n = t.updateQueue, r = n === null ? null : n.lastEffect;
			if (r !== null) {
				var i = r.next;
				n = i;
				do {
					if ((n.tag & e) === e) {
						r = void 0;
						var a = n.create, o = n.inst;
						r = a(), o.destroy = r;
					}
					n = n.next;
				} while (n !== i);
			}
		} catch (e) {
			pf(t, t.return, e);
		}
	}
	function bl(e, t, n) {
		try {
			var r = t.updateQueue, i = r === null ? null : r.lastEffect;
			if (i !== null) {
				var a = i.next;
				r = a;
				do {
					if ((r.tag & e) === e) {
						var o = r.inst, s = o.destroy;
						if (s !== void 0) {
							o.destroy = void 0, i = t;
							var c = n, l = s;
							try {
								l();
							} catch (e) {
								pf(i, c, e);
							}
						}
					}
					r = r.next;
				} while (r !== a);
			}
		} catch (e) {
			pf(t, t.return, e);
		}
	}
	function xl(e) {
		var t = e.updateQueue;
		if (t !== null) {
			var n = e.stateNode;
			try {
				So(t, n);
			} catch (t) {
				pf(e, e.return, t);
			}
		}
	}
	function Sl(e, t, n) {
		n.props = bc(e.type, e.memoizedProps), n.state = e.memoizedState;
		try {
			n.componentWillUnmount();
		} catch (n) {
			pf(e, t, n);
		}
	}
	function Cl(e, t) {
		try {
			var n = e.ref;
			if (n !== null) {
				switch (e.tag) {
					case 26:
					case 27:
					case 5:
						var r = e.stateNode;
						break;
					case 30:
						var i = e.stateNode, a = _i(e.memoizedProps, i);
						(i.ref === null || i.ref.name !== a) && (i.ref = Fp(a)), r = i.ref;
						break;
					case 7:
						if (e.stateNode === null) {
							var o = new Ip(e);
							m(e.child, !1, $p, o, void 0, void 0), e.stateNode = o;
						}
						r = e.stateNode;
						break;
					default: r = e.stateNode;
				}
				typeof n == "function" ? e.refCleanup = n(r) : n.current = r;
			}
		} catch (n) {
			pf(e, t, n);
		}
	}
	function wl(e, t) {
		var n = e.ref, r = e.refCleanup;
		if (n !== null) {
			if (typeof r == "function") try {
				r();
			} catch (n) {
				pf(e, t, n);
			} finally {
				e.refCleanup = null, e = e.alternate, e != null && (e.refCleanup = null);
			}
			else if (typeof n == "function") try {
				n(null);
			} catch (n) {
				pf(e, t, n);
			}
			else n.current = null;
		}
	}
	function Tl(e, t) {
		if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && e.alternate === null && t !== null) for (var n = 0; n < t.length; n++) tm(e.stateNode, t[n]);
	}
	function El(e) {
		for (var t = e.return; t !== null && (kl(t) && tm(e.stateNode, t.stateNode), !Ol(t));) t = t.return;
	}
	function Dl(e) {
		for (var t = e.return; t !== null && (kl(t) && nm(e.stateNode, t.stateNode), !Ol(t));) t = t.return;
	}
	function Ol(e) {
		return e.tag === 5 || e.tag === 3 || e.tag === 27;
	}
	function kl(e) {
		return e && e.tag === 7 && e.stateNode !== null;
	}
	function Al(e) {
		var t = e.type, n = e.memoizedProps, r = e.stateNode;
		try {
			switch (t) {
				case "button":
				case "input":
				case "select":
				case "textarea":
					n.autoFocus && r.focus();
					break;
				case "img": n.src ? r.src = n.src : n.srcSet && (r.srcset = n.srcSet);
			}
		} catch (t) {
			pf(e, e.return, t);
		}
	}
	function jl(e, t, n) {
		try {
			var r = e.stateNode;
			ap(r, e.type, n, t), r[Ct] = t;
		} catch (t) {
			pf(e, e.return, t);
		}
	}
	function Ml(e) {
		return e.tag === 5 || e.tag === 3 || e.tag === 26 || e.tag === 27 && Cp(e.type) || e.tag === 4;
	}
	function Nl(e) {
		e: for (;;) {
			for (; e.sibling === null;) {
				if (e.return === null || Ml(e.return)) return null;
				e = e.return;
			}
			for (e.sibling.return = e.return, e = e.sibling; e.tag !== 5 && e.tag !== 6 && e.tag !== 18;) {
				if (e.tag === 27 && Cp(e.type) || e.flags & 2 || e.child === null || e.tag === 4) continue e;
				e.child.return = e, e = e.child;
			}
			if (!(e.flags & 2)) return e.stateNode;
		}
	}
	function Pl(e, t, n, r) {
		var i = e.tag;
		if (i === 5 || i === 6) i = e.stateNode, t ? (n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n).insertBefore(i, t) : (t = n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n, t.appendChild(i), n = n._reactRootContainer, n != null || t.onclick !== null || (t.onclick = vn)), Tl(e, r), z = !0;
		else if (i !== 4 && (i === 27 && (Tl(e, r), r = null, Cp(e.type) && (n = e.stateNode, t = null)), e = e.child, e !== null)) for (Pl(e, t, n, r), e = e.sibling; e !== null;) Pl(e, t, n, r), e = e.sibling;
	}
	function Fl(e, t, n, r) {
		var i = e.tag;
		if (i === 5 || i === 6) i = e.stateNode, t ? n.insertBefore(i, t) : n.appendChild(i), Tl(e, r), z = !0;
		else if (i !== 4 && (i === 27 && (Tl(e, r), r = null, Cp(e.type) && (n = e.stateNode)), e = e.child, e !== null)) for (Fl(e, t, n, r), e = e.sibling; e !== null;) Fl(e, t, n, r), e = e.sibling;
	}
	function Il(e) {
		var t = e.stateNode, n = e.memoizedProps;
		try {
			for (var r = e.type, i = t.attributes; i.length;) t.removeAttributeNode(i[0]);
			rp(t, r, n), t[St] = e, t[Ct] = n;
		} catch (t) {
			pf(e, e.return, t);
		}
	}
	var Ll = !1, q = null;
	function Rl(e) {
		(e.tag === 30 || e.subtreeFlags & 33554432) && (Ll = !0);
	}
	var zl = null;
	function Bl() {
		var e = zl;
		return zl = null, e;
	}
	var Vl = 0;
	function Hl(e, t, n, r, i) {
		return Vl = 0, Ul(e.child, t, n, r, i);
	}
	function Ul(e, t, n, r, i) {
		for (var a = !1; e !== null;) {
			if (e.tag === 5) {
				var o = e.stateNode;
				if (r !== null) {
					var s = kp(o);
					r.push(s), s.view && (a = !0);
				} else a || kp(o).view && (a = !0);
				Ll = !0, Ep(o, Vl === 0 ? t : t + "_" + Vl, n), Vl++;
			} else e.tag === 22 && e.memoizedState !== null || e.tag === 30 && i || Ul(e.child, t, n, r, i) && (a = !0);
			e = e.sibling;
		}
		return a;
	}
	function Wl(e, t) {
		for (; e !== null;) e.tag === 5 ? Dp(e.stateNode, e.memoizedProps) : e.tag === 22 && e.memoizedState !== null || e.tag === 30 && t || Wl(e.child, t), e = e.sibling;
	}
	function Gl(e) {
		if (e.subtreeFlags & 18874368) for (e = e.child; e !== null;) {
			if ((e.tag !== 22 || e.memoizedState === null) && (Gl(e), e.tag === 30 && e.flags & 18874368 && e.stateNode.paired)) {
				var t = e.memoizedProps;
				if (t.name == null || t.name === "auto") throw Error(i(544));
				var n = t.name;
				t = yi(t.default, t.share), t !== "none" && (Hl(e, n, t, null, !1) || Wl(e.child, !1));
			}
			e = e.sibling;
		}
	}
	function Kl(e, t) {
		if (e.tag === 30) {
			var n = e.stateNode, r = e.memoizedProps, i = _i(r, n), a = yi(r.default, n.paired ? r.share : r.enter);
			a === "none" ? Gl(e) : Hl(e, i, a, null, !1) ? (Gl(e), n.paired || t || Md(e, r.onEnter)) : Wl(e.child, !1);
		} else if (e.subtreeFlags & 33554432) for (e = e.child; e !== null;) Kl(e, t), e = e.sibling;
		else Gl(e);
	}
	function ql(e) {
		if (q !== null && q.size !== 0) {
			var t = q;
			if (e.subtreeFlags & 18874368) for (e = e.child; e !== null;) {
				if (e.tag !== 22 || e.memoizedState === null) {
					if (e.tag === 30 && e.flags & 18874368) {
						var n = e.memoizedProps, r = n.name;
						if (r != null && r !== "auto") {
							var i = t.get(r);
							if (i !== void 0) {
								var a = yi(n.default, n.share);
								if (a !== "none" && (Hl(e, r, a, null, !1) ? (a = e.stateNode, i.paired = a, a.paired = i, Md(e, n.onShare)) : Wl(e.child, !1)), t.delete(r), t.size === 0) break;
							}
						}
					}
					ql(e);
				}
				e = e.sibling;
			}
		}
	}
	function Jl(e) {
		if (e.tag === 30) {
			var t = e.memoizedProps, n = _i(t, e.stateNode), r = q === null ? void 0 : q.get(n), i = yi(t.default, r === void 0 ? t.exit : t.share);
			i !== "none" && (Hl(e, n, i, null, !1) ? r === void 0 ? Md(e, t.onExit) : (i = e.stateNode, r.paired = i, i.paired = r, q.delete(n), Md(e, t.onShare)) : Wl(e.child, !1)), q !== null && ql(e);
		} else if (e.subtreeFlags & 33554432) for (e = e.child; e !== null;) Jl(e), e = e.sibling;
		else q !== null && ql(e);
	}
	function Yl(e) {
		for (e = e.child; e !== null;) {
			if (e.tag === 30) {
				var t = e.memoizedProps, n = _i(t, e.stateNode);
				t = yi(t.default, t.update), e.flags &= -5, t !== "none" && Hl(e, n, t, e.memoizedState = [], !1);
			} else e.subtreeFlags & 33554432 && Yl(e);
			e = e.sibling;
		}
	}
	function Xl(e) {
		if (e.subtreeFlags & 18874368) for (e = e.child; e !== null;) {
			if (e.tag !== 22 || e.memoizedState === null) {
				if (e.tag === 30 && e.flags & 18874368) {
					var t = e.stateNode;
					t.paired !== null && (t.paired = null, Wl(e.child, !1));
				}
				Xl(e);
			}
			e = e.sibling;
		}
	}
	function Zl(e) {
		if (e.tag === 30) e.stateNode.paired = null, Wl(e.child, !1), Xl(e);
		else if (e.subtreeFlags & 33554432) for (e = e.child; e !== null;) Zl(e), e = e.sibling;
		else Xl(e);
	}
	function Ql(e) {
		for (e = e.child; e !== null;) e.tag === 30 ? Wl(e.child, !1) : e.subtreeFlags & 33554432 && Ql(e), e = e.sibling;
	}
	function $l(e, t, n, r, i, a, o) {
		for (var s = !1; t !== null;) {
			if (t.tag === 5) {
				var c = t.stateNode;
				if (a !== null && Vl < a.length) {
					var l = a[Vl], u = kp(c);
					(l.view || u.view) && (s = !0);
					var d;
					if (d = !(e.flags & 4)) {
						if (u.clip) d = !0;
						else {
							d = l.rect;
							var f = u.rect;
							d = d.y !== f.y || d.x !== f.x || d.height !== f.height || d.width !== f.width;
						}
					}
					d && (e.flags |= 4), u.abs ? u = !l.abs : (l = l.rect, u = u.rect, u = l.height !== u.height || l.width !== u.width), u && (e.flags |= 32);
				} else e.flags |= 32;
				e.flags & 4 && Ep(c, Vl === 0 ? n : n + "_" + Vl, i), s && e.flags & 4 || (zl === null && (zl = []), zl.push(c, Vl === 0 ? r : r + "_" + Vl, t.memoizedProps)), Vl++;
			} else (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && o ? e.flags |= t.flags & 32 : $l(e, t.child, n, r, i, a, o) && (s = !0));
			t = t.sibling;
		}
		return s;
	}
	function eu(e, t) {
		for (e = e.child; e !== null;) {
			if (e.tag === 30) {
				var n = e.memoizedProps, r = e.stateNode, i = _i(n, r), a = yi(n.default, n.update);
				if (t) {
					r = r.clones;
					var o = r === null ? null : r.map(Ap);
				} else o = e.memoizedState, e.memoizedState = null;
				r = e;
				var s = e.child;
				Vl = 0, i = $l(r, s, i, i, a, o, !1), e.flags & 4 && i && (t || Md(e, n.onUpdate));
			} else e.subtreeFlags & 33554432 && eu(e, t);
			e = e.sibling;
		}
	}
	var tu = !1, nu = !1, ru = !1, iu = !1, au = typeof WeakSet == "function" ? WeakSet : Set, ou = null, su = !1, cu = !1, lu = !1, uu = !1;
	function du(e, t, n) {
		if (e = e.containerInfo, cp = gh, e = qr(e), Jr(e)) {
			if ("selectionStart" in e) var r = {
				start: e.selectionStart,
				end: e.selectionEnd
			};
			else e: {
				r = (r = e.ownerDocument) && r.defaultView || window;
				var i = r.getSelection && r.getSelection();
				if (i && i.rangeCount !== 0) {
					r = i.anchorNode;
					var a = i.anchorOffset, o = i.focusNode;
					i = i.focusOffset;
					try {
						r.nodeType, o.nodeType;
					} catch {
						r = null;
						break e;
					}
					var s = 0, c = -1, l = -1, u = 0, d = 0, f = e, p = null;
					t: for (;;) {
						for (var m; f !== r || a !== 0 && f.nodeType !== 3 || (c = s + a), f !== o || i !== 0 && f.nodeType !== 3 || (l = s + i), f.nodeType === 3 && (s += f.nodeValue.length), (m = f.firstChild) !== null;) p = f, f = m;
						for (;;) {
							if (f === e) break t;
							if (p === r && ++u === a && (c = s), p === o && ++d === i && (l = s), (m = f.nextSibling) !== null) break;
							f = p, p = f.parentNode;
						}
						f = m;
					}
					r = c === -1 || l === -1 ? null : {
						start: c,
						end: l
					};
				} else r = null;
			}
			r ||= {
				start: 0,
				end: 0
			};
		} else r = null;
		for (lp = {
			focusedElem: e,
			selectionRange: r
		}, gh = !1, n = (n & 335544064) === n, ou = t, t = n ? 9270 : 1024; ou !== null;) {
			if (e = ou, n && (r = e.deletions, r !== null)) for (a = 0; a < r.length; a++) n && Jl(r[a]);
			if (e.alternate === null && e.flags & 2) n && Rl(e), fu(n);
			else {
				if (e.tag === 22) {
					if (r = e.alternate, e.memoizedState !== null) {
						r !== null && r.memoizedState === null && n && Jl(r), fu(n);
						continue;
					}
					if (r !== null && r.memoizedState !== null) {
						n && Rl(e), fu(n);
						continue;
					}
				}
				r = e.child, (e.subtreeFlags & t) !== 0 && r !== null ? (r.return = e, ou = r) : (n && Yl(e), fu(n));
			}
		}
		q = null;
	}
	function fu(e) {
		for (; ou !== null;) {
			var t = ou, n = e, r = t.alternate, a = t.flags;
			switch (t.tag) {
				case 0:
				case 11:
				case 15: break;
				case 1:
					if (a & 1024 && r !== null) {
						n = void 0, a = r.memoizedProps, r = r.memoizedState;
						var o = t.stateNode;
						try {
							var s = bc(t.type, a);
							n = o.getSnapshotBeforeUpdate(s, r), o.__reactInternalSnapshotBeforeUpdate = n;
						} catch (e) {
							pf(t, t.return, e);
						}
					}
					break;
				case 3:
					if (a & 1024) {
						if (r = t.stateNode.containerInfo, n = r.nodeType, n === 9) rm(r);
						else if (n === 1) switch (r.nodeName) {
							case "HEAD":
							case "HTML":
							case "BODY":
								rm(r);
								break;
							default: r.textContent = "";
						}
					}
					break;
				case 5:
				case 26:
				case 27:
				case 6:
				case 4:
				case 17: break;
				case 30:
					n && r !== null && (n = _i(r.memoizedProps, r.stateNode), a = t.memoizedProps, a = yi(a.default, a.update), a !== "none" && Hl(r, n, a, r.memoizedState = [], !0));
					break;
				default: if (a & 1024) throw Error(i(163));
			}
			if (r = t.sibling, r !== null) {
				r.return = t.return, ou = r;
				break;
			}
			ou = t.return;
		}
	}
	function pu(e, t, n) {
		var r = n.flags;
		switch (n.tag) {
			case 0:
			case 11:
			case 15:
				Mu(e, n), r & 4 && yl(5, n);
				break;
			case 1:
				if (Mu(e, n), r & 4) {
					if (e = n.stateNode, t === null) try {
						e.componentDidMount();
					} catch (e) {
						pf(n, n.return, e);
					}
					else {
						var i = bc(n.type, t.memoizedProps);
						t = t.memoizedState;
						try {
							e.componentDidUpdate(i, t, e.__reactInternalSnapshotBeforeUpdate);
						} catch (e) {
							pf(n, n.return, e);
						}
					}
				}
				r & 64 && xl(n), r & 512 && Cl(n, n.return);
				break;
			case 3:
				if (Mu(e, n), r & 64 && (e = n.updateQueue, e !== null)) {
					if (t = null, n.child !== null) switch (n.child.tag) {
						case 27:
						case 5:
						case 1: t = n.child.stateNode;
					}
					try {
						So(e, t);
					} catch (e) {
						pf(n, n.return, e);
					}
				}
				break;
			case 27: t === null && r & 4 && Il(n);
			case 26:
			case 5:
				Mu(e, n), t === null && r & 4 && Al(n), r & 512 && Cl(n, n.return);
				break;
			case 12:
				Mu(e, n);
				break;
			case 31:
				Mu(e, n), r & 4 && Su(e, n);
				break;
			case 13:
				Mu(e, n), r & 4 && Cu(e, n), r & 64 && (e = n.memoizedState, e !== null && (e = e.dehydrated, e !== null && (n = _f.bind(null, n), lm(e, n))));
				break;
			case 22:
				if (r = n.memoizedState !== null || tu, !r) {
					var a = t !== null && t.memoizedState !== null || nu;
					t = tu, i = nu, tu = r, (nu = a) && !i ? (r = 2, n.subtreeFlags & 8772 && (r |= 1), Pu(e, n, r)) : Mu(e, n), tu = t, nu = i;
				}
				break;
			case 30:
				Mu(e, n), r & 512 && Cl(n, n.return);
				break;
			case 7: r & 512 && Cl(n, n.return);
			default: Mu(e, n);
		}
	}
	function mu(e, t) {
		for (e = e.child; e !== null;) hu(e, t), e = e.sibling;
	}
	function hu(e, t) {
		switch (e.tag) {
			case 5:
			case 26:
				try {
					var n = e.stateNode;
					if (t) {
						var r = n.style;
						typeof r.setProperty == "function" ? r.setProperty("display", "none", "important") : r.display = "none";
					} else {
						var i = e.stateNode, a = e.memoizedProps.style, o = a != null && a.hasOwnProperty("display") ? a.display : null;
						i.style.display = o == null || typeof o == "boolean" ? "" : ("" + o).trim();
					}
				} catch (t) {
					pf(e, e.return, t);
				}
				gu(e, t);
				break;
			case 6:
				try {
					e.stateNode.nodeValue = t ? "" : e.memoizedProps, z = !0;
				} catch (t) {
					pf(e, e.return, t);
				}
				break;
			case 18:
				try {
					var s = e.stateNode;
					t ? Tp(s, !0) : Tp(e.stateNode, !1);
				} catch (t) {
					pf(e, e.return, t);
				}
				break;
			case 22:
			case 23:
				e.memoizedState === null && mu(e, t);
				break;
			default: mu(e, t);
		}
	}
	function gu(e, t) {
		if (e.subtreeFlags & 67108864) for (e = e.child; e !== null;) {
			e: {
				var n = e, r = t;
				switch (n.tag) {
					case 4:
						hu(n, r);
						break e;
					case 22:
						n.memoizedState === null && gu(n, r);
						break e;
					default: gu(n, r);
				}
			}
			e = e.sibling;
		}
	}
	function _u(e) {
		var t = e.alternate;
		t !== null && (e.alternate = null, _u(t)), e.child = null, e.deletions = null, e.sibling = null, e.tag === 5 && (t = e.stateNode, t !== null && jt(t)), e.stateNode = null, e.return = null, e.dependencies = null, e.memoizedProps = null, e.memoizedState = null, e.pendingProps = null, e.stateNode = null, e.updateQueue = null;
	}
	var vu = null, yu = !1;
	function bu(e, t, n) {
		for (n = n.child; n !== null;) xu(e, t, n), n = n.sibling;
	}
	function xu(e, t, n) {
		if (R && typeof R.onCommitFiberUnmount == "function") try {
			R.onCommitFiberUnmount(Xe, n);
		} catch {}
		switch (n.tag) {
			case 26:
				nu || wl(n, t), bu(e, t, n), n.memoizedState ? n.memoizedState.count-- : n.stateNode && !nu && (n = n.stateNode, n.parentNode.removeChild(n));
				break;
			case 27:
				nu || wl(n, t), Dl(n);
				var r = vu, i = yu;
				Cp(n.type) && (vu = n.stateNode, yu = !1), bu(e, t, n), _m(n.stateNode, n.type, n.memoizedProps), vu = r, yu = i;
				break;
			case 5: nu || wl(n, t), Dl(n);
			case 6:
				if (n.tag === 6 && Dl(n), r = vu, i = yu, vu = null, bu(e, t, n), vu = r, yu = i, vu !== null) {
					if (yu) try {
						(vu.nodeType === 9 ? vu.body : vu.nodeName === "HTML" ? vu.ownerDocument.body : vu).removeChild(n.stateNode), z = !0;
					} catch (e) {
						pf(n, t, e);
					}
					else try {
						vu.removeChild(n.stateNode), z = !0;
					} catch (e) {
						pf(n, t, e);
					}
				}
				break;
			case 18:
				vu !== null && (yu ? (e = vu, wp(e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, n.stateNode), Hh(e)) : wp(vu, n.stateNode));
				break;
			case 4:
				r = vu, i = yu, vu = n.stateNode.containerInfo, yu = !0, bu(e, t, n), vu = r, yu = i;
				break;
			case 0:
			case 11:
			case 14:
			case 15:
				bl(2, n, t), nu || bl(4, n, t), bu(e, t, n);
				break;
			case 1:
				nu || (wl(n, t), r = n.stateNode, typeof r.componentWillUnmount == "function" && Sl(n, t, r)), bu(e, t, n);
				break;
			case 21:
				bu(e, t, n);
				break;
			case 22:
				nu = (r = nu) || n.memoizedState !== null, bu(e, t, n), nu = r;
				break;
			case 30:
				wl(n, t), bu(e, t, n);
				break;
			case 7:
				nu || wl(n, t), bu(e, t, n);
				break;
			default: bu(e, t, n);
		}
	}
	function Su(e, t) {
		if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null))) {
			e = e.dehydrated;
			try {
				Hh(e);
			} catch (e) {
				pf(t, t.return, e);
			}
		}
	}
	function Cu(e, t) {
		if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null && (e = e.dehydrated, e !== null)))) try {
			Hh(e);
		} catch (e) {
			pf(t, t.return, e);
		}
	}
	function wu(e) {
		switch (e.tag) {
			case 31:
			case 13:
			case 19:
				var t = e.stateNode;
				return t === null && (t = e.stateNode = new au()), t;
			case 22: return e = e.stateNode, t = e._retryCache, t === null && (t = e._retryCache = new au()), t;
			default: throw Error(i(435, e.tag));
		}
	}
	function J(e, t) {
		var n = wu(e);
		t.forEach(function(t) {
			if (!n.has(t)) {
				n.add(t);
				var r = vf.bind(null, e, t);
				t.then(r, r);
			}
		});
	}
	function Tu(e, t, n) {
		var r = t.deletions;
		if (r !== null) for (var a = 0; a < r.length; a++) {
			var o = r[a], s = e, c = t, l = c;
			e: for (; l !== null;) {
				switch (l.tag) {
					case 27:
						if (Cp(l.type)) {
							vu = l.stateNode, yu = !1;
							break e;
						}
						break;
					case 5:
						vu = l.stateNode, yu = !1;
						break e;
					case 3:
					case 4:
						vu = l.stateNode.containerInfo, yu = !0;
						break e;
				}
				l = l.return;
			}
			if (vu === null) throw Error(i(160));
			xu(s, c, o), vu = null, yu = !1, s = o.alternate, s !== null && (s.return = null), o.return = null;
		}
		if (t.subtreeFlags & 13886) for (t = t.child; t !== null;) Du(t, e, n), t = t.sibling;
	}
	var Eu = null;
	function Du(e, t, n) {
		var r = e.alternate, a = e.flags;
		switch (e.tag) {
			case 0:
			case 11:
			case 14:
			case 15:
				if (a & 4 && (r = e.updateQueue, r = r === null ? null : r.events, r !== null)) for (var o = 0; o < r.length; o++) {
					var s = r[o];
					s.ref.impl = s.nextImpl;
				}
				Tu(t, e, n), Ou(e), a & 4 && (bl(3, e, e.return), yl(3, e), bl(5, e, e.return));
				break;
			case 1:
				Tu(t, e, n), Ou(e), a & 512 && (nu || r === null || wl(r, r.return)), a & 64 && tu && (e = e.updateQueue, e !== null && (t = e.callbacks, t !== null && (n = e.shared.hiddenCallbacks, e.shared.hiddenCallbacks = n === null ? t : n.concat(t))));
				break;
			case 26:
				if (o = Eu, Tu(t, e, n), Ou(e), a & 512 && (nu || r === null || wl(r, r.return)), a & 4) {
					if (a = r === null ? null : r.memoizedState, n = e.memoizedState, r === null) {
						if (n === null) {
							if (e.stateNode === null) {
								if (tu) e.stateNode = pp(e.type, e.memoizedProps, t.containerInfo, e);
								else {
									e: {
										t = e.type, n = e.memoizedProps, a = o.ownerDocument || o;
										t: switch (t) {
											case "title":
												r = a.getElementsByTagName("title")[0], (!r || r[kt] || r[St] || r.namespaceURI === "http://www.w3.org/2000/svg" || r.hasAttribute("itemprop")) && (r = a.createElement(t), a.head.insertBefore(r, a.querySelector("head > title"))), rp(r, t, n), r[St] = e, It(r), t = r;
												break e;
											case "link":
												if (o = Gm("link", "href", a).get(t + (n.href || ""))) {
													for (s = 0; s < o.length; s++) if (r = o[s], r.getAttribute("href") === (n.href == null || n.href === "" ? null : n.href) && r.getAttribute("rel") === (n.rel == null ? null : n.rel) && r.getAttribute("title") === (n.title == null ? null : n.title) && r.getAttribute("crossorigin") === (n.crossOrigin == null ? null : n.crossOrigin)) {
														o.splice(s, 1);
														break t;
													}
												}
												r = a.createElement(t), rp(r, t, n), a.head.appendChild(r);
												break;
											case "meta":
												if (o = Gm("meta", "content", a).get(t + (n.content || ""))) {
													for (s = 0; s < o.length; s++) if (r = o[s], r.getAttribute("content") === (n.content == null ? null : "" + n.content) && r.getAttribute("name") === (n.name == null ? null : n.name) && r.getAttribute("property") === (n.property == null ? null : n.property) && r.getAttribute("http-equiv") === (n.httpEquiv == null ? null : n.httpEquiv) && r.getAttribute("charset") === (n.charSet == null ? null : n.charSet)) {
														o.splice(s, 1);
														break t;
													}
												}
												r = a.createElement(t), rp(r, t, n), a.head.appendChild(r);
												break;
											default: throw Error(i(468, t));
										}
										r[St] = e, It(r), t = r;
									}
									e.stateNode = t;
								}
							} else tu || Km(o, e.type, e.stateNode);
						} else e.stateNode = $(o, n, e.memoizedProps);
					} else a === n ? n === null && e.stateNode !== null && jl(e, e.memoizedProps, r.memoizedProps) : (a === null ? (t = r.stateNode, t === null || nu || t.parentNode.removeChild(t)) : a.count--, n === null ? tu || Km(o, e.type, e.stateNode) : $(o, n, e.memoizedProps));
				}
				break;
			case 27:
				Tu(t, e, n), Ou(e), a & 512 && (nu || r === null || wl(r, r.return)), r !== null && a & 4 && jl(e, e.memoizedProps, r.memoizedProps);
				break;
			case 5:
				if (o = ru, ru = !1, Tu(t, e, n), ru = o, Ou(e), a & 512 && (nu || r === null || wl(r, r.return)), e.flags & 32) {
					t = e.stateNode;
					try {
						un(t, ""), z = !0;
					} catch (t) {
						pf(e, e.return, t);
					}
				}
				a & 4 && e.stateNode != null && (t = e.memoizedProps, jl(e, t, r === null ? t : r.memoizedProps)), a & 1024 && (iu = !0);
				break;
			case 6:
				if (Tu(t, e, n), Ou(e), a & 4) {
					if (e.stateNode === null) throw Error(i(162));
					t = e.memoizedProps, n = e.stateNode;
					try {
						n.nodeValue = t, z = !0;
					} catch (t) {
						pf(e, e.return, t);
					}
				}
				break;
			case 3:
				if (z = !1, Wm = null, o = Eu, Eu = xm(t.containerInfo), Tu(t, e, n), Eu = o, Ou(e), a & 4 && r !== null && r.memoizedState.isDehydrated) try {
					Hh(t.containerInfo);
				} catch (t) {
					pf(e, e.return, t);
				}
				iu && (iu = !1, ku(e)), z = !1;
				break;
			case 4:
				a = ru, ru = tu, r = Kt(), o = Eu, Eu = xm(e.stateNode.containerInfo), Tu(t, e, n), Ou(e), Eu = o, z && cu && (lu = !0), z = r, ru = a;
				break;
			case 12:
				Tu(t, e, n), Ou(e);
				break;
			case 31:
				Tu(t, e, n), Ou(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, J(e, t)));
				break;
			case 13:
				Tu(t, e, n), Ou(e), e.child.flags & 8192 && e.memoizedState !== null != (r !== null && r.memoizedState !== null) && (pd = Ve()), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, J(e, t)));
				break;
			case 22:
				o = e.memoizedState !== null, s = r !== null && r.memoizedState !== null;
				var c = tu, l = nu, u = ru;
				tu = c || o, ru = u || o, nu = l || s, Tu(t, e, n), nu = l, ru = u, tu = c, Ou(e), a & 8192 && (t = e.stateNode, t._visibility = o ? t._visibility & -2 : t._visibility | 1, !o || r === null || s || tu || nu || (t = s || nu, n = tu, r = nu, tu = o || tu, nu = t, Nu(e, 2), tu = n, nu = r), !o && ru || mu(e, o)), a & 4 && (t = e.updateQueue, t !== null && (n = t.retryQueue, n !== null && (t.retryQueue = null, J(e, n))));
				break;
			case 19:
				Tu(t, e, n), Ou(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, J(e, t)));
				break;
			case 30:
				a & 512 && (nu || r === null || wl(r, r.return)), a = Kt(), o = cu, s = (n & 335544064) === n, c = e.memoizedProps, cu = s && yi(c.default, c.update) !== "none", Tu(t, e, n), Ou(e), s && r !== null && z && (e.flags |= 4), cu = o, z = a;
				break;
			case 21: break;
			case 7: a & 512 && (nu || r === null || wl(r, r.return)), r && r.stateNode !== null && (r.stateNode._fragmentFiber = e);
			default: Tu(t, e, n), Ou(e);
		}
	}
	function Ou(e) {
		var t = e.flags;
		if (t & 2) {
			try {
				for (var n, r = e.return; r !== null;) {
					if (Ml(r)) {
						n = r;
						break;
					}
					r = r.return;
				}
				r = null;
				for (var a = e.return; a !== null;) {
					if (kl(a)) {
						var o = a.stateNode;
						r === null ? r = [o] : r.push(o);
					}
					if (Ol(a)) break;
					a = a.return;
				}
				var s = r;
				if (n == null) throw Error(i(160));
				switch (n.tag) {
					case 27:
						var c = n.stateNode;
						Fl(e, Nl(e), c, s);
						break;
					case 5:
						var l = n.stateNode;
						n.flags & 32 && (un(l, ""), n.flags &= -33), Fl(e, Nl(e), l, s);
						break;
					case 3:
					case 4:
						var u = n.stateNode.containerInfo;
						Pl(e, Nl(e), u, s);
						break;
					default: throw Error(i(161));
				}
			} catch (t) {
				pf(e, e.return, t);
			}
			e.flags &= -3;
		}
		t & 4096 && (e.flags &= -4097);
	}
	function ku(e) {
		if (e.subtreeFlags & 1024) for (e = e.child; e !== null;) {
			var t = e;
			ku(t), t.tag === 5 && t.flags & 1024 && (t = t.stateNode, gh = !0, t.reset(), gh = !1), e = e.sibling;
		}
	}
	function Au(e, t) {
		if (t.subtreeFlags & 9270) for (t = t.child; t !== null;) ju(t, e), t = t.sibling;
		else eu(t, !1);
	}
	function ju(e, t) {
		var n = e.alternate;
		if (n === null) Kl(e, !1);
		else switch (e.tag) {
			case 3:
				if (uu = su = !1, Bl(), Au(t, e), !su && !lu) {
					if (e = zl, e !== null) for (var r = 0; r < e.length; r += 3) {
						n = e[r];
						var i = e[r + 1];
						Dp(n, e[r + 2]), n = n.ownerDocument.documentElement, n !== null && n.animate({
							opacity: [0, 0],
							pointerEvents: ["none", "none"]
						}, {
							duration: 0,
							fill: "forwards",
							pseudoElement: "::view-transition-group(" + i + ")"
						});
					}
					e = t.containerInfo, e = e.nodeType === 9 ? e.documentElement : e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "" && (e.style.viewTransitionName = "none", e.animate({
						opacity: [0, 0],
						pointerEvents: ["none", "none"]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition-group(root)"
					}), e.animate({
						width: [0, 0],
						height: [0, 0]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition"
					})), uu = !0;
				}
				zl = null;
				break;
			case 5:
				Au(t, e);
				break;
			case 4:
				r = su, su = !1, Au(t, e), su && (lu = !0), su = r;
				break;
			case 22:
				e.memoizedState === null && (n.memoizedState === null ? Au(t, e) : Kl(e, !1));
				break;
			case 30:
				r = su, i = Bl(), su = !1, Au(t, e), su && (e.flags |= 4);
				var a = e.memoizedProps, o = e.stateNode;
				t = _i(a, o), o = _i(n.memoizedProps, o);
				var s = yi(a.default, a.update);
				s === "none" ? t = !1 : (a = n.memoizedState, n.memoizedState = null, n = e.child, Vl = 0, t = $l(e, n, t, o, s, a, !0), Vl !== (a === null ? 0 : a.length) && (e.flags |= 32)), e.flags & 4 && t ? (Md(e, e.memoizedProps.onUpdate), zl = i) : i !== null && (i.push.apply(i, zl), zl = i), su = e.flags & 32 ? !0 : r;
				break;
			default: Au(t, e);
		}
	}
	function Mu(e, t) {
		if (t.subtreeFlags & 8772) for (t = t.child; t !== null;) pu(e, t.alternate, t), t = t.sibling;
	}
	function Nu(e, t) {
		for (e = e.child; e !== null;) {
			var n = e, r = t;
			switch (n.tag) {
				case 0:
				case 11:
				case 14:
				case 15:
					bl(4, n, n.return), Nu(n, r);
					break;
				case 1:
					wl(n, n.return);
					var i = n.stateNode;
					typeof i.componentWillUnmount == "function" && Sl(n, n.return, i), Nu(n, r);
					break;
				case 27: r & 2 && _m(n.stateNode, n.type, n.memoizedProps);
				case 5:
					wl(n, n.return), n.tag !== 5 && n.tag !== 27 || Dl(n), Nu(n, r);
					break;
				case 6:
					Dl(n);
					break;
				case 26:
					wl(n, n.return), i = n.stateNode, n.memoizedState !== null || i === null || nu || i.parentNode.removeChild(i), Nu(n, r);
					break;
				case 22:
					n.memoizedState === null && Nu(n, r);
					break;
				case 30:
					wl(n, n.return), Nu(n, r);
					break;
				case 7: wl(n, n.return);
				default: Nu(n, r);
			}
			e = e.sibling;
		}
	}
	function Pu(e, t, n) {
		for (n = t.subtreeFlags & 8772 ? n : n & -2, t = t.child; t !== null;) {
			var r = t.alternate, i = e, a = t, o = a.flags, s = !!(n & 1);
			switch (a.tag) {
				case 0:
				case 11:
				case 15:
					Pu(i, a, n), yl(4, a);
					break;
				case 1:
					if (Pu(i, a, n), r = a, i = r.stateNode, typeof i.componentDidMount == "function") try {
						i.componentDidMount();
					} catch (e) {
						pf(r, r.return, e);
					}
					if (r = a, i = r.updateQueue, i !== null) {
						var c = r.stateNode;
						try {
							var l = i.shared.hiddenCallbacks;
							if (l !== null) for (i.shared.hiddenCallbacks = null, i = 0; i < l.length; i++) xo(l[i], c);
						} catch (e) {
							pf(r, r.return, e);
						}
					}
					s && o & 64 && xl(a), Cl(a, a.return);
					break;
				case 27: n & 2 && Il(a);
				case 5:
					a.tag !== 5 && a.tag !== 27 || El(a), Pu(i, a, n), s && r === null && o & 4 && Al(a), Cl(a, a.return);
					break;
				case 6:
					El(a);
					break;
				case 26:
					c = a.stateNode, a.memoizedState !== null || c === null || tu || Km(xm(c.ownerDocument), a.type, c), Pu(i, a, n), s && r === null && o & 4 && Al(a), Cl(a, a.return);
					break;
				case 12:
					Pu(i, a, n);
					break;
				case 31:
					Pu(i, a, n), s && o & 4 && Su(i, a);
					break;
				case 13:
					Pu(i, a, n), s && o & 4 && Cu(i, a);
					break;
				case 22:
					a.memoizedState === null && Pu(i, a, n), Cl(a, a.return);
					break;
				case 30:
					Pu(i, a, n), Cl(a, a.return);
					break;
				case 7: Cl(a, a.return);
				default: Pu(i, a, n);
			}
			t = t.sibling;
		}
	}
	function Fu(e, t) {
		var n = null;
		e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), e = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (e = t.memoizedState.cachePool.pool), e !== n && (e != null && e.refCount++, n != null && Aa(n));
	}
	function Iu(e, t) {
		e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== e && (t.refCount++, e != null && Aa(e));
	}
	function Lu(e, t, n, r) {
		var i = (n & 335544064) === n;
		if (t.subtreeFlags & (i ? 10262 : 10256)) for (t = t.child; t !== null;) Ru(e, t, n, r), t = t.sibling;
		else i && Ql(t);
	}
	function Ru(e, t, n, r) {
		var i = (n & 335544064) === n;
		i && t.alternate === null && t.return !== null && t.return.alternate !== null && Zl(t);
		var a = t.flags;
		switch (t.tag) {
			case 0:
			case 11:
			case 15:
				Lu(e, t, n, r), a & 2048 && yl(9, t);
				break;
			case 1:
				Lu(e, t, n, r);
				break;
			case 3:
				Lu(e, t, n, r), i && uu && (e = e.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, e.style.viewTransitionName === "root" && (e.style.viewTransitionName = ""), e = e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "none" && (e.style.viewTransitionName = "")), a & 2048 && (a = null, t.alternate !== null && (a = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== a && (t.refCount++, a != null && Aa(a)));
				break;
			case 12:
				if (a & 2048) {
					Lu(e, t, n, r), a = t.stateNode;
					try {
						var o = t.memoizedProps, s = o.id, c = o.onPostCommit;
						typeof c == "function" && c(s, t.alternate === null ? "mount" : "update", a.passiveEffectDuration, -0);
					} catch (e) {
						pf(t, t.return, e);
					}
				} else Lu(e, t, n, r);
				break;
			case 31:
			case 13:
				Lu(e, t, n, r);
				break;
			case 23: break;
			case 22:
				o = t.stateNode, s = t.alternate, t.memoizedState === null ? (i && s !== null && s.memoizedState !== null && Zl(t), o._visibility & 2 ? Lu(e, t, n, r) : (o._visibility |= 2, zu(e, t, n, r, !!(t.subtreeFlags & 10256) || !1))) : (i && s !== null && s.memoizedState === null && Zl(s), o._visibility & 2 ? Lu(e, t, n, r) : Bu(e, t)), a & 2048 && Fu(s, t);
				break;
			case 24:
				Lu(e, t, n, r), a & 2048 && Iu(t.alternate, t);
				break;
			case 30:
				i && (a = t.alternate, a !== null && (Wl(a.child, !0), Wl(t.child, !0))), Lu(e, t, n, r);
				break;
			default: Lu(e, t, n, r);
		}
	}
	function zu(e, t, n, r, i) {
		for (i &&= !!(t.subtreeFlags & 10256) || !1, t = t.child; t !== null;) {
			var a = e, o = t, s = n, c = r, l = o.flags;
			switch (o.tag) {
				case 0:
				case 11:
				case 15:
					zu(a, o, s, c, i), yl(8, o);
					break;
				case 23: break;
				case 22:
					var u = o.stateNode;
					o.memoizedState === null ? (u._visibility |= 2, zu(a, o, s, c, i)) : u._visibility & 2 ? zu(a, o, s, c, i) : Bu(a, o), i && l & 2048 && Fu(o.alternate, o);
					break;
				case 24:
					zu(a, o, s, c, i), i && l & 2048 && Iu(o.alternate, o);
					break;
				default: zu(a, o, s, c, i);
			}
			t = t.sibling;
		}
	}
	function Bu(e, t) {
		if (t.subtreeFlags & 10256) for (t = t.child; t !== null;) {
			var n = e, r = t, i = r.flags;
			switch (r.tag) {
				case 22:
					Bu(n, r), i & 2048 && Fu(r.alternate, r);
					break;
				case 24:
					Bu(n, r), i & 2048 && Iu(r.alternate, r);
					break;
				default: Bu(n, r);
			}
			t = t.sibling;
		}
	}
	var Vu = 8192;
	function Hu(e, t, n) {
		if (e.subtreeFlags & Vu) for (e = e.child; e !== null;) Uu(e, t, n), e = e.sibling;
	}
	function Uu(e, t, n) {
		switch (e.tag) {
			case 26:
				Hu(e, t, n), e.flags & Vu && (e.memoizedState === null ? (e = e.stateNode, (t & 335544128) === t && Zm(n, e)) : Qm(n, Eu, e.memoizedState, e.memoizedProps));
				break;
			case 5:
				Hu(e, t, n), e.flags & Vu && (e = e.stateNode, (t & 335544128) === t && Zm(n, e));
				break;
			case 3:
			case 4:
				var r = Eu;
				Eu = xm(e.stateNode.containerInfo), Hu(e, t, n), Eu = r;
				break;
			case 22:
				e.memoizedState === null && (r = e.alternate, r !== null && r.memoizedState !== null ? (r = Vu, Vu = 16777216, Hu(e, t, n), Vu = r) : Hu(e, t, n));
				break;
			case 30:
				if ((e.flags & Vu) !== 0 && (r = e.memoizedProps.name, r != null && r !== "auto")) {
					var i = e.stateNode;
					i.paired = null, q === null && (q = /* @__PURE__ */ new Map()), q.set(r, i);
				}
				Hu(e, t, n);
				break;
			default: Hu(e, t, n);
		}
	}
	function Wu(e) {
		var t = e.alternate;
		if (t !== null && (e = t.child, e !== null)) {
			t.child = null;
			do
				t = e.sibling, e.sibling = null, e = t;
			while (e !== null);
		}
	}
	function Gu(e) {
		var t = e.deletions;
		if (e.flags & 16) {
			if (t !== null) for (var n = 0; n < t.length; n++) {
				var r = t[n];
				ou = r, Ju(r, e);
			}
			Wu(e);
		}
		if (e.subtreeFlags & 10256) for (e = e.child; e !== null;) Ku(e), e = e.sibling;
	}
	function Ku(e) {
		switch (e.tag) {
			case 0:
			case 11:
			case 15:
				Gu(e), e.flags & 2048 && bl(9, e, e.return);
				break;
			case 3:
			case 12:
				Gu(e);
				break;
			case 22:
				var t = e.stateNode;
				e.memoizedState !== null && t._visibility & 2 && (e.return === null || e.return.tag !== 13) ? (t._visibility &= -3, qu(e)) : Gu(e);
				break;
			default: Gu(e);
		}
	}
	function qu(e) {
		var t = e.deletions;
		if (e.flags & 16) {
			if (t !== null) for (var n = 0; n < t.length; n++) {
				var r = t[n];
				ou = r, Ju(r, e);
			}
			Wu(e);
		}
		for (e = e.child; e !== null;) {
			switch (t = e, t.tag) {
				case 0:
				case 11:
				case 15:
					bl(8, t, t.return), qu(t);
					break;
				case 22:
					n = t.stateNode, n._visibility & 2 && (n._visibility &= -3, qu(t));
					break;
				default: qu(t);
			}
			e = e.sibling;
		}
	}
	function Ju(e, t) {
		for (; ou !== null;) {
			var n = ou;
			switch (n.tag) {
				case 0:
				case 11:
				case 15:
					bl(8, n, t);
					break;
				case 23:
				case 22:
					if (n.memoizedState !== null && n.memoizedState.cachePool !== null) {
						var r = n.memoizedState.cachePool.pool;
						r != null && r.refCount++;
					}
					break;
				case 24: Aa(n.memoizedState.cache);
			}
			if (r = n.child, r !== null) r.return = n, ou = r;
			else for (n = e; ou !== null;) {
				r = ou;
				var i = r.sibling, a = r.return;
				if (_u(r), r === n) {
					ou = null;
					break;
				}
				if (i !== null) {
					i.return = a, ou = i;
					break;
				}
				ou = a;
			}
		}
	}
	var Yu = {
		getCacheForType: function(e) {
			var t = Ca(U), n = t.data.get(e);
			return n === void 0 && (n = e(), t.data.set(e, n)), n;
		},
		cacheSignal: function() {
			return Ca(U).controller.signal;
		}
	}, Xu = typeof WeakMap == "function" ? WeakMap : Map, Zu = 0, Qu = null, Y = null, X = 0, Z = 0, $u = null, ed = !1, td = !1, nd = !1, rd = 0, id = 0, ad = 0, od = 0, sd = 0, cd = 0, ld = 0, ud = null, dd = null, fd = !1, pd = 0, md = 0, hd = 1e400, gd = null, _d = null, vd = 0, yd = null, bd = null, xd = 0, Sd = 0, Cd = null, wd = null, Td = null, Ed = null, Dd = null, Od = 0, kd = null;
	function Ad() {
		return Zu & 2 && X !== 0 ? X & -X : F.T === null ? yt() : Pf();
	}
	function jd() {
		if (cd === 0) {
			if (!(X & 536870912) || V) {
				var e = rt;
				rt <<= 1, !(rt & 3932160) && (rt = 262144), cd = e;
			} else cd = 536870912;
		}
		return e = Oo.current, e !== null && (e.flags |= 32), cd;
	}
	function Md(e, t) {
		if (t != null) {
			var n = e.stateNode, r = n.ref;
			r === null && (r = n.ref = Fp(_i(e.memoizedProps, n))), Ed === null && (Ed = []), Ed.push(t.bind(null, r));
		}
	}
	function Nd(e, t, n) {
		(e === Qu && (Z === 2 || Z === 9) || e.cancelPendingCommit !== null) && (Bd(e, 0), Ld(e, X, cd, !1)), ft(e, n), Zu & 2 && e === Qu || (e === Qu && (!(Zu & 2) && (od |= n), id === 4 && Ld(e, X, cd, !1)), Ef(e));
	}
	function Pd(e, t, n) {
		if (Zu & 6) throw Error(i(327));
		var r = !n && !(t & 127) && (t & e.expiredLanes) === 0 || st(e, t), a = r ? Jd(e, t) : Kd(e, t, !0), o = r;
		do {
			if (a === 0) {
				td && !r && Ld(e, t, 0, !1);
				break;
			}
			if (n = e.current.alternate, o && !Id(n)) a = Kd(e, t, !1), o = !1;
			else {
				if (a === 2) {
					if (o = t, e.errorRecoveryDisabledLanes & o) var s = 0;
					else s = e.pendingLanes & -536870913, s = s === 0 ? s & 536870912 ? 536870912 : 0 : s;
					if (s !== 0) {
						t = s;
						e: {
							var c = e;
							a = ud;
							var l = c.current.memoizedState.isDehydrated;
							if (l && (Bd(c, s).flags |= 256), s = Kd(c, s, !1), s !== 2 && s !== 6) {
								if (nd && !l) {
									c.errorRecoveryDisabledLanes |= o, od |= o, a = 4;
									break e;
								}
								o = dd, dd = a, o !== null && (dd === null ? dd = o : dd.push.apply(dd, o));
							}
							a = s;
						}
						if (o = !1, a !== 2) continue;
					}
				}
				if (a === 1) {
					Bd(e, 0), Ld(e, t, 0, !0);
					break;
				}
				e: {
					switch (r = e, o = a, o) {
						case 0:
						case 1: throw Error(i(345));
						case 4: if ((t & 4194048) !== t && (t & 62914560) !== t) break;
						case 6:
							Ld(r, t, cd, !ed);
							break e;
						case 2:
							dd = null;
							break;
						case 3:
						case 5: break;
						default: throw Error(i(329));
					}
					if ((t & 62914560) === t && (a = pd + 300 - Ve(), 10 < a)) {
						if (Ld(r, t, cd, !ed), ot(r, 0, !0) !== 0) break e;
						xd = t, r.timeoutHandle = _p(Fd.bind(null, r, n, dd, gd, fd, t, cd, od, ld, ed, o, "Throttled", -0, 0), a);
						break e;
					}
					Fd(r, n, dd, gd, fd, t, cd, od, ld, ed, o, null, -0, 0);
				}
				break;
			}
		} while (1);
		Ef(e);
	}
	function Fd(e, t, n, r, i, a, o, s, c, l, u, d, f, p) {
		e.timeoutHandle = -1;
		var m = t.subtreeFlags, h = (a & 335544064) === a;
		d = null, (h || m & 8192 || (m & 16785408) == 16785408) && (d = {
			stylesheets: null,
			count: 0,
			imgCount: 0,
			imgBytes: 0,
			suspenseyImages: [],
			waitingForImages: !0,
			waitingForViewTransition: !1,
			unsuspend: vn
		}, q = null, Uu(t, a, d), h && (m = d, h = e.containerInfo, h = (h.nodeType === 9 ? h : h.ownerDocument).__reactViewTransition, h != null && (m.count++, m.waitingForViewTransition = !0, m = nh.bind(m), h.finished.then(m, m))), m = (a & 62914560) === a ? pd - Ve() : (a & 4194048) === a ? md - Ve() : 0, m = eh(d, m), m !== null) ? (xd = a, e.cancelPendingCommit = m(tf.bind(null, e, t, a, n, r, i, o, s, c, l, u, d, null, f, p)), Ld(e, a, o, !l)) : tf(e, t, a, n, r, i, o, s, c, l, u, d);
	}
	function Id(e) {
		for (var t = e;;) {
			var n = t.tag;
			if ((n === 0 || n === 11 || n === 15) && t.flags & 16384 && (n = t.updateQueue, n !== null && (n = n.stores, n !== null))) for (var r = 0; r < n.length; r++) {
				var i = n[r], a = i.getSnapshot;
				i = i.value;
				try {
					if (!Vr(a(), i)) return !1;
				} catch {
					return !1;
				}
			}
			if (n = t.child, t.subtreeFlags & 16384 && n !== null) n.return = t, t = n;
			else {
				if (t === e) break;
				for (; t.sibling === null;) {
					if (t.return === null || t.return === e) return !0;
					t = t.return;
				}
				t.sibling.return = t.return, t = t.sibling;
			}
		}
		return !0;
	}
	function Ld(e, t, n, r) {
		t = ct(e, t), t &= ~sd, t &= ~od, e.suspendedLanes |= t, e.pingedLanes &= ~t, r && (e.warmLanes |= t), r = e.expirationTimes;
		for (var i = t; 0 < i;) {
			var a = 31 - Qe(i), o = 1 << a;
			r[a] = -1, i &= ~o;
		}
		n !== 0 && mt(e, n, t);
	}
	function Rd() {
		return Zu & 6 ? !0 : (Df(0, !1), !1);
	}
	function zd() {
		if (Y !== null) {
			if (Z === 0) var e = Y.return;
			else e = Y, ha = ma = null, rs(e), no = null, ro = 0, e = Y;
			for (; e !== null;) vl(e.alternate, e), e = e.return;
			Y = null;
		}
	}
	function Bd(e, t) {
		var n = e.timeoutHandle;
		return n !== -1 && (e.timeoutHandle = -1, vp(n)), n = e.cancelPendingCommit, n !== null && (e.cancelPendingCommit = null, n()), xd = 0, zd(), Qu = e, Y = n = Pi(e.current, null), X = t, Z = 0, $u = null, ed = !1, td = st(e, t), nd = !1, ld = cd = sd = od = ad = id = 0, dd = ud = null, fd = !1, rd = ct(e, t), wi(), n;
	}
	function Vd(e, t) {
		W = null, F.H = fc, t === Ka || t === Ja ? (t = eo(), Z = 3) : t === qa ? (t = eo(), Z = 4) : Z = t === Ac ? 8 : typeof t == "object" && t && typeof t.then == "function" ? 6 : 1, $u = t, Y === null && (id = 1, wc(e, Hi(t, e.current)));
	}
	function Hd() {
		var e = Oo.current;
		return e === null ? !0 : (X & 4194048) === X ? ko === null : (X & 62914560) === X || X & 536870912 ? e === ko : !1;
	}
	function Ud() {
		var e = F.H;
		return F.H = fc, e === null ? fc : e;
	}
	function Wd() {
		var e = F.A;
		return F.A = Yu, e;
	}
	function Gd() {
		id = 4, ed || (X & 4194048) !== X && Oo.current !== null || (td = !0), !(ad & 0x7ffffff) && !(od & 0x7ffffff) || Qu === null || Ld(Qu, X, cd, !1);
	}
	function Kd(e, t, n) {
		var r = Zu;
		Zu |= 2;
		var i = Ud(), a = Wd();
		(Qu !== e || X !== t) && (gd = null, Bd(e, t)), t = !1;
		var o = id;
		e: do
			try {
				if (Z !== 0 && Y !== null) {
					var s = Y, c = $u;
					switch (Z) {
						case 8:
							zd(), o = 6;
							break e;
						case 3:
						case 2:
						case 9:
						case 6:
							Oo.current === null && (t = !0);
							var l = Z;
							if (Z = 0, $u = null, Qd(e, s, c, l), n && td) {
								o = 0;
								break e;
							}
							break;
						default: l = Z, Z = 0, $u = null, Qd(e, s, c, l);
					}
				}
				qd(), o = id;
				break;
			} catch (t) {
				Vd(e, t);
			}
		while (1);
		return t && e.shellSuspendCounter++, ha = ma = null, Zu = r, F.H = i, F.A = a, Y === null && (Qu = null, X = 0, wi()), o;
	}
	function qd() {
		for (; Y !== null;) Xd(Y);
	}
	function Jd(e, t) {
		var n = Zu;
		Zu |= 2;
		var r = Ud(), a = Wd();
		Qu !== e || X !== t ? (gd = null, hd = Ve() + 500, Bd(e, t)) : td = st(e, t);
		e: do
			try {
				if (Z !== 0 && Y !== null) {
					t = Y;
					var o = $u;
					t: switch (Z) {
						case 1:
							Z = 0, $u = null, Qd(e, t, o, 1);
							break;
						case 2:
						case 9:
							if (Xa(o)) {
								Z = 0, $u = null, Zd(t);
								break;
							}
							t = function() {
								Z !== 2 && Z !== 9 || Qu !== e || (Z = 7), Ef(e);
							}, o.then(t, t);
							break e;
						case 3:
							Z = 7;
							break e;
						case 4:
							Z = 5;
							break e;
						case 7:
							Xa(o) ? (Z = 0, $u = null, Zd(t)) : (Z = 0, $u = null, Qd(e, t, o, 7));
							break;
						case 5:
							var s = null;
							switch (Y.tag) {
								case 26: s = Y.memoizedState;
								case 5:
								case 27:
									var c = Y;
									if (s ? Ym(s) : c.stateNode.complete) {
										Z = 0, $u = null;
										var l = c.sibling;
										if (l !== null) Y = l;
										else {
											var u = c.return;
											u === null ? Y = null : (Y = u, $d(u));
										}
										break t;
									}
							}
							Z = 0, $u = null, Qd(e, t, o, 5);
							break;
						case 6:
							Z = 0, $u = null, Qd(e, t, o, 6);
							break;
						case 8:
							zd(), id = 6;
							break e;
						default: throw Error(i(462));
					}
				}
				Yd();
				break;
			} catch (t) {
				Vd(e, t);
			}
		while (1);
		return ha = ma = null, F.H = r, F.A = a, Zu = n, Y === null ? (Qu = null, X = 0, wi(), id) : 0;
	}
	function Yd() {
		for (; Y !== null && !ze();) Xd(Y);
	}
	function Xd(e) {
		var t = ll(e.alternate, e, rd);
		e.memoizedProps = e.pendingProps, t === null ? $d(e) : Y = t;
	}
	function Zd(e) {
		var t = e, n = t.alternate;
		switch (t.tag) {
			case 15:
			case 0:
				t = Uc(n, t, t.pendingProps, t.type, void 0, X);
				break;
			case 11:
				t = Uc(n, t, t.pendingProps, t.type.render, t.ref, X);
				break;
			case 5:
				rs(t);
				var r = t;
				r === na && (V ? (ca(r), r.tag === 5 && r.stateNode != null && (ra = r.stateNode)) : (ca(r), V = !0));
			default: vl(n, t), t = Y = Fi(t, rd), t = ll(n, t, rd);
		}
		e.memoizedProps = e.pendingProps, t === null ? $d(e) : Y = t;
	}
	function Qd(e, t, n, r) {
		ha = ma = null, rs(t), no = null, ro = 0;
		var i = t.return;
		try {
			if (kc(e, i, t, n, X)) {
				id = 1, wc(e, Hi(n, e.current)), Y = null;
				return;
			}
		} catch (t) {
			if (i !== null) throw Y = i, t;
			id = 1, wc(e, Hi(n, e.current)), Y = null;
			return;
		}
		t.flags & 32768 ? (V || r === 1 ? e = !0 : td || X & 536870912 ? e = !1 : (ed = e = !0, (r === 2 || r === 9 || r === 3 || r === 6) && (r = Oo.current, r !== null && r.tag === 13 && (r.flags |= 16384))), ef(t, e)) : $d(t);
	}
	function $d(e) {
		var t = e;
		do {
			if (t.flags & 32768) {
				ef(t, ed);
				return;
			}
			e = t.return;
			var n = gl(t.alternate, t, rd);
			if (n !== null) {
				Y = n;
				return;
			}
			if (t = t.sibling, t !== null) {
				Y = t;
				return;
			}
			Y = t = e;
		} while (t !== null);
		id === 0 && (id = 5);
	}
	function ef(e, t) {
		do {
			var n = _l(e.alternate, e);
			if (n !== null) {
				n.flags &= 32767, Y = n;
				return;
			}
			if (n = e.return, n !== null && (n.flags |= 32768, n.subtreeFlags = 0, n.deletions = null), !t && (e = e.sibling, e !== null)) {
				Y = e;
				return;
			}
			Y = e = n;
		} while (e !== null);
		id = 6, Y = null;
	}
	function tf(e, t, n, r, a, o, s, c, l, u, d, f) {
		e.cancelPendingCommit = null;
		do
			uf();
		while (vd !== 0);
		if (Zu & 6) throw Error(i(327));
		if (t !== null) {
			if (t === e.current) throw Error(i(177));
			e === Qu && (Y = Qu = null, X = 0), bd = t, yd = e, xd = n, Cd = a, wd = r, nf(e, t, n, s, c, l, f);
		}
	}
	function nf(e, t, n, r, i, a, o) {
		var s = t.lanes | t.childLanes;
		if (Sd = s, s |= Ci, pt(e, n, s, r, i, a), Ed = null, (n & 335544064) === n ? (Dd = Na(e), r = 10262) : (Dd = null, r = 10256), (t.subtreeFlags & r) !== 0 || (t.flags & r) !== 0 ? (e.callbackNode = null, e.callbackPriority = 0, yf(Ge, function() {
			return df(), null;
		})) : (e.callbackNode = null, e.callbackPriority = 0), Ll = !1, r = !!(t.flags & 13878), t.subtreeFlags & 13878 || r) {
			r = F.T, F.T = null, i = I.p, I.p = 2, a = Zu, Zu |= 4;
			try {
				du(e, t, n);
			} finally {
				Zu = a, I.p = i, F.T = r;
			}
		}
		vd = 1, Ll ? Td = Np(o, e.containerInfo, Dd, of, sf, af, cf, df, rf, null, null) : (of(), sf(), cf());
	}
	function rf(e) {
		vd !== 0 && (0, yd.onRecoverableError)(e, { componentStack: null });
	}
	function af() {
		vd === 3 && (vd = 0, ju(bd, yd), vd = 4);
	}
	function of() {
		if (vd === 1) {
			vd = 0;
			var e = yd, t = bd, n = xd, r = !!(t.flags & 13878);
			if (t.subtreeFlags & 13878 || r) {
				r = F.T, F.T = null;
				var i = I.p;
				I.p = 2;
				var a = Zu;
				Zu |= 4;
				try {
					cu = lu = !1, Du(t, e, n), n = lp;
					var o = qr(e.containerInfo), s = n.focusedElem, c = n.selectionRange;
					if (o !== s && s && s.ownerDocument && Kr(s.ownerDocument.documentElement, s)) {
						if (c !== null && Jr(s)) {
							var l = c.start, u = c.end;
							if (u === void 0 && (u = l), "selectionStart" in s) s.selectionStart = l, s.selectionEnd = Math.min(u, s.value.length);
							else {
								var d = s.ownerDocument || document, f = d && d.defaultView || window;
								if (f.getSelection) {
									var p = f.getSelection(), m = s.textContent.length, h = Math.min(c.start, m), g = c.end === void 0 ? h : Math.min(c.end, m);
									!p.extend && h > g && (o = g, g = h, h = o);
									var _ = Gr(s, h), v = Gr(s, g);
									if (_ && v && (p.rangeCount !== 1 || p.anchorNode !== _.node || p.anchorOffset !== _.offset || p.focusNode !== v.node || p.focusOffset !== v.offset)) {
										var y = d.createRange();
										y.setStart(_.node, _.offset), p.removeAllRanges(), h > g ? (p.addRange(y), p.extend(v.node, v.offset)) : (y.setEnd(v.node, v.offset), p.addRange(y));
									}
								}
							}
						}
						for (d = [], p = s; p = p.parentNode;) p.nodeType === 1 && d.push({
							element: p,
							left: p.scrollLeft,
							top: p.scrollTop
						});
						for (typeof s.focus == "function" && s.focus(), s = 0; s < d.length; s++) {
							var b = d[s];
							b.element.scrollLeft = b.left, b.element.scrollTop = b.top;
						}
					}
					gh = !!cp, lp = cp = null;
				} finally {
					Zu = a, I.p = i, F.T = r;
				}
			}
			e.current = t, vd = 2;
		}
	}
	function sf() {
		if (vd === 2) {
			vd = 0;
			var e = yd, t = bd, n = !!(t.flags & 8772);
			if (t.subtreeFlags & 8772 || n) {
				n = F.T, F.T = null;
				var r = I.p;
				I.p = 2;
				var i = Zu;
				Zu |= 4;
				try {
					pu(e, t.alternate, t);
				} finally {
					Zu = i, I.p = r, F.T = n;
				}
			}
			vd = 3;
		}
	}
	function cf() {
		if (vd === 4 || vd === 3) {
			vd = 0;
			var e = Td;
			Td = null, Be();
			var t = yd, n = bd, r = xd, i = wd, a = (r & 335544064) === r ? 10262 : 10256;
			if ((n.subtreeFlags & a) !== 0 || (n.flags & a) !== 0 ? vd = 5 : (vd = 0, bd = yd = null, lf(t, t.pendingLanes)), a = t.pendingLanes, a === 0 && (_d = null), vt(r), n = n.stateNode, R && typeof R.onCommitFiberRoot == "function") try {
				R.onCommitFiberRoot(Xe, n, void 0, (n.current.flags & 128) == 128);
			} catch {}
			if (i !== null) {
				n = F.T, a = I.p, I.p = 2, F.T = null;
				try {
					for (var o = t.onRecoverableError, s = 0; s < i.length; s++) {
						var c = i[s];
						o(c.value, { componentStack: c.stack });
					}
				} finally {
					F.T = n, I.p = a;
				}
			}
			if (i = Ed, o = Dd, Dd = null, i !== null && (Ed = null, o === null && (o = []), e !== null)) for (c = 0; c < i.length; c++) n = (0, i[c])(o), n !== void 0 && e.finished.finally(n);
			xd & 3 && uf(), Ef(t), a = t.pendingLanes, r & 261930 && a & 42 ? t === kd ? Od++ : (Od = 0, kd = t) : (Od = 0, kd = null), Df(0, !1);
		}
	}
	function lf(e, t) {
		(e.pooledCacheLanes &= t) === 0 && (t = e.pooledCache, t != null && (e.pooledCache = null, Aa(t)));
	}
	function uf() {
		return Td !== null && (Td.skipTransition(), Td = null), of(), sf(), cf(), df();
	}
	function df() {
		if (vd !== 5) return !1;
		var e = yd, t = Sd;
		Sd = 0;
		var n = vt(xd), r = F.T, a = I.p;
		try {
			I.p = 32 > n ? 32 : n, F.T = null, n = Cd, Cd = null;
			var o = yd, s = xd;
			if (vd = 0, bd = yd = null, xd = 0, Zu & 6) throw Error(i(331));
			var c = Zu;
			if (Zu |= 4, Ku(o.current), Ru(o, o.current, s, n), Zu = c, Df(0, !1), R && typeof R.onPostCommitFiberRoot == "function") try {
				R.onPostCommitFiberRoot(Xe, o);
			} catch {}
			return !0;
		} finally {
			I.p = a, F.T = r, lf(e, t);
		}
	}
	function ff(e, t, n) {
		t = Hi(n, t), t = Ec(e.stateNode, t, 2), e = ho(e, t, 2), e !== null && (ft(e, 2), Ef(e));
	}
	function pf(e, t, n) {
		if (e.tag === 3) ff(e, e, n);
		else for (; t !== null;) {
			if (t.tag === 3) {
				ff(t, e, n);
				break;
			}
			if (t.tag === 1) {
				var r = t.stateNode;
				if (typeof t.type.getDerivedStateFromError == "function" || typeof r.componentDidCatch == "function" && (_d === null || !_d.has(r))) {
					e = Hi(n, e), n = Dc(2), r = ho(t, n, 2), r !== null && (Oc(n, r, t, e), ft(r, 2), Ef(r));
					break;
				}
			}
			t = t.return;
		}
	}
	function mf(e, t, n) {
		var r = e.pingCache;
		if (r === null) {
			r = e.pingCache = new Xu();
			var i = /* @__PURE__ */ new Set();
			r.set(t, i);
		} else i = r.get(t), i === void 0 && (i = /* @__PURE__ */ new Set(), r.set(t, i));
		i.has(n) || (nd = !0, i.add(n), e = hf.bind(null, e, t, n), t.then(e, e));
	}
	function hf(e, t, n) {
		var r = e.pingCache;
		r !== null && r.delete(t), e.pingedLanes |= e.suspendedLanes & n, e.warmLanes &= ~n, Qu === e && (X & n) === n && (id === 4 || id === 3 && (X & 62914560) === X && 300 > Ve() - pd ? Zu & 2 ? sd |= n : Bd(e, 0) : sd |= n, ld === X && (ld = 0)), Ef(e);
	}
	function gf(e, t) {
		t === 0 && (t = ut()), e = Di(e, t), e !== null && (ft(e, t), Ef(e));
	}
	function _f(e) {
		var t = e.memoizedState, n = 0;
		t !== null && (n = t.retryLane), gf(e, n);
	}
	function vf(e, t) {
		var n = 0;
		switch (e.tag) {
			case 31:
			case 13:
				var r = e.stateNode, a = e.memoizedState;
				a !== null && (n = a.retryLane);
				break;
			case 19:
				r = e.stateNode;
				break;
			case 22:
				r = e.stateNode._retryCache;
				break;
			default: throw Error(i(314));
		}
		r !== null && r.delete(t), gf(e, n);
	}
	function yf(e, t) {
		return Le(e, t);
	}
	var bf = null, xf = null, Sf = !1, Cf = !1, wf = !1, Tf = 0;
	function Ef(e) {
		e !== xf && e.next === null && (xf === null ? bf = xf = e : xf = xf.next = e), Cf = !0, Sf || (Sf = !0, Nf());
	}
	function Df(e, t) {
		if (!wf && Cf) {
			wf = !0;
			do
				for (var n = !1, r = bf; r !== null;) {
					if (!t) {
						if (e !== 0) {
							var i = r.pendingLanes;
							if (i === 0) var a = 0;
							else {
								var o = r.suspendedLanes, s = r.pingedLanes;
								a = (1 << 31 - Qe(42 | e) + 1) - 1, a &= i & ~(o & ~s), a = a & 0xc000095 ? a & 0xc000095 | 1 : a ? a | 2 : 0;
							}
							a !== 0 && (n = !0, Mf(r, a));
						} else a = X, a = ot(r, r === Qu ? a : 0, r.cancelPendingCommit !== null || r.timeoutHandle !== -1), !(a & 3) || st(r, a) || (n = !0, Mf(r, a));
					}
					r = r.next;
				}
			while (n);
			wf = !1;
		}
	}
	function Of() {
		kf();
	}
	function kf() {
		Cf = Sf = !1;
		var e = 0;
		Tf !== 0 && gp() && (e = Tf);
		for (var t = Ve(), n = null, r = bf; r !== null;) {
			var i = r.next, a = Af(r, t);
			a === 0 ? (r.next = null, n === null ? bf = i : n.next = i, i === null && (xf = n)) : (n = r, (e !== 0 || a & 3) && (Cf = !0)), r = i;
		}
		vd !== 0 && vd !== 5 || Df(e, !1), Tf !== 0 && (Tf = 0);
	}
	function Af(e, t) {
		for (var n = e.suspendedLanes, r = e.pingedLanes, i = e.expirationTimes, a = e.pendingLanes & -62914561; 0 < a;) {
			var o = 31 - Qe(a), s = 1 << o, c = i[o];
			c === -1 ? ((s & n) === 0 || (s & r) !== 0) && (i[o] = lt(s, t)) : c <= t && (e.expiredLanes |= s), a &= ~s;
		}
		if (t = Qu, n = X, n = ot(e, e === t ? n : 0, e.cancelPendingCommit !== null || e.timeoutHandle !== -1), r = e.callbackNode, n === 0 || e === t && (Z === 2 || Z === 9) || e.cancelPendingCommit !== null) return r !== null && r !== null && Re(r), e.callbackNode = null, e.callbackPriority = 0;
		if (!(n & 3) || st(e, n)) {
			if (t = n & -n, t === e.callbackPriority) return t;
			switch (r !== null && Re(r), vt(n)) {
				case 2:
				case 8:
					n = We;
					break;
				case 32:
					n = Ge;
					break;
				case 268435456:
					n = qe;
					break;
				default: n = Ge;
			}
			return r = jf.bind(null, e), n = Le(n, r), e.callbackPriority = t, e.callbackNode = n, t;
		}
		return r !== null && r !== null && Re(r), e.callbackPriority = 2, e.callbackNode = null, 2;
	}
	function jf(e, t) {
		if (vd !== 0 && vd !== 5) return e.callbackNode = null, e.callbackPriority = 0, null;
		var n = e.callbackNode;
		if (uf() && e.callbackNode !== n) return null;
		var r = X;
		return r = ot(e, e === Qu ? r : 0, e.cancelPendingCommit !== null || e.timeoutHandle !== -1), r === 0 ? null : (Pd(e, r, t), Af(e, Ve()), e.callbackNode != null && e.callbackNode === n ? jf.bind(null, e) : null);
	}
	function Mf(e, t) {
		if (uf()) return null;
		Pd(e, t, !0);
	}
	function Nf() {
		xp(function() {
			Zu & 6 ? Le(Ue, Of) : kf();
		});
	}
	function Pf() {
		if (Tf === 0) {
			var e = Ia;
			e === 0 && (e = nt, nt <<= 1, !(nt & 261888) && (nt = 256)), Tf = e;
		}
		return Tf;
	}
	function Ff(e) {
		return e == null || typeof e == "symbol" || typeof e == "boolean" ? null : typeof e == "function" ? e : _n(e);
	}
	function If(e, t, n, r, i) {
		if (t === "submit" && n && n.stateNode === i) {
			var a = Ff((i[Ct] || null).action), o = r.submitter;
			o && (t = (t = o[Ct] || null) ? Ff(t.formAction) : o.getAttribute("formAction"), t !== null && (a = t, o = null));
			var s = new zn("action", "action", null, r, i);
			e.push({
				event: s,
				listeners: [{
					instance: null,
					listener: function() {
						if (r.defaultPrevented) {
							if (Tf !== 0) {
								var e = new FormData(i, o);
								Qs(n, {
									pending: !0,
									data: e,
									method: i.method,
									action: a
								}, null, e);
							}
						} else typeof a == "function" && (s.preventDefault(), e = new FormData(i, o), Qs(n, {
							pending: !0,
							data: e,
							method: i.method,
							action: a
						}, a, e));
					},
					currentTarget: i
				}]
			});
		}
	}
	for (var Lf = 0; Lf < mi.length; Lf++) {
		var Rf = mi[Lf];
		hi(Rf.toLowerCase(), "on" + (Rf[0].toUpperCase() + Rf.slice(1)));
	}
	hi(oi, "onAnimationEnd"), hi(si, "onAnimationIteration"), hi(ci, "onAnimationStart"), hi("dblclick", "onDoubleClick"), hi("focusin", "onFocus"), hi("focusout", "onBlur"), hi(li, "onTransitionRun"), hi(ui, "onTransitionStart"), hi(di, "onTransitionCancel"), hi(fi, "onTransitionEnd"), Vt("onMouseEnter", ["mouseout", "mouseover"]), Vt("onMouseLeave", ["mouseout", "mouseover"]), Vt("onPointerEnter", ["pointerout", "pointerover"]), Vt("onPointerLeave", ["pointerout", "pointerover"]), Bt("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" ")), Bt("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" ")), Bt("onBeforeInput", [
		"compositionend",
		"keypress",
		"textInput",
		"paste"
	]), Bt("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" ")), Bt("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" ")), Bt("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
	var zf = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "), Bf = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(zf));
	function Vf(e, t) {
		t = !!(t & 4);
		for (var n = 0; n < e.length; n++) {
			var r = e[n], i = r.event;
			r = r.listeners;
			e: {
				var a = void 0;
				if (t) for (var o = r.length - 1; 0 <= o; o--) {
					var s = r[o], c = s.instance, l = s.currentTarget;
					if (s = s.listener, c !== a && i.isPropagationStopped()) break e;
					a = s, i.currentTarget = l;
					try {
						a(i);
					} catch (e) {
						bi(e);
					}
					i.currentTarget = null, a = c;
				}
				else for (o = 0; o < r.length; o++) {
					if (s = r[o], c = s.instance, l = s.currentTarget, s = s.listener, c !== a && i.isPropagationStopped()) break e;
					a = s, i.currentTarget = l;
					try {
						a(i);
					} catch (e) {
						bi(e);
					}
					i.currentTarget = null, a = c;
				}
			}
		}
	}
	function Q(e, t) {
		var n = t[Tt];
		n === void 0 && (n = t[Tt] = /* @__PURE__ */ new Set());
		var r = e + "__bubble";
		n.has(r) || (Gf(t, e, 2, !1), n.add(r));
	}
	function Hf(e, t, n) {
		var r = 0;
		t && (r |= 4), Gf(n, e, r, t);
	}
	var Uf = "_reactListening" + Math.random().toString(36).slice(2);
	function Wf(e) {
		if (!e[Uf]) {
			e[Uf] = !0, Rt.forEach(function(t) {
				t !== "selectionchange" && (Bf.has(t) || Hf(t, !1, e), Hf(t, !0, e));
			});
			var t = e.nodeType === 9 ? e : e.ownerDocument;
			t === null || t[Uf] || (t[Uf] = !0, Hf("selectionchange", !1, t));
		}
	}
	function Gf(e, t, n, r) {
		switch (Ch(t)) {
			case 2:
				var i = _h;
				break;
			case 8:
				i = vh;
				break;
			default: i = yh;
		}
		n = i.bind(null, t, n, e), i = void 0, !On || t !== "touchstart" && t !== "touchmove" && t !== "wheel" || (i = !0), r ? i === void 0 ? e.addEventListener(t, n, !0) : e.addEventListener(t, n, {
			capture: !0,
			passive: i
		}) : i === void 0 ? e.addEventListener(t, n, !1) : e.addEventListener(t, n, { passive: i });
	}
	function Kf(e, t, n, r, i) {
		var a = r;
		if (!(t & 1) && !(t & 2) && r !== null) e: for (;;) {
			if (r === null) return;
			var s = r.tag;
			if (s === 3 || s === 4) {
				var c = r.stateNode.containerInfo;
				if (c === i) break;
				if (s === 4) for (s = r.return; s !== null;) {
					var l = s.tag;
					if ((l === 3 || l === 4) && s.stateNode.containerInfo === i) return;
					s = s.return;
				}
				for (; c !== null;) {
					if (s = Mt(c), s === null) return;
					if (l = s.tag, l === 5 || l === 6 || l === 26 || l === 27) {
						r = a = s;
						continue e;
					}
					c = c.parentNode;
				}
			}
			r = r.return;
		}
		Tn(function() {
			var r = a, i = bn(n), s = [];
			e: {
				var c = pi.get(e);
				if (c !== void 0) {
					var l = zn, u = e;
					switch (e) {
						case "keypress": if (Pn(n) === 0) break e;
						case "keydown":
						case "keyup":
							l = rr;
							break;
						case "focusin":
							u = "focus", l = Jn;
							break;
						case "focusout":
							u = "blur", l = Jn;
							break;
						case "beforeblur":
						case "afterblur":
							l = Jn;
							break;
						case "click": if (n.button === 2) break e;
						case "auxclick":
						case "dblclick":
						case "mousedown":
						case "mousemove":
						case "mouseup":
						case "mouseout":
						case "mouseover":
						case "contextmenu":
							l = Kn;
							break;
						case "drag":
						case "dragend":
						case "dragenter":
						case "dragexit":
						case "dragleave":
						case "dragover":
						case "dragstart":
						case "drop":
							l = qn;
							break;
						case "touchcancel":
						case "touchend":
						case "touchmove":
						case "touchstart":
							l = or;
							break;
						case oi:
						case si:
						case ci:
							l = Yn;
							break;
						case fi:
							l = sr;
							break;
						case "scroll":
						case "scrollend":
							l = Vn;
							break;
						case "wheel":
							l = cr;
							break;
						case "copy":
						case "cut":
						case "paste":
							l = Xn;
							break;
						case "gotpointercapture":
						case "lostpointercapture":
						case "pointercancel":
						case "pointerdown":
						case "pointermove":
						case "pointerout":
						case "pointerover":
						case "pointerup":
							l = ir;
							break;
						case "submit":
							l = ar;
							break;
						case "toggle":
						case "beforetoggle": l = lr;
					}
					var d = !!(t & 4), f = !d && (e === "scroll" || e === "scrollend"), p = d ? c === null ? null : c + "Capture" : c;
					d = [];
					for (var m = r, h; m !== null;) {
						var g = m;
						if (h = g.stateNode, g = g.tag, g !== 5 && g !== 26 && g !== 27 || h === null || p === null || (g = En(m, p), g != null && d.push(qf(m, g, h))), f) break;
						m = m.return;
					}
					0 < d.length && (c = new l(c, u, null, n, i), s.push({
						event: c,
						listeners: d
					}));
				}
			}
			if (!(t & 7)) {
				e: {
					if (l = e === "mouseover" || e === "pointerover", c = e === "mouseout" || e === "pointerout", l && n !== yn && (u = n.relatedTarget || n.fromElement) && (Mt(u) || u[wt])) break e;
					(c || l) && (u = i.window === i ? i : (l = i.ownerDocument) ? l.defaultView || l.parentWindow : window, c ? (l = n.relatedTarget || n.toElement, c = r, l = l ? Mt(l) : null, l !== null && (f = o(l), d = l.tag, l !== f || d !== 5 && d !== 27 && d !== 6) && (l = null)) : (c = null, l = r), c !== l && (d = Kn, g = "onMouseLeave", p = "onMouseEnter", m = "mouse", (e === "pointerout" || e === "pointerover") && (d = ir, g = "onPointerLeave", p = "onPointerEnter", m = "pointer"), f = c == null ? u : Pt(c), h = l == null ? u : Pt(l), u = new d(g, m + "leave", c, n, i), u.target = f, u.relatedTarget = h, g = null, Mt(i) === r && (d = new d(p, m + "enter", l, n, i), d.target = h, d.relatedTarget = f, g = d), f = g, d = c && l ? E(c, l, Yf) : null, c !== null && Xf(s, u, c, d, !1), l !== null && f !== null && Xf(s, f, l, d, !0)));
				}
				e: {
					if (c = r ? Pt(r) : window, l = c.nodeName && c.nodeName.toLowerCase(), l === "select" || l === "input" && c.type === "file") var _ = kr;
					else if (Cr(c)) {
						if (Ar) _ = zr;
						else {
							_ = Lr;
							var v = Ir;
						}
					} else l = c.nodeName, !l || l.toLowerCase() !== "input" || c.type !== "checkbox" && c.type !== "radio" ? r && mn(r.elementType) && (_ = kr) : _ = Rr;
					if (_ &&= _(e, r)) {
						wr(s, _, n, i);
						break e;
					}
					v && v(e, c, r);
				}
				switch (v = r ? Pt(r) : window, e) {
					case "focusin":
						(Cr(v) || v.contentEditable === "true") && (Xr = v, Zr = r, Qr = null);
						break;
					case "focusout":
						Qr = Zr = Xr = null;
						break;
					case "mousedown":
						$r = !0;
						break;
					case "contextmenu":
					case "mouseup":
					case "dragend":
						$r = !1, ei(s, n, i);
						break;
					case "selectionchange": if (Yr) break;
					case "keydown":
					case "keyup": ei(s, n, i);
				}
				var y;
				if (dr) e: {
					switch (e) {
						case "compositionstart":
							var b = "onCompositionStart";
							break e;
						case "compositionend":
							b = "onCompositionEnd";
							break e;
						case "compositionupdate":
							b = "onCompositionUpdate";
							break e;
					}
					b = void 0;
				}
				else yr ? _r(e, n) && (b = "onCompositionEnd") : e === "keydown" && n.keyCode === 229 && (b = "onCompositionStart");
				b && (mr && n.locale !== "ko" && (yr || b !== "onCompositionStart" ? b === "onCompositionEnd" && yr && (y = Nn()) : (An = i, jn = "value" in An ? An.value : An.textContent, yr = !0)), v = Jf(r, b), 0 < v.length && (b = new Zn(b, e, null, n, i), s.push({
					event: b,
					listeners: v
				}), y ? b.data = y : (y = vr(n), y !== null && (b.data = y)))), (y = pr ? br(e, n) : xr(e, n)) && (b = Jf(r, "onBeforeInput"), 0 < b.length && (v = new Zn("onBeforeInput", "beforeinput", null, n, i), s.push({
					event: v,
					listeners: b
				}), v.data = y)), If(s, e, r, n, i);
			}
			Vf(s, t);
		});
	}
	function qf(e, t, n) {
		return {
			instance: e,
			listener: t,
			currentTarget: n
		};
	}
	function Jf(e, t) {
		for (var n = t + "Capture", r = []; e !== null;) {
			var i = e, a = i.stateNode;
			if (i = i.tag, i !== 5 && i !== 26 && i !== 27 || a === null || (i = En(e, n), i != null && r.unshift(qf(e, i, a)), i = En(e, t), i != null && r.push(qf(e, i, a))), e.tag === 3) return r;
			e = e.return;
		}
		return [];
	}
	function Yf(e) {
		if (e === null) return null;
		do
			e = e.return;
		while (e && e.tag !== 5 && e.tag !== 27);
		return e || null;
	}
	function Xf(e, t, n, r, i) {
		for (var a = t._reactName, o = []; n !== null && n !== r;) {
			var s = n, c = s.alternate, l = s.stateNode;
			if (s = s.tag, c !== null && c === r) break;
			s !== 5 && s !== 26 && s !== 27 || l === null || (c = l, i ? (l = En(n, a), l != null && o.unshift(qf(n, l, c))) : i || (l = En(n, a), l != null && o.push(qf(n, l, c)))), n = n.return;
		}
		o.length !== 0 && e.push({
			event: t,
			listeners: o
		});
	}
	var Zf = /\r\n?/g, Qf = /\u0000|\uFFFD/g;
	function $f(e) {
		return (typeof e == "string" ? e : "" + e).replace(Zf, "\n").replace(Qf, "");
	}
	function ep(e, t) {
		return t = $f(t), $f(e) === t;
	}
	function tp(e, t, n, r, a, o) {
		switch (n) {
			case "children":
				if (typeof r == "string") t === "body" || t === "textarea" && r === "" || un(e, r);
				else if (typeof r == "number" || typeof r == "bigint") t !== "body" && un(e, "" + r);
				else return;
				break;
			case "className":
				Jt(e, "class", r);
				break;
			case "tabIndex":
				Jt(e, "tabindex", r);
				break;
			case "dir":
			case "role":
			case "viewBox":
			case "width":
			case "height":
				Jt(e, n, r);
				break;
			case "style":
				pn(e, r, o);
				return;
			case "data": if (t !== "object") {
				Jt(e, "data", r);
				break;
			}
			case "src":
			case "href":
				if (r === "" && (t !== "a" || n !== "href") || r == null || typeof r == "function" || typeof r == "symbol" || typeof r == "boolean") {
					e.removeAttribute(n);
					break;
				}
				r = _n(r), e.setAttribute(n, r);
				break;
			case "action":
			case "formAction":
				if (typeof r == "function") {
					e.setAttribute(n, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
					break;
				}
				if (typeof o == "function" && (n === "formAction" ? (t !== "input" && tp(e, t, "name", a.name, a, null), tp(e, t, "formEncType", a.formEncType, a, null), tp(e, t, "formMethod", a.formMethod, a, null), tp(e, t, "formTarget", a.formTarget, a, null)) : (tp(e, t, "encType", a.encType, a, null), tp(e, t, "method", a.method, a, null), tp(e, t, "target", a.target, a, null))), r == null || typeof r == "symbol" || typeof r == "boolean") {
					e.removeAttribute(n);
					break;
				}
				r = _n(r), e.setAttribute(n, r);
				break;
			case "onClick":
				r != null && (e.onclick = vn);
				return;
			case "onScroll":
				r != null && Q("scroll", e);
				return;
			case "onScrollEnd":
				r != null && Q("scrollend", e);
				return;
			case "dangerouslySetInnerHTML":
				if (r != null) {
					if (typeof r != "object" || !("__html" in r)) throw Error(i(61));
					if (n = r.__html, n != null) {
						if (a.children != null) throw Error(i(60));
						o?.__html !== n && (e.innerHTML = n);
					}
				}
				break;
			case "multiple":
				e.multiple = r && typeof r != "function" && typeof r != "symbol";
				break;
			case "muted":
				e.muted = r && typeof r != "function" && typeof r != "symbol";
				break;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "defaultValue":
			case "defaultChecked":
			case "innerHTML":
			case "ref":
			case "autoFocus": break;
			case "xlinkHref":
				if (r == null || typeof r == "function" || typeof r == "boolean" || typeof r == "symbol") {
					e.removeAttribute("xlink:href");
					break;
				}
				n = _n(r), e.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", n);
				break;
			case "contentEditable":
			case "spellCheck":
			case "draggable":
			case "value":
			case "autoReverse":
			case "externalResourcesRequired":
			case "focusable":
			case "preserveAlpha":
				r != null && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "inert":
			case "allowFullScreen":
			case "async":
			case "autoPlay":
			case "controls":
			case "credentialless":
			case "default":
			case "defer":
			case "disabled":
			case "disablePictureInPicture":
			case "disableRemotePlayback":
			case "formNoValidate":
			case "hidden":
			case "loop":
			case "noModule":
			case "noValidate":
			case "open":
			case "playsInline":
			case "readOnly":
			case "required":
			case "reversed":
			case "scoped":
			case "seamless":
			case "itemScope":
				r && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, "") : e.removeAttribute(n);
				break;
			case "capture":
			case "download":
				!0 === r ? e.setAttribute(n, "") : !1 !== r && r != null && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "cols":
			case "rows":
			case "size":
			case "span":
				r != null && typeof r != "function" && typeof r != "symbol" && !isNaN(r) && 1 <= r ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "rowSpan":
			case "start":
				r == null || typeof r == "function" || typeof r == "symbol" || isNaN(r) ? e.removeAttribute(n) : e.setAttribute(n, r);
				break;
			case "popover":
				Q("beforetoggle", e), Q("toggle", e), qt(e, "popover", r);
				break;
			case "xlinkActuate":
				Yt(e, "http://www.w3.org/1999/xlink", "xlink:actuate", r);
				break;
			case "xlinkArcrole":
				Yt(e, "http://www.w3.org/1999/xlink", "xlink:arcrole", r);
				break;
			case "xlinkRole":
				Yt(e, "http://www.w3.org/1999/xlink", "xlink:role", r);
				break;
			case "xlinkShow":
				Yt(e, "http://www.w3.org/1999/xlink", "xlink:show", r);
				break;
			case "xlinkTitle":
				Yt(e, "http://www.w3.org/1999/xlink", "xlink:title", r);
				break;
			case "xlinkType":
				Yt(e, "http://www.w3.org/1999/xlink", "xlink:type", r);
				break;
			case "xmlBase":
				Yt(e, "http://www.w3.org/XML/1998/namespace", "xml:base", r);
				break;
			case "xmlLang":
				Yt(e, "http://www.w3.org/XML/1998/namespace", "xml:lang", r);
				break;
			case "xmlSpace":
				Yt(e, "http://www.w3.org/XML/1998/namespace", "xml:space", r);
				break;
			case "is":
				qt(e, "is", r);
				break;
			case "innerText":
			case "textContent": return;
			default: if (!(2 < n.length) || n[0] !== "o" && n[0] !== "O" || n[1] !== "n" && n[1] !== "N") n = hn.get(n) || n, qt(e, n, r);
			else return;
		}
		z = !0;
	}
	function np(e, t, n, r, a, o) {
		switch (n) {
			case "style":
				pn(e, r, o);
				return;
			case "dangerouslySetInnerHTML":
				if (r != null) {
					if (typeof r != "object" || !("__html" in r)) throw Error(i(61));
					if (n = r.__html, n != null) {
						if (a.children != null) throw Error(i(60));
						o?.__html !== n && (e.innerHTML = n);
					}
				}
				break;
			case "children":
				if (typeof r == "string") un(e, r);
				else if (typeof r == "number" || typeof r == "bigint") un(e, "" + r);
				else return;
				break;
			case "onScroll":
				r != null && Q("scroll", e);
				return;
			case "onScrollEnd":
				r != null && Q("scrollend", e);
				return;
			case "onClick":
				r != null && (e.onclick = vn);
				return;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "innerHTML":
			case "ref":
			case "innerText":
			case "textContent": return;
			default:
				if (!zt.hasOwnProperty(n)) e: {
					if (n[0] === "o" && n[1] === "n" && (a = n.endsWith("Capture"), o = n.slice(2, a ? n.length - 7 : void 0), t = e[Ct] || null, t = t == null ? null : t[n], typeof t == "function" && e.removeEventListener(o, t, a), typeof r == "function")) {
						typeof t != "function" && t !== null && (n in e ? e[n] = null : e.hasAttribute(n) && e.removeAttribute(n)), e.addEventListener(o, r, a);
						break e;
					}
					z = !0, n in e ? e[n] = r : !0 === r ? e.setAttribute(n, "") : qt(e, n, r);
				}
				return;
		}
		z = !0;
	}
	function rp(e, t, n) {
		switch (t) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "img":
				Q("error", e), Q("load", e);
				var r = !1, a = !1, o;
				for (o in n) if (n.hasOwnProperty(o)) {
					var s = n[o];
					if (s != null) switch (o) {
						case "src":
							r = !0;
							break;
						case "srcSet":
							a = !0;
							break;
						case "children":
						case "dangerouslySetInnerHTML": throw Error(i(137, t));
						default: tp(e, t, o, s, n, null);
					}
				}
				a && tp(e, t, "srcSet", n.srcSet, n, null), r && tp(e, t, "src", n.src, n, null);
				return;
			case "input":
				Q("invalid", e);
				var c = o = s = a = null, l = null, u = null;
				for (r in n) if (n.hasOwnProperty(r)) {
					var d = n[r];
					if (d != null) switch (r) {
						case "name":
							a = d;
							break;
						case "type":
							s = d;
							break;
						case "checked":
							l = d;
							break;
						case "defaultChecked":
							u = d;
							break;
						case "value":
							o = d;
							break;
						case "defaultValue":
							c = d;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (d != null) throw Error(i(137, t));
							break;
						default: tp(e, t, r, d, n, null);
					}
				}
				an(e, o, c, l, u, s, a, !1);
				return;
			case "select":
				for (a in Q("invalid", e), r = s = o = null, n) if (n.hasOwnProperty(a) && (c = n[a], c != null)) switch (a) {
					case "value":
						o = c;
						break;
					case "defaultValue":
						s = c;
						break;
					case "multiple": r = c;
					default: tp(e, t, a, c, n, null);
				}
				t = o, n = s, e.multiple = !!r, t == null ? n != null && sn(e, !!r, n, !0) : sn(e, !!r, t, !1);
				return;
			case "textarea":
				for (s in Q("invalid", e), o = a = r = null, n) if (n.hasOwnProperty(s) && (c = n[s], c != null)) switch (s) {
					case "value":
						r = c;
						break;
					case "defaultValue":
						a = c;
						break;
					case "children":
						o = c;
						break;
					case "dangerouslySetInnerHTML":
						if (c != null) throw Error(i(91));
						break;
					default: tp(e, t, s, c, n, null);
				}
				ln(e, r, a, o);
				return;
			case "option":
				for (l in n) n.hasOwnProperty(l) && (r = n[l], r != null) && (l === "selected" ? e.selected = r && typeof r != "function" && typeof r != "symbol" : tp(e, t, l, r, n, null));
				return;
			case "dialog":
				Q("beforetoggle", e), Q("toggle", e), Q("cancel", e), Q("close", e);
				break;
			case "iframe":
			case "object":
				Q("load", e);
				break;
			case "video":
			case "audio":
				for (r = 0; r < zf.length; r++) Q(zf[r], e);
				break;
			case "image":
				Q("error", e), Q("load", e);
				break;
			case "details":
				Q("toggle", e);
				break;
			case "embed":
			case "source":
			case "link": Q("error", e), Q("load", e);
			case "area":
			case "base":
			case "br":
			case "col":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "track":
			case "wbr":
			case "menuitem":
				for (u in n) if (n.hasOwnProperty(u) && (r = n[u], r != null)) switch (u) {
					case "children":
					case "dangerouslySetInnerHTML": throw Error(i(137, t));
					default: tp(e, t, u, r, n, null);
				}
				return;
			default: if (mn(t)) {
				for (d in n) n.hasOwnProperty(d) && (r = n[d], r !== void 0 && np(e, t, d, r, n, void 0));
				return;
			}
		}
		for (c in n) n.hasOwnProperty(c) && (r = n[c], r != null && tp(e, t, c, r, n, null));
	}
	var ip = {};
	function ap(e, t, n, r) {
		switch (t) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "input":
				var a = null, o = null, s = null, c = null, l = null, u = null, d = null;
				for (m in n) {
					var f = n[m];
					if (n.hasOwnProperty(m) && f != null) switch (m) {
						case "checked":
						case "value": break;
						case "defaultValue": l = f;
						default: r.hasOwnProperty(m) || tp(e, t, m, null, r, f);
					}
				}
				for (var p in r) {
					var m = r[p];
					if (f = n[p], r.hasOwnProperty(p) && (m != null || f != null)) switch (p) {
						case "type":
							m !== f && (z = !0), o = m;
							break;
						case "name":
							m !== f && (z = !0), a = m;
							break;
						case "checked":
							m !== f && (z = !0), u = m;
							break;
						case "defaultChecked":
							m !== f && (z = !0), d = m;
							break;
						case "value":
							m !== f && (z = !0), s = m;
							break;
						case "defaultValue":
							m !== f && (z = !0), c = m;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (m != null) throw Error(i(137, t));
							break;
						default: m !== f && tp(e, t, p, m, r, f);
					}
				}
				rn(e, s, c, l, u, d, o, a);
				return;
			case "select":
				for (o in m = s = c = p = null, n) if (l = n[o], n.hasOwnProperty(o) && l != null) switch (o) {
					case "value": break;
					case "multiple": m = l;
					default: r.hasOwnProperty(o) || tp(e, t, o, null, r, l);
				}
				for (a in r) if (o = r[a], l = n[a], r.hasOwnProperty(a) && (o != null || l != null)) switch (a) {
					case "value":
						o !== l && (z = !0), p = o;
						break;
					case "defaultValue":
						o !== l && (z = !0), c = o;
						break;
					case "multiple": o !== l && (z = !0), s = o;
					default: o !== l && tp(e, t, a, o, r, l);
				}
				t = c, n = s, r = m, p == null ? !!r != !!n && (t == null ? sn(e, !!n, n ? [] : "", !1) : sn(e, !!n, t, !0)) : sn(e, !!n, p, !1);
				return;
			case "textarea":
				for (c in m = p = null, n) if (a = n[c], n.hasOwnProperty(c) && a != null && !r.hasOwnProperty(c)) switch (c) {
					case "value":
					case "children": break;
					default: tp(e, t, c, null, r, a);
				}
				for (s in r) if (a = r[s], o = n[s], r.hasOwnProperty(s) && (a != null || o != null)) switch (s) {
					case "value":
						a !== o && (z = !0), p = a;
						break;
					case "defaultValue":
						a !== o && (z = !0), m = a;
						break;
					case "children": break;
					case "dangerouslySetInnerHTML":
						if (a != null) throw Error(i(91));
						break;
					default: a !== o && tp(e, t, s, a, r, o);
				}
				cn(e, p, m);
				return;
			case "option":
				for (var h in n) p = n[h], n.hasOwnProperty(h) && p != null && !r.hasOwnProperty(h) && (h === "selected" ? e.selected = !1 : tp(e, t, h, null, r, p));
				for (l in r) p = r[l], m = n[l], r.hasOwnProperty(l) && p !== m && (p != null || m != null) && (l === "selected" ? (p !== m && (z = !0), e.selected = p && typeof p != "function" && typeof p != "symbol") : tp(e, t, l, p, r, m));
				return;
			case "img":
			case "link":
			case "area":
			case "base":
			case "br":
			case "col":
			case "embed":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "source":
			case "track":
			case "wbr":
			case "menuitem":
				for (var g in n) p = n[g], n.hasOwnProperty(g) && p != null && !r.hasOwnProperty(g) && tp(e, t, g, null, r, p);
				for (u in r) if (p = r[u], m = n[u], r.hasOwnProperty(u) && p !== m && (p != null || m != null)) switch (u) {
					case "children":
					case "dangerouslySetInnerHTML":
						if (p != null) throw Error(i(137, t));
						break;
					default: tp(e, t, u, p, r, m);
				}
				return;
			default: if (mn(t)) {
				for (var _ in n) p = n[_], n.hasOwnProperty(_) && p !== void 0 && !r.hasOwnProperty(_) && np(e, t, _, void 0, r, p);
				for (d in r) p = r[d], m = n[d], !r.hasOwnProperty(d) || p === m || p === void 0 && m === void 0 || np(e, t, d, p, r, m);
				return;
			}
		}
		for (var v in n) p = n[v], n.hasOwnProperty(v) && p != null && !r.hasOwnProperty(v) && tp(e, t, v, null, r, p);
		for (f in r) p = r[f], m = n[f], !r.hasOwnProperty(f) || p === m || p == null && m == null || tp(e, t, f, p, r, m);
	}
	function op(e) {
		switch (e) {
			case "css":
			case "script":
			case "font":
			case "img":
			case "image":
			case "input":
			case "link": return !0;
			default: return !1;
		}
	}
	function sp() {
		if (typeof performance.getEntriesByType == "function") {
			for (var e = 0, t = 0, n = performance.getEntriesByType("resource"), r = 0; r < n.length; r++) {
				var i = n[r], a = i.transferSize, o = i.initiatorType, s = i.duration;
				if (a && s && op(o)) {
					for (o = 0, s = i.responseEnd, r += 1; r < n.length; r++) {
						var c = n[r], l = c.startTime;
						if (l > s) break;
						var u = c.transferSize, d = c.initiatorType;
						u && op(d) && (c = c.responseEnd, o += u * (c < s ? 1 : (s - l) / (c - l)));
					}
					if (--r, t += 8 * (a + o) / (i.duration / 1e3), e++, 10 < e) break;
				}
			}
			if (0 < e) return t / e / 1e6;
		}
		return navigator.connection && (e = navigator.connection.downlink, typeof e == "number") ? e : 5;
	}
	var cp = null, lp = null;
	function up(e) {
		return e.nodeType === 9 ? e : e.ownerDocument;
	}
	function dp(e) {
		switch (e) {
			case "http://www.w3.org/2000/svg": return 1;
			case "http://www.w3.org/1998/Math/MathML": return 2;
			default: return 0;
		}
	}
	function fp(e, t) {
		if (e === 0) switch (t) {
			case "svg": return 1;
			case "math": return 2;
			default: return 0;
		}
		return e === 1 && t === "foreignObject" ? 0 : e;
	}
	function pp(e, t, n, r) {
		return n = up(n).createElement(e), n[St] = r, n[Ct] = t, rp(n, e, t), It(n), n;
	}
	function mp(e, t) {
		return e === "textarea" || e === "noscript" || typeof t.children == "string" || typeof t.children == "number" || typeof t.children == "bigint" || typeof t.dangerouslySetInnerHTML == "object" && t.dangerouslySetInnerHTML !== null && t.dangerouslySetInnerHTML.__html != null;
	}
	var hp = null;
	function gp() {
		var e = window.event;
		return e && e.type === "popstate" ? e !== hp && (hp = e, !0) : (hp = null, !1);
	}
	var _p = typeof setTimeout == "function" ? setTimeout : void 0, vp = typeof clearTimeout == "function" ? clearTimeout : void 0, yp = typeof Promise == "function" ? Promise : void 0, bp = typeof requestAnimationFrame == "function" ? requestAnimationFrame : _p, xp = typeof queueMicrotask == "function" ? queueMicrotask : yp === void 0 ? _p : function(e) {
		return yp.resolve(null).then(e).catch(Sp);
	};
	function Sp(e) {
		setTimeout(function() {
			throw e;
		});
	}
	function Cp(e) {
		return e === "head";
	}
	function wp(e, t) {
		var n = t, r = 0;
		do {
			var i = n.nextSibling;
			if (e.removeChild(n), i && i.nodeType === 8) {
				if (n = i.data, n === "/$" || n === "/&") {
					if (r === 0) {
						e.removeChild(i), Hh(t);
						return;
					}
					r--;
				} else if (n === "$" || n === "$?" || n === "$~" || n === "$!" || n === "&") r++;
				else if (n === "html") vm(e.ownerDocument.documentElement);
				else if (n === "head") {
					n = e.ownerDocument.head, vm(n);
					for (var a = n.firstChild; a;) {
						var o = a.nextSibling, s = a.nodeName;
						a[kt] || s === "SCRIPT" || s === "STYLE" || s === "LINK" && a.rel.toLowerCase() === "stylesheet" || n.removeChild(a), a = o;
					}
				} else n === "body" && vm(e.ownerDocument.body);
			}
			n = i;
		} while (n);
		Hh(t);
	}
	function Tp(e, t) {
		var n = e;
		e = 0;
		do {
			var r = n.nextSibling;
			if (n.nodeType === 1 ? t ? (n._stashedDisplay = n.style.display, n.style.display = "none") : (n.style.display = n._stashedDisplay || "", n.getAttribute("style") === "" && n.removeAttribute("style")) : n.nodeType === 3 && (t ? (n._stashedText = n.nodeValue, n.nodeValue = "") : n.nodeValue = n._stashedText || ""), r && r.nodeType === 8) {
				if (n = r.data, n === "/$") {
					if (e === 0) break;
					e--;
				} else n !== "$" && n !== "$?" && n !== "$~" && n !== "$!" || e++;
			}
			n = r;
		} while (n);
	}
	function Ep(e, t, n) {
		if (t = CSS.escape(t) === t ? t : "r-" + btoa(t).replace(/=/g, ""), e.style.viewTransitionName = t, n != null && (e.style.viewTransitionClass = n), n = getComputedStyle(e), n.display === "inline") {
			if (t = e.getClientRects(), t.length === 1) var r = 1;
			else for (var i = r = 0; i < t.length; i++) {
				var a = t[i];
				0 < a.width && 0 < a.height && r++;
			}
			r === 1 && (e = e.style, e.display = t.length === 1 ? "inline-block" : "block", e.marginTop = "-" + n.paddingTop, e.marginBottom = "-" + n.paddingBottom);
		}
	}
	function Dp(e, t) {
		e = e.style, t = t.style;
		var n = t == null ? null : t.hasOwnProperty("viewTransitionName") ? t.viewTransitionName : t.hasOwnProperty("view-transition-name") ? t["view-transition-name"] : null;
		e.viewTransitionName = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), n = t == null ? null : t.hasOwnProperty("viewTransitionClass") ? t.viewTransitionClass : t.hasOwnProperty("view-transition-class") ? t["view-transition-class"] : null, e.viewTransitionClass = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), e.display === "inline-block" && (t == null ? e.display = e.margin = "" : (n = t.display, e.display = n == null || typeof n == "boolean" ? "" : n, n = t.margin, n == null ? (n = t.hasOwnProperty("marginTop") ? t.marginTop : t["margin-top"], e.marginTop = n == null || typeof n == "boolean" ? "" : n, t = t.hasOwnProperty("marginBottom") ? t.marginBottom : t["margin-bottom"], e.marginBottom = t == null || typeof t == "boolean" ? "" : t) : e.margin = n));
	}
	function Op(e, t, n) {
		return n = n.ownerDocument.defaultView, {
			rect: e,
			abs: t.position === "absolute" || t.position === "fixed",
			clip: t.clipPath !== "none" || t.overflow !== "visible" || t.filter !== "none" || t.mask !== "none" || t.mask !== "none" || t.borderRadius !== "0px",
			view: 0 <= e.bottom && 0 <= e.right && e.top <= n.innerHeight && e.left <= n.innerWidth
		};
	}
	function kp(e) {
		return Op(e.getBoundingClientRect(), getComputedStyle(e), e);
	}
	function Ap(e) {
		var t = e.getBoundingClientRect();
		t = new DOMRect(t.x + 2e4, t.y + 2e4, t.width, t.height);
		var n = getComputedStyle(e);
		return Op(t, n, e);
	}
	function jp(e) {
		return e.documentElement.clientHeight;
	}
	function Mp(e) {
		this.addEventListener("load", e), this.addEventListener("error", e);
	}
	function Np(e, t, n, r, i, a, o, s, c) {
		var l = t.nodeType === 9 ? t : t.ownerDocument;
		try {
			var u = l.startViewTransition({
				update: function() {
					var t = l.defaultView, n = t.navigation && t.navigation.transition, o = l.fonts.status;
					r();
					var s = [];
					if (o === "loaded" && (jp(l), l.fonts.status === "loading" && s.push(l.fonts.ready)), o = s.length, e !== null) for (var c = e.suspenseyImages, u = 0, d = 0; d < c.length; d++) {
						var f = c[d];
						if (!f.complete) {
							var p = f.getBoundingClientRect();
							if (0 < p.bottom && 0 < p.right && p.top < t.innerHeight && p.left < t.innerWidth) {
								if (u += Xm(f), u > $m) {
									s.length = o;
									break;
								}
								f = new Promise(Mp.bind(f)), s.push(f);
							}
						}
					}
					if (0 < s.length) return t = Promise.race([Promise.all(s), new Promise(function(e) {
						return setTimeout(e, 500);
					})]).then(i, i), (n ? Promise.allSettled([n.finished, t]) : t).then(a, a);
					if (i(), n) return n.finished.then(a, a);
					a();
				},
				types: n
			});
			l.__reactViewTransition = u;
			var d = [];
			return u.ready.then(function() {
				for (var e = l.documentElement.getAnimations({ subtree: !0 }), t = 0; t < e.length; t++) {
					var n = e[t], r = n.effect, i = r.pseudoElement;
					if (i != null && i.startsWith("::view-transition")) {
						d.push(n), n = r.getKeyframes();
						for (var a = i = void 0, s = !0, c = 0; c < n.length; c++) {
							var u = n[c], f = u.width;
							if (i === void 0) i = f;
							else if (i !== f) {
								s = !1;
								break;
							}
							if (f = u.height, a === void 0) a = f;
							else if (a !== f) {
								s = !1;
								break;
							}
							delete u.width, delete u.height, u.transform === "none" && delete u.transform;
						}
						s && i !== void 0 && a !== void 0 && (r.setKeyframes(n), s = getComputedStyle(r.target, r.pseudoElement), s.width !== i || s.height !== a) && (s = n[0], s.width = i, s.height = a, s = n[n.length - 1], s.width = i, s.height = a, r.setKeyframes(n));
					}
				}
				o();
			}, function(e) {
				l.__reactViewTransition === u && (l.__reactViewTransition = null);
				try {
					if (typeof e == "object" && e) switch (e.name) {
						case "InvalidStateError": (e.message === "View transition was skipped because document visibility state is hidden." || e.message === "Skipping view transition because document visibility state has become hidden." || e.message === "Skipping view transition because viewport size changed." || e.message === "Transition was aborted because of invalid state") && (e = null);
					}
					e !== null && c(e);
				} finally {
					r(), i(), o();
				}
			}), u.finished.finally(function() {
				for (var e = 0; e < d.length; e++) d[e].cancel();
				l.__reactViewTransition === u && (l.__reactViewTransition = null), s();
			}), u;
		} catch {
			return r(), i(), o(), null;
		}
	}
	function Pp(e, t) {
		this._scope = document.documentElement, this._selector = "::view-transition-" + e + "(" + t + ")";
	}
	Pp.prototype.animate = function(e, t) {
		return t = typeof t == "number" ? { duration: t } : D({}, t), t.pseudoElement = this._selector, this._scope.animate(e, t);
	}, Pp.prototype.getAnimations = function() {
		for (var e = this._scope, t = this._selector, n = e.getAnimations({ subtree: !0 }), r = [], i = 0; i < n.length; i++) {
			var a = n[i].effect;
			a !== null && a.target === e && a.pseudoElement === t && r.push(n[i]);
		}
		return r;
	}, Pp.prototype.getComputedStyle = function() {
		return getComputedStyle(this._scope, this._selector);
	};
	function Fp(e) {
		return {
			name: e,
			group: new Pp("group", e),
			imagePair: new Pp("image-pair", e),
			old: new Pp("old", e),
			new: new Pp("new", e)
		};
	}
	function Ip(e) {
		this._fragmentFiber = e, this._observers = this._eventListeners = null;
	}
	Ip.prototype.addEventListener = function(e, t, n) {
		var r = null, i = null;
		if (!(n != null && typeof n != "boolean" && (r = n.signal || null, r !== null && r.aborted))) {
			this._eventListeners === null && (this._eventListeners = []);
			var a = this._eventListeners;
			if (Vp(a, e, t, n) === -1) {
				var o = this, s = t;
				n != null && typeof n != "boolean" && !0 === n.once && (s = function(r) {
					o.removeEventListener(e, t, n), typeof t == "function" ? t.call(this, r) : t.handleEvent(r);
				}), r !== null && (i = o.removeEventListener.bind(o, e, t, n), r.addEventListener("abort", i, { once: !0 }), i = r.removeEventListener.bind(r, "abort", i)), r = zp(n), a.push({
					type: e,
					listener: t,
					optionsOrUseCapture: n,
					attachedListener: s,
					cleanup: i
				}), m(this._fragmentFiber.child, !1, Lp, e, s, r);
			}
			this._eventListeners = a;
		}
	};
	function Lp(e, t, n, r) {
		return b(e).addEventListener(t, n, r), !1;
	}
	Ip.prototype.removeEventListener = function(e, t, n) {
		var r = this._eventListeners;
		if (r !== null && (t = Vp(r, e, t, n), t !== -1)) {
			var i = r[t];
			n = i.attachedListener;
			var a = i.cleanup;
			i = zp(i.optionsOrUseCapture), m(this._fragmentFiber.child, !1, Rp, e, n, i), r.splice(t, 1), a !== null && a();
		}
	};
	function Rp(e, t, n, r) {
		return b(e).removeEventListener(t, n, r), !1;
	}
	function zp(e) {
		return e != null && typeof e != "boolean" && (!0 === e.once || e.signal instanceof AbortSignal) ? {
			capture: e.capture,
			passive: e.passive
		} : e;
	}
	function Bp(e) {
		return e == null ? "c=0" : typeof e == "boolean" ? "c=" + (e ? "1" : "0") : "c=" + (e.capture ? "1" : "0");
	}
	function Vp(e, t, n, r) {
		if (e.length === 0) return -1;
		r = Bp(r);
		for (var i = 0; i < e.length; i++) {
			var a = e[i];
			if (a.type === t && a.listener === n && Bp(a.optionsOrUseCapture) === r) return i;
		}
		return -1;
	}
	Ip.prototype.dispatchEvent = function(e) {
		var t = g(this._fragmentFiber);
		if (t === null) return !0;
		t = b(t);
		var n = this._eventListeners;
		if (n !== null && 0 < n.length || !e.bubbles) {
			var r = t.nodeType === 9 ? t.createComment("") : document.createTextNode("");
			if (n) for (var i = 0; i < n.length; i++) {
				var a = n[i];
				r.addEventListener(a.type, a.attachedListener, zp(a.optionsOrUseCapture));
			}
			if (t.appendChild(r), e = r.dispatchEvent(e), n) for (i = 0; i < n.length; i++) a = n[i], r.removeEventListener(a.type, a.attachedListener, zp(a.optionsOrUseCapture));
			return t.removeChild(r), e;
		}
		return t.dispatchEvent(e);
	}, Ip.prototype.focus = function(e) {
		m(this._fragmentFiber.child, !0, Hp, e, void 0, void 0);
	};
	function Hp(e, t) {
		return e.tag !== 6 && (e = b(e), mm(e, t));
	}
	Ip.prototype.focusLast = function(e) {
		var t = [];
		m(this._fragmentFiber.child, !0, Up, t, void 0, void 0);
		for (var n = t.length - 1; 0 <= n && !Hp(t[n], e); n--);
	};
	function Up(e, t) {
		return t.push(e), !1;
	}
	Ip.prototype.blur = function() {
		var e = g(this._fragmentFiber);
		e !== null && (e = b(e), e = up(e).activeElement, e !== null && m(this._fragmentFiber.child, !1, Wp, e, void 0, void 0));
	};
	function Wp(e, t) {
		return e.tag !== 6 && (e = b(e), e === t || e.contains(t) ? (t.blur(), !0) : !1);
	}
	Ip.prototype.observeUsing = function(e) {
		this._observers === null && (this._observers = /* @__PURE__ */ new Set()), this._observers.add(e), m(this._fragmentFiber.child, !1, Gp, e, void 0, void 0);
	};
	function Gp(e, t) {
		return e.tag === 6 || (e = b(e), t.observe(e)), !1;
	}
	Ip.prototype.unobserveUsing = function(e) {
		var t = this._observers;
		if (t !== null && t.has(e)) {
			t.delete(e), m(this._fragmentFiber.child, !1, Kp, e, void 0, void 0);
			for (var n = t = 0; n < qp.length; n++) {
				var r = qp[n];
				r.fragmentInstance === this && r.observer === e ? e.unobserve(r.instance) : qp[t++] = r;
			}
			qp.length = t;
		}
	};
	function Kp(e, t) {
		return e.tag === 6 || (e = b(e), t.unobserve(e)), !1;
	}
	var qp = [], Jp = !1;
	function Yp(e, t, n) {
		qp.push({
			fragmentInstance: e,
			observer: t,
			instance: n
		}), Jp || (Jp = !0, hm(function() {
			Jp = !1;
			var e = qp;
			qp = [];
			for (var t = 0; t < e.length; t++) {
				var n = e[t];
				n.observer.unobserve(n.instance);
			}
		}));
	}
	Ip.prototype.getClientRects = function() {
		var e = [];
		return m(this._fragmentFiber.child, !1, Xp, e, void 0, void 0), e;
	};
	function Xp(e, t) {
		if (e.tag === 6) {
			e = e.stateNode;
			var n = e.ownerDocument.createRange();
			n.selectNodeContents(e), t.push.apply(t, n.getClientRects());
		} else e = b(e), t.push.apply(t, e.getClientRects());
		return !1;
	}
	Ip.prototype.getRootNode = function(e) {
		var t = g(this._fragmentFiber);
		return t === null ? this : b(t).getRootNode(e);
	}, Ip.prototype.compareDocumentPosition = function(e) {
		var t = g(this._fragmentFiber);
		if (t === null) return Node.DOCUMENT_POSITION_DISCONNECTED;
		var n = [];
		m(this._fragmentFiber.child, !1, Up, n, void 0, void 0);
		var r = b(t);
		if (n.length === 0) {
			if (n = r, _(this._fragmentFiber)) {
				e: {
					for (t = this._fragmentFiber.return; t !== null;) {
						if (t.tag === 4) {
							t = t.stateNode.containerInfo;
							break e;
						}
						if (t.tag === 3 || t.tag === 5 || t.tag === 27) break;
						t = t.return;
					}
					t = null;
				}
				t != null && (n = t);
			}
			t = this._fragmentFiber;
			var i = r = n.compareDocumentPosition(e);
			return n === e ? i = Node.DOCUMENT_POSITION_CONTAINS : r & Node.DOCUMENT_POSITION_CONTAINED_BY && (n = v(t)[1], n === null ? i = Node.DOCUMENT_POSITION_PRECEDING : (e = b(n).compareDocumentPosition(e), i = e === 0 || e & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)), i |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
		}
		t = b(n[0]), i = b(n[n.length - 1]);
		var a = _(this._fragmentFiber) ? t.parentElement : r;
		if (a == null) return Node.DOCUMENT_POSITION_DISCONNECTED;
		r = a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_CONTAINED_BY, a = a.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_CONTAINED_BY;
		var o = t.compareDocumentPosition(e), s = i.compareDocumentPosition(e), c = o & Node.DOCUMENT_POSITION_CONTAINED_BY || s & Node.DOCUMENT_POSITION_CONTAINED_BY;
		return s = r && a && o & Node.DOCUMENT_POSITION_FOLLOWING && s & Node.DOCUMENT_POSITION_PRECEDING, t = r && t === e || a && i === e || c || s ? Node.DOCUMENT_POSITION_CONTAINED_BY : !r && t === e || !a && i === e ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : o, t & Node.DOCUMENT_POSITION_DISCONNECTED || t & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || Zp(t, this._fragmentFiber, n[0], n[n.length - 1], e) ? t : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
	};
	function Zp(e, t, n, r, i) {
		var a = Mt(i);
		if (e & Node.DOCUMENT_POSITION_CONTAINED_BY) {
			if (n = !!a) e: {
				for (; a !== null;) {
					if (a.tag === 7 && (a === t || a.alternate === t)) {
						n = !0;
						break e;
					}
					a = a.return;
				}
				n = !1;
			}
			return n;
		}
		if (e & Node.DOCUMENT_POSITION_CONTAINS) {
			if (a === null) return a = i.ownerDocument, i === a || i === a.documentElement || i === a.body;
			e: {
				for (a = t, t = g(t); a !== null;) {
					if (!(a.tag !== 5 && a.tag !== 3 && a.tag !== 27 || a !== t && a.alternate !== t)) {
						a = !0;
						break e;
					}
					a = a.return;
				}
				a = !1;
			}
			return a;
		}
		return e & Node.DOCUMENT_POSITION_PRECEDING ? ((t = !!a) && !(t = a === n) && (t = E(n, a, T), t === null ? t = !1 : (m(t, !0, C, a, n), a = x, x = null, t = a !== null)), t) : e & Node.DOCUMENT_POSITION_FOLLOWING ? ((t = !!a) && !(t = a === r) && (t = E(r, a, T), t === null ? t = !1 : (m(t, !0, w, a, r), a = x, S = x = null, t = a !== null)), t) : !1;
	}
	function Qp(e, t) {
		var n = e.ownerDocument.createRange();
		n.selectNodeContents(e), e = n.getBoundingClientRect(), window.scrollTo(window.scrollX + e.left, t ? window.scrollY + e.top : window.scrollY + e.bottom - window.innerHeight);
	}
	Ip.prototype.scrollIntoView = function(e) {
		if (typeof e == "object") throw Error(i(566));
		var t = [];
		m(this._fragmentFiber.child, !1, Up, t, void 0, void 0);
		var n = !1 !== e;
		if (t.length === 0) {
			var r = v(this._fragmentFiber);
			if (r = n ? r[1] || r[0] || g(this._fragmentFiber) : r[0] || r[1], r === null) return;
			if (r.tag === 6) {
				e = b(r), Qp(e, n);
				return;
			}
			if (r = b(r), r.nodeType !== 9) {
				if (r.nodeType === 11) {
					n = "host" in r ? r.host : null, n !== null && n.scrollIntoView(e);
					return;
				}
				r.scrollIntoView(e);
			}
		}
		for (r = n ? t.length - 1 : 0; r !== (n ? -1 : t.length);) {
			var a = t[r];
			a.tag === 6 ? (a = b(a), Qp(a, n)) : b(a).scrollIntoView(e), r += n ? -1 : 1;
		}
	};
	function $p(e, t) {
		return e = b(e), em(e, t), !1;
	}
	function em(e, t) {
		e.reactFragments ??= /* @__PURE__ */ new Set(), e.reactFragments.add(t);
	}
	function tm(e, t) {
		var n = t._eventListeners;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var i = n[r];
			e.addEventListener(i.type, i.attachedListener, zp(i.optionsOrUseCapture));
		}
		e.nodeType !== 3 && (n = t._observers, n !== null && n.forEach(function(n) {
			for (var r = 0, i = 0; i < qp.length; i++) {
				var a = qp[i];
				(a.fragmentInstance !== t || a.observer !== n || a.instance !== e) && (qp[r++] = a);
			}
			qp.length = r, n.observe(e);
		}), em(e, t));
	}
	function nm(e, t) {
		var n = t._eventListeners;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var i = n[r];
			e.removeEventListener(i.type, i.attachedListener, zp(i.optionsOrUseCapture));
		}
		e.nodeType !== 3 && (n = t._observers, n !== null && n.forEach(function(n) {
			typeof n.rootMargin == "string" ? Yp(t, n, e) : n.unobserve(e);
		}), e.reactFragments != null && e.reactFragments.delete(t));
	}
	function rm(e) {
		var t = e.firstChild;
		for (t && t.nodeType === 10 && (t = t.nextSibling); t;) {
			var n = t;
			switch (t = t.nextSibling, n.nodeName) {
				case "HTML":
				case "HEAD":
				case "BODY":
					rm(n), jt(n);
					continue;
				case "SCRIPT":
				case "STYLE": continue;
				case "LINK": if (n.rel.toLowerCase() === "stylesheet") continue;
			}
			e.removeChild(n);
		}
	}
	function im(e, t, n, r) {
		for (; e.nodeType === 1;) {
			var i = n;
			if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
				if (!r && (e.nodeName !== "INPUT" || e.type !== "hidden")) break;
			} else if (!r) {
				if (t === "input" && e.type === "hidden") {
					var a = i.name == null ? null : "" + i.name;
					if (i.type === "hidden" && e.getAttribute("name") === a) return e;
				} else return e;
			} else if (!e[kt]) switch (t) {
				case "meta":
					if (!e.hasAttribute("itemprop")) break;
					return e;
				case "link":
					if (a = e.getAttribute("rel"), a === "stylesheet" && e.hasAttribute("data-precedence") || a !== i.rel || e.getAttribute("href") !== (i.href == null || i.href === "" ? null : i.href) || e.getAttribute("crossorigin") !== (i.crossOrigin == null ? null : i.crossOrigin) || e.getAttribute("title") !== (i.title == null ? null : i.title)) break;
					return e;
				case "style":
					if (e.hasAttribute("data-precedence")) break;
					return e;
				case "script":
					if (a = e.getAttribute("src"), (a !== (i.src == null ? null : i.src) || e.getAttribute("type") !== (i.type == null ? null : i.type) || e.getAttribute("crossorigin") !== (i.crossOrigin == null ? null : i.crossOrigin)) && a && e.hasAttribute("async") && !e.hasAttribute("itemprop")) break;
					return e;
				default: return e;
			}
			if (e = um(e.nextSibling), e === null) break;
		}
		return null;
	}
	function am(e, t, n) {
		if (t === "") return null;
		for (; e.nodeType !== 3;) if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !n || (e = um(e.nextSibling), e === null)) return null;
		return e;
	}
	function om(e, t) {
		for (; e.nodeType !== 8;) if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !t || (e = um(e.nextSibling), e === null)) return null;
		return e;
	}
	function sm(e) {
		return e.data === "$?" || e.data === "$~";
	}
	function cm(e) {
		return e.data === "$!" || e.data === "$?" && e.ownerDocument.readyState !== "loading";
	}
	function lm(e, t) {
		var n = e.ownerDocument;
		if (e.data === "$~") e._reactRetry = t;
		else if (e.data !== "$?" || n.readyState !== "loading") t();
		else {
			var r = function() {
				t(), n.removeEventListener("DOMContentLoaded", r);
			};
			n.addEventListener("DOMContentLoaded", r), e._reactRetry = r;
		}
	}
	function um(e) {
		for (; e != null; e = e.nextSibling) {
			var t = e.nodeType;
			if (t === 1 || t === 3) break;
			if (t === 8) {
				if (t = e.data, t === "$" || t === "$!" || t === "$?" || t === "$~" || t === "&" || t === "F!" || t === "F") break;
				if (t === "/$" || t === "/&") return null;
			}
		}
		return e;
	}
	var dm = null;
	function fm(e) {
		e = e.nextSibling;
		for (var t = 0; e;) {
			if (e.nodeType === 8) {
				var n = e.data;
				if (n === "/$" || n === "/&") {
					if (t === 0) return um(e.nextSibling);
					t--;
				} else n !== "$" && n !== "$!" && n !== "$?" && n !== "$~" && n !== "&" || t++;
			}
			e = e.nextSibling;
		}
		return null;
	}
	function pm(e) {
		e = e.previousSibling;
		for (var t = 0; e;) {
			if (e.nodeType === 8) {
				var n = e.data;
				if (n === "$" || n === "$!" || n === "$?" || n === "$~" || n === "&") {
					if (t === 0) return e;
					t--;
				} else n !== "/$" && n !== "/&" || t++;
			}
			e = e.previousSibling;
		}
		return null;
	}
	function mm(e, t) {
		function n() {
			r = !0;
		}
		if (e.ownerDocument.activeElement === e) return !0;
		var r = !1;
		try {
			e.ownerDocument.addEventListener("focus", n, !0), (e.focus || HTMLElement.prototype.focus).call(e, t);
		} finally {
			e.ownerDocument.removeEventListener("focus", n, !0);
		}
		return r;
	}
	function hm(e) {
		bp(function() {
			bp(function(t) {
				return e(t);
			});
		});
	}
	function gm(e, t, n) {
		switch (t = up(n), e) {
			case "html":
				if (e = t.documentElement, !e) throw Error(i(452));
				return e;
			case "head":
				if (e = t.head, !e) throw Error(i(453));
				return e;
			case "body":
				if (e = t.body, !e) throw Error(i(454));
				return e;
			default: throw Error(i(451));
		}
	}
	function _m(e, t, n) {
		for (var r in n) {
			var i = n[r];
			n.hasOwnProperty(r) && i != null && tp(e, t, r, null, ip, i);
		}
		n.dangerouslySetInnerHTML != null && (e.textContent = ""), e.onclick === vn && (e.onclick = null), jt(e);
	}
	function vm(e) {
		for (var t = e.attributes; t.length;) e.removeAttributeNode(t[0]);
		jt(e);
	}
	var ym = /* @__PURE__ */ new Map(), bm = /* @__PURE__ */ new Set();
	function xm(e) {
		if (typeof e.getRootNode == "function") {
			var t = e.getRootNode();
			if (t.nodeType === 9 || t.nodeType === 11) return t;
		}
		return e.nodeType === 9 ? e : e.ownerDocument;
	}
	var Sm = I.d;
	I.d = {
		f: Cm,
		r: wm,
		D: Dm,
		C: Om,
		L: km,
		m: Am,
		X: Mm,
		S: jm,
		M: Nm
	};
	function Cm() {
		var e = Sm.f(), t = Rd();
		return e || t;
	}
	function wm(e) {
		var t = Nt(e);
		t !== null && t.tag === 5 && t.type === "form" ? ec(t) : Sm.r(e);
	}
	var Tm = typeof document > "u" ? null : document;
	function Em(e, t, n) {
		var r = Tm;
		if (r && typeof t == "string" && t) {
			var i = nn(t);
			i = "link[rel=\"" + e + "\"][href=\"" + i + "\"]", typeof n == "string" && (i += "[crossorigin=\"" + n + "\"]"), bm.has(i) || (bm.add(i), e = {
				rel: e,
				crossOrigin: n,
				href: t
			}, r.querySelector(i) === null && (t = r.createElement("link"), rp(t, "link", e), It(t), r.head.appendChild(t)));
		}
	}
	function Dm(e) {
		Sm.D(e), Em("dns-prefetch", e, null);
	}
	function Om(e, t) {
		Sm.C(e, t), Em("preconnect", e, t);
	}
	function km(e, t, n) {
		Sm.L(e, t, n);
		var r = Tm;
		if (r && e && t) {
			var i = "link[rel=\"preload\"][as=\"" + nn(t) + "\"]";
			t === "image" && n && n.imageSrcSet ? (i += "[imagesrcset=\"" + nn(n.imageSrcSet) + "\"]", typeof n.imageSizes == "string" && (i += "[imagesizes=\"" + nn(n.imageSizes) + "\"]")) : i += "[href=\"" + nn(e) + "\"]";
			var a = i;
			switch (t) {
				case "style":
					a = Fm(e);
					break;
				case "script": a = zm(e);
			}
			if (!(ym.has(a) || (e = D({
				rel: "preload",
				href: t === "image" && n && n.imageSrcSet ? void 0 : e,
				as: t
			}, n), ym.set(a, e), r.querySelector(i) !== null || t === "style" && r.querySelector(Im(a)) || t === "script" && r.querySelector(Bm(a))))) {
				var o = r.createElement("link");
				rp(o, "link", e), t === "style" && (o[At] = !0, o.onload = o.onerror = function() {
					Lt(o);
				}), It(o), r.head.appendChild(o);
			}
		}
	}
	function Am(e, t) {
		Sm.m(e, t);
		var n = Tm;
		if (n && e) {
			var r = t && typeof t.as == "string" ? t.as : "script", i = "link[rel=\"modulepreload\"][as=\"" + nn(r) + "\"][href=\"" + nn(e) + "\"]", a = i;
			switch (r) {
				case "audioworklet":
				case "paintworklet":
				case "serviceworker":
				case "sharedworker":
				case "worker":
				case "script": a = zm(e);
			}
			if (!ym.has(a) && (e = D({
				rel: "modulepreload",
				href: e
			}, t), ym.set(a, e), n.querySelector(i) === null)) {
				switch (r) {
					case "audioworklet":
					case "paintworklet":
					case "serviceworker":
					case "sharedworker":
					case "worker":
					case "script": if (n.querySelector(Bm(a))) return;
				}
				r = n.createElement("link"), rp(r, "link", e), It(r), n.head.appendChild(r);
			}
		}
	}
	function jm(e, t, n) {
		Sm.S(e, t, n);
		var r = Tm;
		if (r && e) {
			var i = Ft(r).hoistableStyles, a = Fm(e);
			t ||= "default";
			var o = i.get(a);
			if (!o) {
				var s = {
					loading: 0,
					preload: null
				};
				if (o = r.querySelector(Im(a))) s.loading = 5;
				else {
					e = D({
						rel: "stylesheet",
						href: e,
						"data-precedence": t
					}, n), (n = ym.get(a)) && Hm(e, n);
					var c = o = r.createElement("link");
					It(c), rp(c, "link", e), c._p = new Promise(function(e, t) {
						c.onload = e, c.onerror = t;
					}), c.addEventListener("load", function() {
						s.loading |= 1;
					}), c.addEventListener("error", function() {
						s.loading |= 2;
					}), s.loading |= 4, Vm(o, t, r);
				}
				o = {
					type: "stylesheet",
					instance: o,
					count: 1,
					state: s
				}, i.set(a, o);
			}
		}
	}
	function Mm(e, t) {
		Sm.X(e, t);
		var n = Tm;
		if (n && e) {
			var r = Ft(n).hoistableScripts, i = zm(e), a = r.get(i);
			a || (a = n.querySelector(Bm(i)), a || (e = D({
				src: e,
				async: !0
			}, t), (t = ym.get(i)) && Um(e, t), a = n.createElement("script"), It(a), rp(a, "link", e), n.head.appendChild(a)), a = {
				type: "script",
				instance: a,
				count: 1,
				state: null
			}, r.set(i, a));
		}
	}
	function Nm(e, t) {
		Sm.M(e, t);
		var n = Tm;
		if (n && e) {
			var r = Ft(n).hoistableScripts, i = zm(e), a = r.get(i);
			a || (a = n.querySelector(Bm(i)), a || (e = D({
				src: e,
				async: !0,
				type: "module"
			}, t), (t = ym.get(i)) && Um(e, t), a = n.createElement("script"), It(a), rp(a, "link", e), n.head.appendChild(a)), a = {
				type: "script",
				instance: a,
				count: 1,
				state: null
			}, r.set(i, a));
		}
	}
	function Pm(e, t, n, r) {
		var a = (a = Ce.current) ? xm(a) : null;
		if (!a) throw Error(i(446));
		switch (e) {
			case "meta":
			case "title": return null;
			case "style": return typeof n.precedence == "string" && typeof n.href == "string" ? (n = Fm(n.href), t = Ft(a).hoistableStyles, r = t.get(n), r || (r = {
				type: "style",
				instance: null,
				count: 0,
				state: null
			}, t.set(n, r)), r) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			case "link":
				if (n.rel === "stylesheet" && typeof n.href == "string" && typeof n.precedence == "string") {
					e = Fm(n.href);
					var o = Ft(a).hoistableStyles, s = o.get(e);
					if (s || (a = a.ownerDocument || a, s = {
						type: "stylesheet",
						instance: null,
						count: 0,
						state: {
							loading: 0,
							preload: null
						}
					}, o.set(e, s), (o = a.querySelector(Im(e))) ? o._p || (s.instance = o, s.state.loading = 5) : (o = ym.get(e), o || (o = {
						rel: "preload",
						as: "style",
						href: n.href,
						crossOrigin: n.crossOrigin,
						integrity: n.integrity,
						media: n.media,
						hrefLang: n.hrefLang,
						referrerPolicy: n.referrerPolicy
					}, ym.set(e, o)), Rm(a, e, o, s.state))), t && r === null) throw Error(i(528, ""));
					return s;
				}
				if (t && r !== null) throw Error(i(529, ""));
				return null;
			case "script": return t = n.async, n = n.src, typeof n == "string" && t && typeof t != "function" && typeof t != "symbol" ? (n = zm(n), t = Ft(a).hoistableScripts, r = t.get(n), r || (r = {
				type: "script",
				instance: null,
				count: 0,
				state: null
			}, t.set(n, r)), r) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			default: throw Error(i(444, e));
		}
	}
	function Fm(e) {
		return "href=\"" + nn(e) + "\"";
	}
	function Im(e) {
		return "link[rel=\"stylesheet\"][" + e + "]";
	}
	function Lm(e) {
		return D({}, e, {
			"data-precedence": e.precedence,
			precedence: null
		});
	}
	function Rm(e, t, n, r) {
		if (t = e.querySelector("link[rel=\"preload\"][as=\"style\"][" + t + "]")) {
			if (!0 !== t[At]) {
				r.loading = 1;
				return;
			}
		} else t = e.createElement("link"), t[At] = !0, t.onload = t.onerror = Lt.bind(null, t), rp(t, "link", n), It(t), e.head.appendChild(t);
		r.preload = t, t.addEventListener("load", function() {
			return r.loading |= 1;
		}), t.addEventListener("error", function() {
			return r.loading |= 2;
		});
	}
	function zm(e) {
		return "[src=\"" + nn(e) + "\"]";
	}
	function Bm(e) {
		return "script[async]" + e;
	}
	function $(e, t, n) {
		if (t.count++, t.instance === null) switch (t.type) {
			case "style":
				var r = e.querySelector("style[data-href~=\"" + nn(n.href) + "\"]");
				if (r) return t.instance = r, It(r), r;
				var a = D({}, n, {
					"data-href": n.href,
					"data-precedence": n.precedence,
					href: null,
					precedence: null
				});
				return r = (e.ownerDocument || e).createElement("style"), It(r), rp(r, "style", a), Vm(r, n.precedence, e), t.instance = r;
			case "stylesheet":
				a = Fm(n.href);
				var o = e.querySelector(Im(a));
				if (o) return t.state.loading |= 4, t.instance = o, It(o), o;
				r = Lm(n), (a = ym.get(a)) && Hm(r, a), o = (e.ownerDocument || e).createElement("link"), It(o);
				var s = o;
				return s._p = new Promise(function(e, t) {
					s.onload = e, s.onerror = t;
				}), rp(o, "link", r), t.state.loading |= 4, Vm(o, n.precedence, e), t.instance = o;
			case "script": return o = zm(n.src), (a = e.querySelector(Bm(o))) ? (t.instance = a, It(a), a) : (r = n, (a = ym.get(o)) && (r = D({}, n), Um(r, a)), e = e.ownerDocument || e, a = e.createElement("script"), It(a), rp(a, "link", r), e.head.appendChild(a), t.instance = a);
			case "void": return null;
			default: throw Error(i(443, t.type));
		}
		else t.type === "stylesheet" && !(t.state.loading & 4) && (r = t.instance, t.state.loading |= 4, Vm(r, n.precedence, e));
		return t.instance;
	}
	function Vm(e, t, n) {
		for (var r = n.querySelectorAll("link[rel=\"stylesheet\"][data-precedence],style[data-precedence]"), i = r.length ? r[r.length - 1] : null, a = i, o = 0; o < r.length; o++) {
			var s = r[o];
			if (s.dataset.precedence === t) a = s;
			else if (a !== i) break;
		}
		a ? a.parentNode.insertBefore(e, a.nextSibling) : (t = n.nodeType === 9 ? n.head : n, t.insertBefore(e, t.firstChild));
	}
	function Hm(e, t) {
		e.crossOrigin ??= t.crossOrigin, e.referrerPolicy ??= t.referrerPolicy, e.title ??= t.title;
	}
	function Um(e, t) {
		e.crossOrigin ??= t.crossOrigin, e.referrerPolicy ??= t.referrerPolicy, e.integrity ??= t.integrity;
	}
	var Wm = null;
	function Gm(e, t, n) {
		if (Wm === null) {
			var r = /* @__PURE__ */ new Map(), i = Wm = /* @__PURE__ */ new Map();
			i.set(n, r);
		} else i = Wm, r = i.get(n), r || (r = /* @__PURE__ */ new Map(), i.set(n, r));
		if (r.has(e)) return r;
		for (r.set(e, null), n = n.getElementsByTagName(e), i = 0; i < n.length; i++) {
			var a = n[i];
			if (!(a[kt] || a[St] || e === "link" && a.getAttribute("rel") === "stylesheet") && a.namespaceURI !== "http://www.w3.org/2000/svg") {
				var o = a.getAttribute(t) || "";
				o = e + o;
				var s = r.get(o);
				s ? s.push(a) : r.set(o, [a]);
			}
		}
		return r;
	}
	function Km(e, t, n) {
		e = e.ownerDocument || e, e.head.insertBefore(n, t === "title" ? e.querySelector("head > title") : null);
	}
	function qm(e, t, n) {
		if (n === 1 || t.itemProp != null) return !1;
		switch (e) {
			case "meta":
			case "title": return !0;
			case "style":
				if (typeof t.precedence != "string" || typeof t.href != "string" || t.href === "") break;
				return !0;
			case "link":
				if (typeof t.rel != "string" || typeof t.href != "string" || t.href === "" || t.onLoad || t.onError) break;
				return t.rel !== "stylesheet" || (e = t.disabled, typeof t.precedence == "string" && e == null);
			case "script": if (t.async && typeof t.async != "function" && typeof t.async != "symbol" && !t.onLoad && !t.onError && t.src && typeof t.src == "string") return !0;
		}
		return !1;
	}
	function Jm(e, t) {
		return e === "img" && t.src != null && t.src !== "" && t.onLoad == null && t.loading !== "lazy";
	}
	function Ym(e) {
		return !(e.type === "stylesheet" && !(e.state.loading & 3));
	}
	function Xm(e) {
		return (e.width || 100) * (e.height || 100) * (typeof devicePixelRatio == "number" ? devicePixelRatio : 1) * .25;
	}
	function Zm(e, t) {
		typeof t.decode == "function" && (e.imgCount++, t.complete || (e.imgBytes += Xm(t), e.suspenseyImages.push(t)), e = rh.bind(e), t.decode().then(e, e));
	}
	function Qm(e, t, n, r) {
		if (n.type === "stylesheet" && (typeof r.media != "string" || !1 !== matchMedia(r.media).matches) && !(n.state.loading & 4)) {
			if (n.instance === null) {
				var i = Fm(r.href), a = t.querySelector(Im(i));
				if (a) {
					t = a._p, typeof t == "object" && t && typeof t.then == "function" && (e.count++, e = nh.bind(e), t.then(e, e)), n.state.loading |= 4, n.instance = a, It(a);
					return;
				}
				a = t.ownerDocument || t, r = Lm(r), (i = ym.get(i)) && Hm(r, i), a = a.createElement("link"), It(a);
				var o = a;
				o._p = new Promise(function(e, t) {
					o.onload = e, o.onerror = t;
				}), rp(a, "link", r), n.instance = a;
			}
			e.stylesheets === null && (e.stylesheets = /* @__PURE__ */ new Map()), e.stylesheets.set(n, t), (t = n.state.preload) && !(n.state.loading & 3) && (e.count++, n = nh.bind(e), t.addEventListener("load", n), t.addEventListener("error", n));
		}
	}
	var $m = 0;
	function eh(e, t) {
		return e.stylesheets && e.count === 0 && ah(e, e.stylesheets), 0 < e.count || 0 < e.imgCount ? function(n) {
			var r = setTimeout(function() {
				if (e.stylesheets && ah(e, e.stylesheets), e.unsuspend) {
					var t = e.unsuspend;
					e.unsuspend = null, t();
				}
			}, 6e4 + t);
			0 < e.imgBytes && $m === 0 && ($m = 62500 * sp());
			var i = setTimeout(function() {
				if (e.waitingForImages = !1, e.count === 0 && (e.stylesheets && ah(e, e.stylesheets), e.unsuspend)) {
					var t = e.unsuspend;
					e.unsuspend = null, t();
				}
			}, (e.imgBytes > $m ? 50 : 800) + t);
			return e.unsuspend = n, function() {
				e.unsuspend = null, clearTimeout(r), clearTimeout(i);
			};
		} : null;
	}
	function th(e) {
		if (e.count === 0 && (e.imgCount === 0 || !e.waitingForImages)) {
			if (e.stylesheets) ah(e, e.stylesheets);
			else if (e.unsuspend) {
				var t = e.unsuspend;
				e.unsuspend = null, t();
			}
		}
	}
	function nh() {
		this.count--, th(this);
	}
	function rh() {
		this.imgCount--, th(this);
	}
	var ih = null;
	function ah(e, t) {
		e.stylesheets = null, e.unsuspend !== null && (e.count++, ih = /* @__PURE__ */ new Map(), t.forEach(oh, e), ih = null, nh.call(e));
	}
	function oh(e, t) {
		if (!(t.state.loading & 4)) {
			var n = ih.get(e);
			if (n) var r = n.get(null);
			else {
				n = /* @__PURE__ */ new Map(), ih.set(e, n);
				for (var i = e.querySelectorAll("link[data-precedence],style[data-precedence]"), a = 0; a < i.length; a++) {
					var o = i[a];
					(o.nodeName === "LINK" || o.getAttribute("media") !== "not all") && (n.set(o.dataset.precedence, o), r = o);
				}
				r && n.set(null, r);
			}
			i = t.instance, o = i.getAttribute("data-precedence"), a = n.get(o) || r, a === r && n.set(null, i), n.set(o, i), this.count++, r = nh.bind(this), i.addEventListener("load", r), i.addEventListener("error", r), a ? a.parentNode.insertBefore(i, a.nextSibling) : (e = e.nodeType === 9 ? e.head : e, e.insertBefore(i, e.firstChild)), t.state.loading |= 4;
		}
	}
	var sh = {
		$$typeof: P,
		Provider: null,
		Consumer: null,
		_currentValue: ge,
		_currentValue2: ge,
		_threadCount: 0
	};
	function ch(e, t, n, r, i, a, o, s, c) {
		this.tag = 1, this.containerInfo = e, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = dt(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = dt(0), this.hiddenUpdates = dt(null), this.identifierPrefix = r, this.onUncaughtError = i, this.onCaughtError = a, this.onRecoverableError = o, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = c, this.transitionTypes = null, this.incompleteTransitions = /* @__PURE__ */ new Map();
	}
	function lh(e, t, n, r, i, a, o, s, c, l, u, d) {
		return e = new ch(e, t, n, o, c, l, u, d, s), t = 1, !0 === a && (t |= 24), a = Mi(3, null, null, t), e.current = a, a.stateNode = e, t = ka(), t.refCount++, e.pooledCache = t, t.refCount++, a.memoizedState = {
			element: r,
			isDehydrated: n,
			cache: t
		}, fo(a), e;
	}
	function uh(e) {
		return e ? (e = Ai, e) : Ai;
	}
	function dh(e, t, n, r, i, a) {
		i = uh(i), r.context === null ? r.context = i : r.pendingContext = i, r = mo(t), r.payload = { element: n }, a = a === void 0 ? null : a, a !== null && (r.callback = a), n = ho(e, r, t), n !== null && (Nd(n, e, t), go(n, e, t));
	}
	function fh(e, t) {
		if (e = e.memoizedState, e !== null && e.dehydrated !== null) {
			var n = e.retryLane;
			e.retryLane = n !== 0 && n < t ? n : t;
		}
	}
	function ph(e, t) {
		fh(e, t), (e = e.alternate) && fh(e, t);
	}
	function mh(e) {
		if (e.tag === 13 || e.tag === 31) {
			var t = Di(e, 67108864);
			t !== null && Nd(t, e, 67108864), ph(e, 67108864);
		}
	}
	function hh(e) {
		if (e.tag === 13 || e.tag === 31) {
			var t = Ad();
			t = _t(t);
			var n = Di(e, t);
			n !== null && Nd(n, e, t), ph(e, t);
		}
	}
	var gh = !0;
	function _h(e, t, n, r) {
		var i = F.T;
		F.T = null;
		var a = I.p;
		try {
			I.p = 2, yh(e, t, n, r);
		} finally {
			I.p = a, F.T = i;
		}
	}
	function vh(e, t, n, r) {
		var i = F.T;
		F.T = null;
		var a = I.p;
		try {
			I.p = 8, yh(e, t, n, r);
		} finally {
			I.p = a, F.T = i;
		}
	}
	function yh(e, t, n, r) {
		if (gh) {
			var i = bh(r);
			if (i === null) Kf(e, t, r, xh, n), Mh(e, r);
			else if (Ph(i, e, t, n, r)) r.stopPropagation();
			else if (Mh(e, r), t & 4 && -1 < jh.indexOf(e)) {
				for (; i !== null;) {
					var a = Nt(i);
					if (a !== null) switch (a.tag) {
						case 3:
							if (a = a.stateNode, a.current.memoizedState.isDehydrated) {
								var o = at(a.pendingLanes);
								if (o !== 0) {
									var s = a;
									for (s.pendingLanes |= 2, s.entangledLanes |= 2; o;) {
										var c = 1 << 31 - Qe(o);
										s.entanglements[1] |= c, o &= ~c;
									}
									Ef(a), !(Zu & 6) && (hd = Ve() + 500, Df(0, !1));
								}
							}
							break;
						case 31:
						case 13: s = Di(a, 2), s !== null && Nd(s, a, 2), Rd(), ph(a, 2);
					}
					if (a = bh(r), a === null && Kf(e, t, r, xh, n), a === i) break;
					i = a;
				}
				i !== null && r.stopPropagation();
			} else Kf(e, t, r, null, n);
		}
	}
	function bh(e) {
		return e = bn(e), Sh(e);
	}
	var xh = null;
	function Sh(e) {
		if (xh = null, e = Mt(e), e !== null) {
			var t = o(e);
			if (t === null) e = null;
			else {
				var n = t.tag;
				if (n === 13) {
					if (e = s(t), e !== null) return e;
					e = null;
				} else if (n === 31) {
					if (e = c(t), e !== null) return e;
					e = null;
				} else if (n === 3) {
					if (t.stateNode.current.memoizedState.isDehydrated) return t.tag === 3 ? t.stateNode.containerInfo : null;
					e = null;
				} else t !== e && (e = null);
			}
		}
		return xh = e, null;
	}
	function Ch(e) {
		switch (e) {
			case "beforetoggle":
			case "cancel":
			case "click":
			case "close":
			case "contextmenu":
			case "copy":
			case "cut":
			case "auxclick":
			case "dblclick":
			case "dragend":
			case "dragstart":
			case "drop":
			case "focusin":
			case "focusout":
			case "input":
			case "invalid":
			case "keydown":
			case "keypress":
			case "keyup":
			case "mousedown":
			case "mouseup":
			case "paste":
			case "pause":
			case "play":
			case "pointercancel":
			case "pointerdown":
			case "pointerup":
			case "ratechange":
			case "reset":
			case "seeked":
			case "submit":
			case "toggle":
			case "touchcancel":
			case "touchend":
			case "touchstart":
			case "volumechange":
			case "change":
			case "selectionchange":
			case "textInput":
			case "compositionstart":
			case "compositionend":
			case "compositionupdate":
			case "beforeblur":
			case "afterblur":
			case "beforeinput":
			case "blur":
			case "fullscreenchange":
			case "fullscreenerror":
			case "focus":
			case "hashchange":
			case "popstate":
			case "select":
			case "selectstart": return 2;
			case "drag":
			case "dragenter":
			case "dragexit":
			case "dragleave":
			case "dragover":
			case "mousemove":
			case "mouseout":
			case "mouseover":
			case "pointermove":
			case "pointerout":
			case "pointerover":
			case "resize":
			case "scroll":
			case "touchmove":
			case "wheel":
			case "mouseenter":
			case "mouseleave":
			case "pointerenter":
			case "pointerleave": return 8;
			case "message": switch (He()) {
				case Ue: return 2;
				case We: return 8;
				case Ge:
				case Ke: return 32;
				case qe: return 268435456;
				default: return 32;
			}
			default: return 32;
		}
	}
	var wh = !1, Th = null, Eh = null, Dh = null, Oh = /* @__PURE__ */ new Map(), kh = /* @__PURE__ */ new Map(), Ah = [], jh = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
	function Mh(e, t) {
		switch (e) {
			case "focusin":
			case "focusout":
				Th = null;
				break;
			case "dragenter":
			case "dragleave":
				Eh = null;
				break;
			case "mouseover":
			case "mouseout":
				Dh = null;
				break;
			case "pointerover":
			case "pointerout":
				Oh.delete(t.pointerId);
				break;
			case "gotpointercapture":
			case "lostpointercapture": kh.delete(t.pointerId);
		}
	}
	function Nh(e, t, n, r, i, a) {
		return e === null || e.nativeEvent !== a ? (e = {
			blockedOn: t,
			domEventName: n,
			eventSystemFlags: r,
			nativeEvent: a,
			targetContainers: [i]
		}, t !== null && (t = Nt(t), t !== null && mh(t)), e) : (e.eventSystemFlags |= r, t = e.targetContainers, i !== null && t.indexOf(i) === -1 && t.push(i), e);
	}
	function Ph(e, t, n, r, i) {
		switch (t) {
			case "focusin": return Th = Nh(Th, e, t, n, r, i), !0;
			case "dragenter": return Eh = Nh(Eh, e, t, n, r, i), !0;
			case "mouseover": return Dh = Nh(Dh, e, t, n, r, i), !0;
			case "pointerover":
				var a = i.pointerId;
				return Oh.set(a, Nh(Oh.get(a) || null, e, t, n, r, i)), !0;
			case "gotpointercapture": return a = i.pointerId, kh.set(a, Nh(kh.get(a) || null, e, t, n, r, i)), !0;
		}
		return !1;
	}
	function Fh(e) {
		var t = Mt(e.target);
		if (t !== null) {
			var n = o(t);
			if (n !== null) {
				if (t = n.tag, t === 13) {
					if (t = s(n), t !== null) {
						e.blockedOn = t, bt(e.priority, function() {
							hh(n);
						});
						return;
					}
				} else if (t === 31) {
					if (t = c(n), t !== null) {
						e.blockedOn = t, bt(e.priority, function() {
							hh(n);
						});
						return;
					}
				} else if (t === 3 && n.stateNode.current.memoizedState.isDehydrated) {
					e.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null;
					return;
				}
			}
		}
		e.blockedOn = null;
	}
	function Ih(e) {
		if (e.blockedOn !== null) return !1;
		for (var t = e.targetContainers; 0 < t.length;) {
			var n = bh(e.nativeEvent);
			if (n === null) {
				n = e.nativeEvent;
				var r = new n.constructor(n.type, n);
				yn = r, n.target.dispatchEvent(r), yn = null;
			} else return t = Nt(n), t !== null && mh(t), e.blockedOn = n, !1;
			t.shift();
		}
		return !0;
	}
	function Lh(e, t, n) {
		Ih(e) && n.delete(t);
	}
	function Rh() {
		wh = !1, Th !== null && Ih(Th) && (Th = null), Eh !== null && Ih(Eh) && (Eh = null), Dh !== null && Ih(Dh) && (Dh = null), Oh.forEach(Lh), kh.forEach(Lh);
	}
	function zh(e, n) {
		e.blockedOn === n && (e.blockedOn = null, wh || (wh = !0, t.unstable_scheduleCallback(t.unstable_NormalPriority, Rh)));
	}
	var Bh = null;
	function Vh(e) {
		Bh !== e && (Bh = e, t.unstable_scheduleCallback(t.unstable_NormalPriority, function() {
			Bh === e && (Bh = null);
			for (var t = 0; t < e.length; t += 3) {
				var n = e[t], r = e[t + 1], i = e[t + 2];
				if (typeof r != "function") {
					if (Sh(r || n) === null) continue;
					break;
				}
				var a = Nt(n);
				a !== null && (e.splice(t, 3), t -= 3, Qs(a, {
					pending: !0,
					data: i,
					method: n.method,
					action: r
				}, r, i));
			}
		}));
	}
	function Hh(e) {
		function t(t) {
			return zh(t, e);
		}
		Th !== null && zh(Th, e), Eh !== null && zh(Eh, e), Dh !== null && zh(Dh, e), Oh.forEach(t), kh.forEach(t);
		for (var n = 0; n < Ah.length; n++) {
			var r = Ah[n];
			r.blockedOn === e && (r.blockedOn = null);
		}
		for (; 0 < Ah.length && (n = Ah[0], n.blockedOn === null);) Fh(n), n.blockedOn === null && Ah.shift();
		if (n = (e.ownerDocument || e).$$reactFormReplay, n != null) for (r = 0; r < n.length; r += 3) {
			var i = n[r], a = n[r + 1], o = i[Ct] || null;
			if (typeof a == "function") o || Vh(n);
			else if (o) {
				var s = null;
				if (a && a.hasAttribute("formAction")) {
					if (i = a, o = a[Ct] || null) s = o.formAction;
					else if (Sh(i) !== null) continue;
				} else s = o.action;
				typeof s == "function" ? n[r + 1] = s : (n.splice(r, 3), r -= 3), Vh(n);
			}
		}
	}
	function Uh() {
		function e(e) {
			e.canIntercept && e.info === "react-transition" && e.intercept({
				handler: function() {
					return new Promise(function(e) {
						return i = e;
					});
				},
				focusReset: "manual",
				scroll: "manual"
			});
		}
		function t() {
			i !== null && (i(), i = null), r || setTimeout(n, 20);
		}
		function n() {
			if (!r && !navigation.transition) {
				var e = navigation.currentEntry;
				e && e.url != null && navigation.navigate(e.url, {
					state: e.getState(),
					info: "react-transition",
					history: "replace"
				});
			}
		}
		if (typeof navigation == "object") {
			var r = !1, i = null;
			return navigation.addEventListener("navigate", e), navigation.addEventListener("navigatesuccess", t), navigation.addEventListener("navigateerror", t), setTimeout(n, 100), function() {
				r = !0, navigation.removeEventListener("navigate", e), navigation.removeEventListener("navigatesuccess", t), navigation.removeEventListener("navigateerror", t), i !== null && (i(), i = null);
			};
		}
	}
	function Wh(e) {
		this._internalRoot = e;
	}
	Gh.prototype.render = Wh.prototype.render = function(e) {
		var t = this._internalRoot;
		if (t === null) throw Error(i(409));
		dh(t.current, Ad(), e, t, null, null);
	}, Gh.prototype.unmount = Wh.prototype.unmount = function() {
		var e = this._internalRoot;
		if (e !== null) {
			this._internalRoot = null;
			var t = e.containerInfo;
			dh(e.current, 2, null, e, null, null), Rd(), t[wt] = null;
		}
	};
	function Gh(e) {
		this._internalRoot = e;
	}
	Gh.prototype.unstable_scheduleHydration = function(e) {
		if (e) {
			var t = yt();
			e = {
				blockedOn: null,
				target: e,
				priority: t
			};
			for (var n = 0; n < Ah.length && t !== 0 && t < Ah[n].priority; n++);
			Ah.splice(n, 0, e), n === 0 && Fh(e);
		}
	};
	var Kh = n.version;
	if (Kh !== "19.3.1") throw Error(i(527, Kh, "19.3.1"));
	I.findDOMNode = function(e) {
		var t = e._reactInternals;
		if (t === void 0) throw typeof e.render == "function" ? Error(i(188)) : (e = Object.keys(e).join(","), Error(i(268, e)));
		return e = u(t), e = e === null ? null : f(e), e = e === null ? null : e.stateNode, e;
	};
	var qh = {
		bundleType: 0,
		version: "19.3.1",
		rendererPackageName: "react-dom",
		currentDispatcherRef: F,
		reconcilerVersion: "19.3.1"
	};
	if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
		var Jh = __REACT_DEVTOOLS_GLOBAL_HOOK__;
		if (!Jh.isDisabled && Jh.supportsFiber) try {
			Xe = Jh.inject(qh), R = Jh;
		} catch {}
	}
	e.createRoot = function(e, t) {
		if (!a(e)) throw Error(i(299));
		var n = !1, r = "", o = xc, s = Sc, c = Cc;
		return t != null && (!0 === t.unstable_strictMode && (n = !0), t.identifierPrefix !== void 0 && (r = t.identifierPrefix), t.onUncaughtError !== void 0 && (o = t.onUncaughtError), t.onCaughtError !== void 0 && (s = t.onCaughtError), t.onRecoverableError !== void 0 && (c = t.onRecoverableError)), t = lh(e, 1, !1, null, null, n, r, null, o, s, c, Uh), e[wt] = t.current, Wf(e), new Wh(t);
	};
})), _ = /* @__PURE__ */ o(((e, t) => {
	function n() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u" && typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE == "function") try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n);
		} catch (e) {
			console.error(e);
		}
	}
	n(), t.exports = g();
}));
// node_modules/recharts/es6/util/clsx.js
function v(e) {
	if (typeof e == "string" || typeof e == "number") return String(e);
	var t = "";
	if (Array.isArray(e)) {
		for (var n = e.length, r = 0; r < n; r++) if (e[r]) {
			var i = v(e[r]);
			i && (t = t ? `${t} ${i}` : i);
		}
	} else if (typeof e == "object" && e) for (var a in e) e[a] && (t = t ? `${t} ${a}` : a);
	return t;
}
function y() {
	var e = "";
	for (var t of [...arguments]) if (t) {
		var n = v(t);
		n && (e = e ? `${e} ${n}` : n);
	}
	return e;
}
// node_modules/recharts/es6/util/excludeEventProps.js
var b = /* @__PURE__ */ "dangerouslySetInnerHTML.onCopy.onCopyCapture.onCut.onCutCapture.onPaste.onPasteCapture.onCompositionEnd.onCompositionEndCapture.onCompositionStart.onCompositionStartCapture.onCompositionUpdate.onCompositionUpdateCapture.onFocus.onFocusCapture.onBlur.onBlurCapture.onChange.onChangeCapture.onBeforeInput.onBeforeInputCapture.onInput.onInputCapture.onReset.onResetCapture.onSubmit.onSubmitCapture.onInvalid.onInvalidCapture.onLoad.onLoadCapture.onError.onErrorCapture.onKeyDown.onKeyDownCapture.onKeyPress.onKeyPressCapture.onKeyUp.onKeyUpCapture.onAbort.onAbortCapture.onCanPlay.onCanPlayCapture.onCanPlayThrough.onCanPlayThroughCapture.onDurationChange.onDurationChangeCapture.onEmptied.onEmptiedCapture.onEncrypted.onEncryptedCapture.onEnded.onEndedCapture.onLoadedData.onLoadedDataCapture.onLoadedMetadata.onLoadedMetadataCapture.onLoadStart.onLoadStartCapture.onPause.onPauseCapture.onPlay.onPlayCapture.onPlaying.onPlayingCapture.onProgress.onProgressCapture.onRateChange.onRateChangeCapture.onSeeked.onSeekedCapture.onSeeking.onSeekingCapture.onStalled.onStalledCapture.onSuspend.onSuspendCapture.onTimeUpdate.onTimeUpdateCapture.onVolumeChange.onVolumeChangeCapture.onWaiting.onWaitingCapture.onAuxClick.onAuxClickCapture.onClick.onClickCapture.onContextMenu.onContextMenuCapture.onDoubleClick.onDoubleClickCapture.onDrag.onDragCapture.onDragEnd.onDragEndCapture.onDragEnter.onDragEnterCapture.onDragExit.onDragExitCapture.onDragLeave.onDragLeaveCapture.onDragOver.onDragOverCapture.onDragStart.onDragStartCapture.onDrop.onDropCapture.onMouseDown.onMouseDownCapture.onMouseEnter.onMouseLeave.onMouseMove.onMouseMoveCapture.onMouseOut.onMouseOutCapture.onMouseOver.onMouseOverCapture.onMouseUp.onMouseUpCapture.onSelect.onSelectCapture.onTouchCancel.onTouchCancelCapture.onTouchEnd.onTouchEndCapture.onTouchMove.onTouchMoveCapture.onTouchStart.onTouchStartCapture.onPointerDown.onPointerDownCapture.onPointerMove.onPointerMoveCapture.onPointerUp.onPointerUpCapture.onPointerCancel.onPointerCancelCapture.onPointerEnter.onPointerEnterCapture.onPointerLeave.onPointerLeaveCapture.onPointerOver.onPointerOverCapture.onPointerOut.onPointerOutCapture.onGotPointerCapture.onGotPointerCaptureCapture.onLostPointerCapture.onLostPointerCaptureCapture.onScroll.onScrollCapture.onWheel.onWheelCapture.onAnimationStart.onAnimationStartCapture.onAnimationEnd.onAnimationEndCapture.onAnimationIteration.onAnimationIterationCapture.onTransitionEnd.onTransitionEndCapture".split(".");
function x(e) {
	return typeof e == "string" && b.includes(e);
}
// node_modules/recharts/es6/util/svgPropertiesNoEvents.js
var S = /* @__PURE__ */ l(p()), C = /* @__PURE__ */ new Set(/* @__PURE__ */ "aria-activedescendant.aria-atomic.aria-autocomplete.aria-busy.aria-checked.aria-colcount.aria-colindex.aria-colspan.aria-controls.aria-current.aria-describedby.aria-details.aria-disabled.aria-errormessage.aria-expanded.aria-flowto.aria-haspopup.aria-hidden.aria-invalid.aria-keyshortcuts.aria-label.aria-labelledby.aria-level.aria-live.aria-modal.aria-multiline.aria-multiselectable.aria-orientation.aria-owns.aria-placeholder.aria-posinset.aria-pressed.aria-readonly.aria-relevant.aria-required.aria-roledescription.aria-rowcount.aria-rowindex.aria-rowspan.aria-selected.aria-setsize.aria-sort.aria-valuemax.aria-valuemin.aria-valuenow.aria-valuetext.className.color.height.id.lang.max.media.method.min.name.style.target.width.role.tabIndex.accentHeight.accumulate.additive.alignmentBaseline.allowReorder.alphabetic.amplitude.arabicForm.ascent.attributeName.attributeType.autoReverse.azimuth.baseFrequency.baselineShift.baseProfile.bbox.begin.bias.by.calcMode.capHeight.clip.clipPath.clipPathUnits.clipRule.colorInterpolation.colorInterpolationFilters.colorProfile.colorRendering.contentScriptType.contentStyleType.cursor.cx.cy.d.decelerate.descent.diffuseConstant.direction.display.divisor.dominantBaseline.dur.dx.dy.edgeMode.elevation.enableBackground.end.exponent.externalResourcesRequired.fill.fillOpacity.fillRule.filter.filterRes.filterUnits.floodColor.floodOpacity.focusable.fontFamily.fontSize.fontSizeAdjust.fontStretch.fontStyle.fontVariant.fontWeight.format.from.fx.fy.g1.g2.glyphName.glyphOrientationHorizontal.glyphOrientationVertical.glyphRef.gradientTransform.gradientUnits.hanging.horizAdvX.horizOriginX.href.ideographic.imageRendering.in2.in.intercept.k1.k2.k3.k4.k.kernelMatrix.kernelUnitLength.kerning.keyPoints.keySplines.keyTimes.lengthAdjust.letterSpacing.lightingColor.limitingConeAngle.local.markerEnd.markerHeight.markerMid.markerStart.markerUnits.markerWidth.mask.maskContentUnits.maskUnits.mathematical.mode.numOctaves.offset.opacity.operator.order.orient.orientation.origin.overflow.overlinePosition.overlineThickness.paintOrder.panose1.pathLength.patternContentUnits.patternTransform.patternUnits.pointerEvents.pointsAtX.pointsAtY.pointsAtZ.preserveAlpha.preserveAspectRatio.primitiveUnits.r.radius.refX.refY.renderingIntent.repeatCount.repeatDur.requiredExtensions.requiredFeatures.restart.result.rotate.rx.ry.seed.shapeRendering.slope.spacing.specularConstant.specularExponent.speed.spreadMethod.startOffset.stdDeviation.stemh.stemv.stitchTiles.stopColor.stopOpacity.strikethroughPosition.strikethroughThickness.string.stroke.strokeDasharray.strokeDashoffset.strokeLinecap.strokeLinejoin.strokeMiterlimit.strokeOpacity.strokeWidth.surfaceScale.systemLanguage.tableValues.targetX.targetY.textAnchor.textDecoration.textLength.textRendering.to.transform.u1.u2.underlinePosition.underlineThickness.unicode.unicodeBidi.unicodeRange.unitsPerEm.vAlphabetic.values.vectorEffect.version.vertAdvY.vertOriginX.vertOriginY.vHanging.vIdeographic.viewTarget.visibility.vMathematical.widths.wordSpacing.writingMode.x1.x2.x.xChannelSelector.xHeight.xlinkActuate.xlinkArcrole.xlinkHref.xlinkRole.xlinkShow.xlinkTitle.xlinkType.xmlBase.xmlLang.xmlns.xmlnsXlink.xmlSpace.y1.y2.y.yChannelSelector.z.zoomAndPan.ref.key.angle".split("."));
function w(e) {
	return typeof e == "string" && C.has(e);
}
function T(e) {
	return typeof e == "string" && e.startsWith("data-");
}
function E(e) {
	if (typeof e != "object" || !e) return {};
	var t = {};
	for (var n in e) Object.prototype.hasOwnProperty.call(e, n) && (w(n) || T(n)) && (t[n] = e[n]);
	return t;
}
function D(e) {
	return e == null ? null : /*#__PURE__*/ (0, S.isValidElement)(e) && typeof e.props == "object" && e.props !== null ? E(e.props) : typeof e == "object" && !Array.isArray(e) ? E(e) : null;
}
// node_modules/recharts/es6/util/svgPropertiesAndEvents.js
function O(e) {
	var t = {};
	for (var n in e) Object.prototype.hasOwnProperty.call(e, n) && (w(n) || T(n) || x(n)) && (t[n] = e[n]);
	return t;
}
function k(e) {
	return e == null ? null : /*#__PURE__*/ (0, S.isValidElement)(e) ? O(e.props) : typeof e == "object" && !Array.isArray(e) ? O(e) : null;
}
// node_modules/recharts/es6/container/Surface.js
var A = [
	"children",
	"width",
	"height",
	"viewBox",
	"className",
	"style",
	"title",
	"desc"
];
function j() {
	return j = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, j.apply(null, arguments);
}
function M(e, t) {
	if (e == null) return {};
	var n, r, i = N(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function N(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var ee = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.children, r = e.width, i = e.height, a = e.viewBox, o = e.className, s = e.style, c = e.title, l = e.desc, u = M(e, A), d = a || {
		width: r,
		height: i,
		x: 0,
		y: 0
	}, f = y("recharts-surface", o);
	return /*#__PURE__*/ S.createElement("svg", j({}, O(u), {
		className: f,
		width: r,
		height: i,
		style: s,
		viewBox: `${d.x} ${d.y} ${d.width} ${d.height}`,
		ref: t
	}), /*#__PURE__*/ S.createElement("title", null, c), /*#__PURE__*/ S.createElement("desc", null, l), n);
}), P = ["children", "className"];
function te() {
	return te = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, te.apply(null, arguments);
}
function ne(e, t) {
	if (e == null) return {};
	var n, r, i = re(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function re(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var ie = /*#__PURE__*/ S.forwardRef((e, t) => {
	var n = e.children, r = e.className, i = ne(e, P), a = y("recharts-layer", r);
	return /*#__PURE__*/ S.createElement("g", te({ className: a }, O(i), { ref: t }), n);
});
// node_modules/es-toolkit/dist/_internal/isUnsafeProperty.mjs
function ae(e) {
	return e === "__proto__";
}
// node_modules/es-toolkit/dist/compat/_internal/hasOwn.mjs
var oe = Object.prototype.hasOwnProperty;
function se(e, t) {
	return oe.call(e, t);
}
// node_modules/es-toolkit/dist/compat/_internal/isDeepKey.mjs
var ce = /\.|(\[(?:[^[\]]*|(["'])(?:(?!\2)[^\\]|\\.)*?\2)\])/;
function le(e) {
	switch (typeof e) {
		case "number":
		case "symbol": return !1;
		case "string": return e === "" || e.startsWith(".") || e.endsWith(".") ? !1 : ce.test(e);
		default: return !1;
	}
}
// node_modules/es-toolkit/dist/compat/_internal/toKey.mjs
function ue(e) {
	var t;
	return typeof e == "string" || typeof e == "symbol" ? e : Object.is(e == null || (t = e.valueOf) == null ? void 0 : t.call(e), -0) ? "-0" : String(e);
}
// node_modules/es-toolkit/dist/compat/predicate/isSymbol.mjs
function de(e) {
	return typeof e == "symbol" || e instanceof Symbol;
}
// node_modules/es-toolkit/dist/compat/_internal/baseToString.mjs
function fe(e) {
	if (typeof e == "string") return e;
	if (Array.isArray(e)) {
		let t = "";
		for (let n = 0; n < e.length; n++) n > 0 && (t += ","), t += fe(e[n]);
		return t;
	}
	if (de(e)) return e.toString();
	let t = e + "";
	return t === "0" && Object.is(Number(e), -0) ? "-0" : t;
}
// node_modules/es-toolkit/dist/compat/util/toString.mjs
function pe(e) {
	return e == null ? "" : fe(e);
}
// node_modules/es-toolkit/dist/compat/util/toPath.mjs
function me(e) {
	if (Array.isArray(e)) return e.map(ue);
	if (typeof e == "symbol") return [e];
	e = pe(e);
	let t = [], n = e.length;
	if (n === 0) return t;
	let r = 0, i = "", a = "", o = !1, s = !1, c = /^-?\d+(?:\.\d+)?$/;
	for (e.charCodeAt(0) === 46 && t.push(""); r < n;) {
		let l = e[r];
		if (a) l === "\\" && r + 1 < n ? (r++, i += e[r]) : l === a ? a = "" : i += l;
		else if (o) {
			if (l === "\"" || l === "'") a = l, s = !0;
			else if (l === "]") {
				if (o = !1, !s && i.includes(".") && !c.test(i)) {
					let e = i.split(".");
					for (let n = 0; n < e.length; n++) e[n] !== "" && t.push(e[n]);
				} else t.push(i);
				i = "";
			} else i += l;
		} else if (l === "[") o = !0, s = !1, i &&= (t.push(i), "");
		else if (l === ".") {
			i &&= (t.push(i), "");
			let n = e[r + 1];
			(n === void 0 || n === ".") && t.push("");
		} else i += l;
		r++;
	}
	return i && t.push(i), t;
}
// node_modules/es-toolkit/dist/compat/object/get.mjs
function he(e, t, n) {
	if (e == null) return n;
	switch (typeof t) {
		case "string": {
			if (ae(t)) return n;
			let r = e[t];
			return r === void 0 ? le(t) && !se(e, t) ? he(e, me(t), n) : n : r;
		}
		case "number":
		case "symbol": {
			typeof t == "number" && (t = ue(t));
			let r = e[t];
			return r === void 0 ? n : r;
		}
		default: {
			if (Array.isArray(t)) return F(e, t, n);
			if (t = Object.is(t?.valueOf(), -0) ? "-0" : String(t), ae(t)) return n;
			let r = e[t];
			return r === void 0 ? n : r;
		}
	}
}
function F(e, t, n) {
	if (t.length === 0) return n;
	let r = e;
	for (let e = 0; e < t.length; e++) {
		if (r == null || ae(t[e])) return n;
		r = r[t[e]];
	}
	return r === void 0 ? n : r;
}
// node_modules/recharts/es6/util/round.js
var I = 4;
function ge(e) {
	var t = 10 ** (arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : I), n = Math.round(e * t) / t;
	return Object.is(n, -0) ? 0 : n;
}
function _e(e) {
	var t = [...arguments].slice(1);
	return e.reduce((e, n, r) => {
		var i = t[r - 1];
		return typeof i == "string" ? e + i + n : i === void 0 ? e + n : e + ge(i) + n;
	}, "");
}
// node_modules/recharts/es6/util/DataUtils.js
var ve = (e) => e === 0 ? 0 : e > 0 ? 1 : -1, ye = (e) => typeof e == "number" && e != +e, be = (e) => typeof e == "string" && e.length > 1 && e.indexOf("%") === e.length - 1, L = (e) => (typeof e == "number" || e instanceof Number) && !ye(e), xe = (e) => L(e) || typeof e == "string", Se = 0, Ce = (e) => {
	var t = ++Se;
	return `${e || ""}${t}`;
}, we = function(e, t) {
	var n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : 0, r = arguments.length > 3 && arguments[3] !== void 0 && arguments[3];
	if (!L(e) && typeof e != "string") return n;
	var i;
	if (be(e)) {
		if (t == null) return n;
		var a = e.indexOf("%");
		i = t * parseFloat(e.slice(0, a)) / 100;
	} else i = +e;
	return ye(i) && (i = n), r && t != null && i > t && (i = t), i;
}, Te = (e) => {
	if (!Array.isArray(e)) return !1;
	for (var t = e.length, n = /* @__PURE__ */ new Set(), r = 0; r < t; r++) {
		var i = String(e[r]);
		if (n.has(i)) return !0;
		n.add(i);
	}
	return !1;
};
function Ee(e, t, n) {
	return L(e) && L(t) ? ge(e + n * (t - e)) : t;
}
function De(e, t, n) {
	if (e && e.length) return e.find((e) => e && (typeof t == "function" ? t(e) : he(e, t)) === n);
}
var Oe = (e) => e == null, ke = (e) => Oe(e) ? e : `${e.charAt(0).toUpperCase()}${e.slice(1)}`;
function Ae(e) {
	return e != null;
}
function je() {}
// node_modules/recharts/es6/cartesian/cartesianViewBoxToTrapezoid.js
function Me(e) {
	if (e) return {
		x: e.x,
		y: e.y,
		upperWidth: "upperWidth" in e ? e.upperWidth : e.width,
		lowerWidth: "lowerWidth" in e ? e.lowerWidth : e.width,
		width: e.width,
		height: e.height
	};
}
// node_modules/recharts/es6/cartesian/getCartesianPosition.js
function Ne(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Pe(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Ne(Object(n), !0).forEach(function(t) {
			Fe(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Ne(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Fe(e, t, n) {
	return (t = Ie(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Ie(e) {
	var t = Le(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Le(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var Re = (e) => {
	var t = e.viewBox, n = e.position, r = e.offset, i = r === void 0 ? 0 : r, a = e.parentViewBox, o = e.clamp, s = Me(t), c = s.x, l = s.y, u = s.height, d = s.upperWidth, f = s.lowerWidth, p = c, m = c + (d - f) / 2, h = (p + m) / 2, g = (d + f) / 2, _ = p + d / 2, v = u >= 0 ? 1 : -1, y = v * i, b = v > 0 ? "end" : "start", x = v > 0 ? "start" : "end", S = d >= 0 ? 1 : -1, C = S * i, w = S > 0 ? "end" : "start", T = S > 0 ? "start" : "end", E = a;
	if (n === "top") {
		var D = {
			x: p + d / 2,
			y: l - y,
			horizontalAnchor: "middle",
			verticalAnchor: b
		};
		return o && E && (D.height = Math.max(l - E.y, 0), D.width = d), D;
	}
	if (n === "bottom") {
		var O = {
			x: m + f / 2,
			y: l + u + y,
			horizontalAnchor: "middle",
			verticalAnchor: x
		};
		return o && E && (O.height = Math.max(E.y + E.height - (l + u), 0), O.width = f), O;
	}
	if (n === "left") {
		var k = {
			x: h - C,
			y: l + u / 2,
			horizontalAnchor: w,
			verticalAnchor: "middle"
		};
		return o && E && (k.width = Math.max(k.x - E.x, 0), k.height = u), k;
	}
	if (n === "right") {
		var A = {
			x: h + g + C,
			y: l + u / 2,
			horizontalAnchor: T,
			verticalAnchor: "middle"
		};
		return o && E && (A.width = Math.max(E.x + E.width - A.x, 0), A.height = u), A;
	}
	var j = o && E ? {
		width: g,
		height: u
	} : {};
	return n === "insideLeft" ? Pe({
		x: h + C,
		y: l + u / 2,
		horizontalAnchor: T,
		verticalAnchor: "middle"
	}, j) : n === "insideRight" ? Pe({
		x: h + g - C,
		y: l + u / 2,
		horizontalAnchor: w,
		verticalAnchor: "middle"
	}, j) : n === "insideTop" ? Pe({
		x: p + d / 2,
		y: l + y,
		horizontalAnchor: "middle",
		verticalAnchor: x
	}, j) : n === "insideBottom" ? Pe({
		x: m + f / 2,
		y: l + u - y,
		horizontalAnchor: "middle",
		verticalAnchor: b
	}, j) : n === "insideTopLeft" ? Pe({
		x: p + C,
		y: l + y,
		horizontalAnchor: T,
		verticalAnchor: x
	}, j) : n === "insideTopRight" ? Pe({
		x: p + d - C,
		y: l + y,
		horizontalAnchor: w,
		verticalAnchor: x
	}, j) : n === "insideBottomLeft" ? Pe({
		x: m + C,
		y: l + u - y,
		horizontalAnchor: T,
		verticalAnchor: b
	}, j) : n === "insideBottomRight" ? Pe({
		x: m + f - C,
		y: l + u - y,
		horizontalAnchor: w,
		verticalAnchor: b
	}, j) : n && typeof n == "object" && (L(n.x) || be(n.x)) && (L(n.y) || be(n.y)) ? Pe({
		x: c + we(n.x, g),
		y: l + we(n.y, u),
		horizontalAnchor: "end",
		verticalAnchor: "end"
	}, j) : Pe({
		x: _,
		y: l + u / 2,
		horizontalAnchor: "middle",
		verticalAnchor: "middle"
	}, j);
}, ze = [
	"top",
	"left",
	"right",
	"bottom"
];
function Be(e) {
	return e == null ? !1 : typeof e == "object" || ze.some((t) => t === e);
}
// node_modules/recharts/es6/context/legendPortalContext.js
var Ve = /*#__PURE__*/ (0, S.createContext)(null), He = Math.PI, Ue = 2 * He, We = 1e-6, Ge = Ue - We;
function Ke(e) {
	this._ += e[0];
	for (let t = 1, n = e.length; t < n; ++t) this._ += arguments[t] + e[t];
}
function qe(e) {
	let t = Math.floor(e);
	if (!(t >= 0)) throw Error(`invalid digits: ${e}`);
	if (t > 15) return Ke;
	let n = 10 ** t;
	return function(e) {
		this._ += e[0];
		for (let t = 1, r = e.length; t < r; ++t) this._ += Math.round(arguments[t] * n) / n + e[t];
	};
}
function Je(e, t, n, r) {
	return e === n && t === r;
}
function Ye(e) {
	let t = Math.floor(e);
	if (!(t <= 15)) return Je;
	let n = 10 ** t, r = function(e) {
		return Math.round(e * n);
	};
	return function(e, t, n, i) {
		return r(e) === r(n) && r(t) === r(i);
	};
}
var Xe = class {
	constructor(e) {
		this._x0 = this._y0 = this._x1 = this._y1 = null, this._ = "", this._append = e == null ? Ke : qe(e), this._equal = e == null ? Je : Ye(e);
	}
	moveTo(e, t) {
		this._append`M${this._x0 = this._x1 = +e},${this._y0 = this._y1 = +t}`;
	}
	closePath() {
		this._x1 !== null && (this._x1 = this._x0, this._y1 = this._y0, this._append`Z`);
	}
	lineTo(e, t) {
		this._append`L${this._x1 = +e},${this._y1 = +t}`;
	}
	quadraticCurveTo(e, t, n, r) {
		this._append`Q${+e},${+t},${this._x1 = +n},${this._y1 = +r}`;
	}
	bezierCurveTo(e, t, n, r, i, a) {
		this._append`C${+e},${+t},${+n},${+r},${this._x1 = +i},${this._y1 = +a}`;
	}
	arcTo(e, t, n, r, i) {
		if (e = +e, t = +t, n = +n, r = +r, i = +i, i < 0) throw Error(`negative radius: ${i}`);
		let a = this._x1, o = this._y1, s = n - e, c = r - t, l = a - e, u = o - t, d = l * l + u * u;
		if (this._x1 === null) this._append`M${this._x1 = e},${this._y1 = t}`;
		else if (d > We) {
			if (!(Math.abs(u * s - c * l) > We) || !i) this._append`L${this._x1 = e},${this._y1 = t}`;
			else {
				let f = n - a, p = r - o, m = s * s + c * c, h = f * f + p * p, g = Math.sqrt(m), _ = Math.sqrt(d), v = i * Math.tan((He - Math.acos((m + d - h) / (2 * g * _))) / 2), y = v / _, b = v / g;
				Math.abs(y - 1) > We && this._append`L${e + y * l},${t + y * u}`, this._append`A${i},${i},0,0,${+(u * f > l * p)},${this._x1 = e + b * s},${this._y1 = t + b * c}`;
			}
		}
	}
	arc(e, t, n, r, i, a) {
		if (e = +e, t = +t, n = +n, a = !!a, n < 0) throw Error(`negative radius: ${n}`);
		let o = n * Math.cos(r), s = n * Math.sin(r), c = e + o, l = t + s, u = 1 ^ a, d = a ? r - i : i - r;
		if (this._x1 === null ? this._append`M${c},${l}` : (Math.abs(this._x1 - c) > We || Math.abs(this._y1 - l) > We) && this._append`L${c},${l}`, n) {
			if (d < 0 && (d = d % Ue + Ue), d > Ge) this._append`A${n},${n},0,1,${u},${e - o},${t - s}A${n},${n},0,1,${u},${this._x1 = c},${this._y1 = l}`;
			else if (d > We) {
				let a = e + n * Math.cos(i), o = t + n * Math.sin(i);
				if (d >= He && this._equal(c, l, a, o)) {
					d /= 2;
					let i = r + d;
					this._append`A${n},${n},0,${+(d >= He)},${u},${e + n * Math.cos(i)},${t + n * Math.sin(i)}`;
				}
				this._append`A${n},${n},0,${+(d >= He)},${u},${this._x1 = a},${this._y1 = o}`;
			}
		}
	}
	rect(e, t, n, r) {
		this._append`M${this._x0 = this._x1 = +e},${this._y0 = this._y1 = +t}h${n = +n}v${+r}h${-n}Z`;
	}
	toString() {
		return this._;
	}
};
Xe.prototype;
// node_modules/d3-shape/dist/d3-shape.mjs
function R(e) {
	return function() {
		return e;
	};
}
var Ze = Math.cos, Qe = Math.sin, $e = Math.sqrt, et = 1e-12, tt = Math.PI;
tt / 2;
var nt = 2 * tt;
function rt(e) {
	let t = 3;
	return e.digits = function(n) {
		if (!arguments.length) return t;
		if (n == null) t = null;
		else {
			let e = Math.floor(n);
			if (!(e >= 0)) throw RangeError(`invalid digits: ${n}`);
			t = e;
		}
		return e;
	}, () => new Xe(t);
}
Array.prototype.slice;
function it(e) {
	return typeof e == "object" && "length" in e ? e : Array.from(e);
}
function at(e) {
	this._context = e;
}
at.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._point = 0;
	},
	lineEnd: function() {
		(this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
				break;
			case 1: this._point = 2;
			default: this._context.lineTo(e, t);
		}
	}
};
function ot(e) {
	return new at(e);
}
function st(e) {
	return e[0];
}
function ct(e) {
	return e[1];
}
function lt(e, t) {
	var n = R(!0), r = null, i = ot, a = null, o = rt(s);
	e = typeof e == "function" ? e : e === void 0 ? st : R(e), t = typeof t == "function" ? t : t === void 0 ? ct : R(t);
	function s(s) {
		var c, l = (s = it(s)).length, u, d = !1, f;
		for (r ?? (a = i(f = o())), c = 0; c <= l; ++c) !(c < l && n(u = s[c], c, s)) === d && ((d = !d) ? a.lineStart() : a.lineEnd()), d && a.point(+e(u, c, s), +t(u, c, s));
		if (f) return a = null, f + "" || null;
	}
	return s.x = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : R(+t), s) : e;
	}, s.y = function(e) {
		return arguments.length ? (t = typeof e == "function" ? e : R(+e), s) : t;
	}, s.defined = function(e) {
		return arguments.length ? (n = typeof e == "function" ? e : R(!!e), s) : n;
	}, s.curve = function(e) {
		return arguments.length ? (i = e, r != null && (a = i(r)), s) : i;
	}, s.context = function(e) {
		return arguments.length ? (e == null ? r = a = null : a = i(r = e), s) : r;
	}, s;
}
function ut(e, t, n) {
	var r = null, i = R(!0), a = null, o = ot, s = null, c = rt(l);
	e = typeof e == "function" ? e : e === void 0 ? st : R(+e), t = typeof t == "function" ? t : R(t === void 0 ? 0 : +t), n = typeof n == "function" ? n : n === void 0 ? ct : R(+n);
	function l(l) {
		var u, d, f, p = (l = it(l)).length, m, h = !1, g, _ = Array(p), v = Array(p);
		for (a ?? (s = o(g = c())), u = 0; u <= p; ++u) {
			if (!(u < p && i(m = l[u], u, l)) === h) {
				if (h = !h) d = u, s.areaStart(), s.lineStart();
				else {
					for (s.lineEnd(), s.lineStart(), f = u - 1; f >= d; --f) s.point(_[f], v[f]);
					s.lineEnd(), s.areaEnd();
				}
			}
			h && (_[u] = +e(m, u, l), v[u] = +t(m, u, l), s.point(r ? +r(m, u, l) : _[u], n ? +n(m, u, l) : v[u]));
		}
		if (g) return s = null, g + "" || null;
	}
	function u() {
		return lt().defined(i).curve(o).context(a);
	}
	return l.x = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : R(+t), r = null, l) : e;
	}, l.x0 = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : R(+t), l) : e;
	}, l.x1 = function(e) {
		return arguments.length ? (r = e == null ? null : typeof e == "function" ? e : R(+e), l) : r;
	}, l.y = function(e) {
		return arguments.length ? (t = typeof e == "function" ? e : R(+e), n = null, l) : t;
	}, l.y0 = function(e) {
		return arguments.length ? (t = typeof e == "function" ? e : R(+e), l) : t;
	}, l.y1 = function(e) {
		return arguments.length ? (n = e == null ? null : typeof e == "function" ? e : R(+e), l) : n;
	}, l.lineX0 = l.lineY0 = function() {
		return u().x(e).y(t);
	}, l.lineY1 = function() {
		return u().x(e).y(n);
	}, l.lineX1 = function() {
		return u().x(r).y(t);
	}, l.defined = function(e) {
		return arguments.length ? (i = typeof e == "function" ? e : R(!!e), l) : i;
	}, l.curve = function(e) {
		return arguments.length ? (o = e, a != null && (s = o(a)), l) : o;
	}, l.context = function(e) {
		return arguments.length ? (e == null ? a = s = null : s = o(a = e), l) : a;
	}, l;
}
ft(ot);
function dt(e) {
	this._curve = e;
}
dt.prototype = {
	areaStart: function() {
		this._curve.areaStart();
	},
	areaEnd: function() {
		this._curve.areaEnd();
	},
	lineStart: function() {
		this._curve.lineStart();
	},
	lineEnd: function() {
		this._curve.lineEnd();
	},
	point: function(e, t) {
		this._curve.point(t * Math.sin(e), t * -Math.cos(e));
	}
};
function ft(e) {
	function t(t) {
		return new dt(e(t));
	}
	return t._curve = e, t;
}
var pt = class {
	constructor(e, t) {
		this._context = e, this._x = t;
	}
	areaStart() {
		this._line = 0;
	}
	areaEnd() {
		this._line = NaN;
	}
	lineStart() {
		this._point = 0;
	}
	lineEnd() {
		(this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line = 1 - this._line;
	}
	point(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
				break;
			case 1: this._point = 2;
			default: this._x ? this._context.bezierCurveTo(this._x0 = (this._x0 + e) / 2, this._y0, this._x0, t, e, t) : this._context.bezierCurveTo(this._x0, this._y0 = (this._y0 + t) / 2, e, this._y0, e, t);
		}
		this._x0 = e, this._y0 = t;
	}
};
function mt(e) {
	return new pt(e, !0);
}
function ht(e) {
	return new pt(e, !1);
}
$e(3);
var gt = { draw(e, t) {
	let n = $e(t / tt);
	e.moveTo(n, 0), e.arc(0, 0, n, 0, nt);
} }, _t = { draw(e, t) {
	let n = $e(t / 5) / 2;
	e.moveTo(-3 * n, -n), e.lineTo(-n, -n), e.lineTo(-n, -3 * n), e.lineTo(n, -3 * n), e.lineTo(n, -n), e.lineTo(3 * n, -n), e.lineTo(3 * n, n), e.lineTo(n, n), e.lineTo(n, 3 * n), e.lineTo(-n, 3 * n), e.lineTo(-n, n), e.lineTo(-3 * n, n), e.closePath();
} }, vt = $e(1 / 3), yt = vt * 2, bt = { draw(e, t) {
	let n = $e(t / yt), r = n * vt;
	e.moveTo(0, -n), e.lineTo(r, 0), e.lineTo(0, n), e.lineTo(-r, 0), e.closePath();
} }, xt = { draw(e, t) {
	let n = $e(t), r = -n / 2;
	e.rect(r, r, n, n);
} }, St = .8908130915292852, Ct = Qe(tt / 10) / Qe(7 * tt / 10), wt = Qe(nt / 10) * Ct, Tt = -Ze(nt / 10) * Ct, Et = { draw(e, t) {
	let n = $e(t * St), r = wt * n, i = Tt * n;
	e.moveTo(0, -n), e.lineTo(r, i);
	for (let t = 1; t < 5; ++t) {
		let a = nt * t / 5, o = Ze(a), s = Qe(a);
		e.lineTo(s * n, -o * n), e.lineTo(o * r - s * i, s * r + o * i);
	}
	e.closePath();
} }, Dt = $e(3), Ot = { draw(e, t) {
	let n = -$e(t / (Dt * 3));
	e.moveTo(0, n * 2), e.lineTo(-Dt * n, -n), e.lineTo(Dt * n, -n), e.closePath();
} };
$e(3);
var kt = -.5, At = $e(3) / 2, jt = 1 / $e(12), Mt = (jt / 2 + 1) * 3, Nt = { draw(e, t) {
	let n = $e(t / Mt), r = n / 2, i = n * jt, a = r, o = n * jt + n, s = -a, c = o;
	e.moveTo(r, i), e.lineTo(a, o), e.lineTo(s, c), e.lineTo(kt * r - At * i, At * r + kt * i), e.lineTo(kt * a - At * o, At * a + kt * o), e.lineTo(kt * s - At * c, At * s + kt * c), e.lineTo(kt * r + At * i, kt * i - At * r), e.lineTo(kt * a + At * o, kt * o - At * a), e.lineTo(kt * s + At * c, kt * c - At * s), e.closePath();
} };
function Pt(e, t) {
	let n = null, r = rt(i);
	e = typeof e == "function" ? e : R(e || gt), t = typeof t == "function" ? t : R(t === void 0 ? 64 : +t);
	function i() {
		let i;
		if (n ||= i = r(), e.apply(this, arguments).draw(n, +t.apply(this, arguments)), i) return n = null, i + "" || null;
	}
	return i.type = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : R(t), i) : e;
	}, i.size = function(e) {
		return arguments.length ? (t = typeof e == "function" ? e : R(+e), i) : t;
	}, i.context = function(e) {
		return arguments.length ? (n = e ?? null, i) : n;
	}, i;
}
function Ft() {}
function It(e, t, n) {
	e._context.bezierCurveTo((2 * e._x0 + e._x1) / 3, (2 * e._y0 + e._y1) / 3, (e._x0 + 2 * e._x1) / 3, (e._y0 + 2 * e._y1) / 3, (e._x0 + 4 * e._x1 + t) / 6, (e._y0 + 4 * e._y1 + n) / 6);
}
function Lt(e) {
	this._context = e;
}
Lt.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._y0 = this._y1 = NaN, this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 3: It(this, this._x1, this._y1);
			case 2: this._context.lineTo(this._x1, this._y1);
		}
		(this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
				break;
			case 1:
				this._point = 2;
				break;
			case 2: this._point = 3, this._context.lineTo((5 * this._x0 + this._x1) / 6, (5 * this._y0 + this._y1) / 6);
			default: It(this, e, t);
		}
		this._x0 = this._x1, this._x1 = e, this._y0 = this._y1, this._y1 = t;
	}
};
function Rt(e) {
	return new Lt(e);
}
function zt(e) {
	this._context = e;
}
zt.prototype = {
	areaStart: Ft,
	areaEnd: Ft,
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._x3 = this._x4 = this._y0 = this._y1 = this._y2 = this._y3 = this._y4 = NaN, this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 1:
				this._context.moveTo(this._x2, this._y2), this._context.closePath();
				break;
			case 2:
				this._context.moveTo((this._x2 + 2 * this._x3) / 3, (this._y2 + 2 * this._y3) / 3), this._context.lineTo((this._x3 + 2 * this._x2) / 3, (this._y3 + 2 * this._y2) / 3), this._context.closePath();
				break;
			case 3: this.point(this._x2, this._y2), this.point(this._x3, this._y3), this.point(this._x4, this._y4);
		}
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._x2 = e, this._y2 = t;
				break;
			case 1:
				this._point = 2, this._x3 = e, this._y3 = t;
				break;
			case 2:
				this._point = 3, this._x4 = e, this._y4 = t, this._context.moveTo((this._x0 + 4 * this._x1 + e) / 6, (this._y0 + 4 * this._y1 + t) / 6);
				break;
			default: It(this, e, t);
		}
		this._x0 = this._x1, this._x1 = e, this._y0 = this._y1, this._y1 = t;
	}
};
function Bt(e) {
	return new zt(e);
}
function Vt(e) {
	this._context = e;
}
Vt.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._y0 = this._y1 = NaN, this._point = 0;
	},
	lineEnd: function() {
		(this._line || this._line !== 0 && this._point === 3) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1;
				break;
			case 1:
				this._point = 2;
				break;
			case 2:
				this._point = 3;
				var n = (this._x0 + 4 * this._x1 + e) / 6, r = (this._y0 + 4 * this._y1 + t) / 6;
				this._line ? this._context.lineTo(n, r) : this._context.moveTo(n, r);
				break;
			case 3: this._point = 4;
			default: It(this, e, t);
		}
		this._x0 = this._x1, this._x1 = e, this._y0 = this._y1, this._y1 = t;
	}
};
function Ht(e) {
	return new Vt(e);
}
function Ut(e, t) {
	this._basis = new Lt(e), this._beta = t;
}
Ut.prototype = {
	lineStart: function() {
		this._x = [], this._y = [], this._basis.lineStart();
	},
	lineEnd: function() {
		var e = this._x, t = this._y, n = e.length - 1;
		if (n > 0) for (var r = e[0], i = t[0], a = e[n] - r, o = t[n] - i, s = -1, c; ++s <= n;) c = s / n, this._basis.point(this._beta * e[s] + (1 - this._beta) * (r + c * a), this._beta * t[s] + (1 - this._beta) * (i + c * o));
		this._x = this._y = null, this._basis.lineEnd();
	},
	point: function(e, t) {
		this._x.push(+e), this._y.push(+t);
	}
}, (function e(t) {
	function n(e) {
		return t === 1 ? new Lt(e) : new Ut(e, t);
	}
	return n.beta = function(t) {
		return e(+t);
	}, n;
})(.85);
function Wt(e, t, n) {
	e._context.bezierCurveTo(e._x1 + e._k * (e._x2 - e._x0), e._y1 + e._k * (e._y2 - e._y0), e._x2 + e._k * (e._x1 - t), e._y2 + e._k * (e._y1 - n), e._x2, e._y2);
}
function Gt(e, t) {
	this._context = e, this._k = (1 - t) / 6;
}
Gt.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._y0 = this._y1 = this._y2 = NaN, this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 2:
				this._context.lineTo(this._x2, this._y2);
				break;
			case 3: Wt(this, this._x1, this._y1);
		}
		(this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
				break;
			case 1:
				this._point = 2, this._x1 = e, this._y1 = t;
				break;
			case 2: this._point = 3;
			default: Wt(this, e, t);
		}
		this._x0 = this._x1, this._x1 = this._x2, this._x2 = e, this._y0 = this._y1, this._y1 = this._y2, this._y2 = t;
	}
}, (function e(t) {
	function n(e) {
		return new Gt(e, t);
	}
	return n.tension = function(t) {
		return e(+t);
	}, n;
})(0);
function z(e, t) {
	this._context = e, this._k = (1 - t) / 6;
}
z.prototype = {
	areaStart: Ft,
	areaEnd: Ft,
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._x3 = this._x4 = this._x5 = this._y0 = this._y1 = this._y2 = this._y3 = this._y4 = this._y5 = NaN, this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 1:
				this._context.moveTo(this._x3, this._y3), this._context.closePath();
				break;
			case 2:
				this._context.lineTo(this._x3, this._y3), this._context.closePath();
				break;
			case 3: this.point(this._x3, this._y3), this.point(this._x4, this._y4), this.point(this._x5, this._y5);
		}
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._x3 = e, this._y3 = t;
				break;
			case 1:
				this._point = 2, this._context.moveTo(this._x4 = e, this._y4 = t);
				break;
			case 2:
				this._point = 3, this._x5 = e, this._y5 = t;
				break;
			default: Wt(this, e, t);
		}
		this._x0 = this._x1, this._x1 = this._x2, this._x2 = e, this._y0 = this._y1, this._y1 = this._y2, this._y2 = t;
	}
}, (function e(t) {
	function n(e) {
		return new z(e, t);
	}
	return n.tension = function(t) {
		return e(+t);
	}, n;
})(0);
function Kt(e, t) {
	this._context = e, this._k = (1 - t) / 6;
}
Kt.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._y0 = this._y1 = this._y2 = NaN, this._point = 0;
	},
	lineEnd: function() {
		(this._line || this._line !== 0 && this._point === 3) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1;
				break;
			case 1:
				this._point = 2;
				break;
			case 2:
				this._point = 3, this._line ? this._context.lineTo(this._x2, this._y2) : this._context.moveTo(this._x2, this._y2);
				break;
			case 3: this._point = 4;
			default: Wt(this, e, t);
		}
		this._x0 = this._x1, this._x1 = this._x2, this._x2 = e, this._y0 = this._y1, this._y1 = this._y2, this._y2 = t;
	}
}, (function e(t) {
	function n(e) {
		return new Kt(e, t);
	}
	return n.tension = function(t) {
		return e(+t);
	}, n;
})(0);
function qt(e, t, n) {
	var r = e._x1, i = e._y1, a = e._x2, o = e._y2;
	if (e._l01_a > et) {
		var s = 2 * e._l01_2a + 3 * e._l01_a * e._l12_a + e._l12_2a, c = 3 * e._l01_a * (e._l01_a + e._l12_a);
		r = (r * s - e._x0 * e._l12_2a + e._x2 * e._l01_2a) / c, i = (i * s - e._y0 * e._l12_2a + e._y2 * e._l01_2a) / c;
	}
	if (e._l23_a > et) {
		var l = 2 * e._l23_2a + 3 * e._l23_a * e._l12_a + e._l12_2a, u = 3 * e._l23_a * (e._l23_a + e._l12_a);
		a = (a * l + e._x1 * e._l23_2a - t * e._l12_2a) / u, o = (o * l + e._y1 * e._l23_2a - n * e._l12_2a) / u;
	}
	e._context.bezierCurveTo(r, i, a, o, e._x2, e._y2);
}
function Jt(e, t) {
	this._context = e, this._alpha = t;
}
Jt.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._y0 = this._y1 = this._y2 = NaN, this._l01_a = this._l12_a = this._l23_a = this._l01_2a = this._l12_2a = this._l23_2a = this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 2:
				this._context.lineTo(this._x2, this._y2);
				break;
			case 3: this.point(this._x2, this._y2);
		}
		(this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		if (e = +e, t = +t, this._point) {
			var n = this._x2 - e, r = this._y2 - t;
			this._l23_a = Math.sqrt(this._l23_2a = (n * n + r * r) ** +this._alpha);
		}
		switch (this._point) {
			case 0:
				this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
				break;
			case 1:
				this._point = 2;
				break;
			case 2: this._point = 3;
			default: qt(this, e, t);
		}
		this._l01_a = this._l12_a, this._l12_a = this._l23_a, this._l01_2a = this._l12_2a, this._l12_2a = this._l23_2a, this._x0 = this._x1, this._x1 = this._x2, this._x2 = e, this._y0 = this._y1, this._y1 = this._y2, this._y2 = t;
	}
}, (function e(t) {
	function n(e) {
		return t ? new Jt(e, t) : new Gt(e, 0);
	}
	return n.alpha = function(t) {
		return e(+t);
	}, n;
})(.5);
function Yt(e, t) {
	this._context = e, this._alpha = t;
}
Yt.prototype = {
	areaStart: Ft,
	areaEnd: Ft,
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._x3 = this._x4 = this._x5 = this._y0 = this._y1 = this._y2 = this._y3 = this._y4 = this._y5 = NaN, this._l01_a = this._l12_a = this._l23_a = this._l01_2a = this._l12_2a = this._l23_2a = this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 1:
				this._context.moveTo(this._x3, this._y3), this._context.closePath();
				break;
			case 2:
				this._context.lineTo(this._x3, this._y3), this._context.closePath();
				break;
			case 3: this.point(this._x3, this._y3), this.point(this._x4, this._y4), this.point(this._x5, this._y5);
		}
	},
	point: function(e, t) {
		if (e = +e, t = +t, this._point) {
			var n = this._x2 - e, r = this._y2 - t;
			this._l23_a = Math.sqrt(this._l23_2a = (n * n + r * r) ** +this._alpha);
		}
		switch (this._point) {
			case 0:
				this._point = 1, this._x3 = e, this._y3 = t;
				break;
			case 1:
				this._point = 2, this._context.moveTo(this._x4 = e, this._y4 = t);
				break;
			case 2:
				this._point = 3, this._x5 = e, this._y5 = t;
				break;
			default: qt(this, e, t);
		}
		this._l01_a = this._l12_a, this._l12_a = this._l23_a, this._l01_2a = this._l12_2a, this._l12_2a = this._l23_2a, this._x0 = this._x1, this._x1 = this._x2, this._x2 = e, this._y0 = this._y1, this._y1 = this._y2, this._y2 = t;
	}
}, (function e(t) {
	function n(e) {
		return t ? new Yt(e, t) : new z(e, 0);
	}
	return n.alpha = function(t) {
		return e(+t);
	}, n;
})(.5);
function Xt(e, t) {
	this._context = e, this._alpha = t;
}
Xt.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._x2 = this._y0 = this._y1 = this._y2 = NaN, this._l01_a = this._l12_a = this._l23_a = this._l01_2a = this._l12_2a = this._l23_2a = this._point = 0;
	},
	lineEnd: function() {
		(this._line || this._line !== 0 && this._point === 3) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		if (e = +e, t = +t, this._point) {
			var n = this._x2 - e, r = this._y2 - t;
			this._l23_a = Math.sqrt(this._l23_2a = (n * n + r * r) ** +this._alpha);
		}
		switch (this._point) {
			case 0:
				this._point = 1;
				break;
			case 1:
				this._point = 2;
				break;
			case 2:
				this._point = 3, this._line ? this._context.lineTo(this._x2, this._y2) : this._context.moveTo(this._x2, this._y2);
				break;
			case 3: this._point = 4;
			default: qt(this, e, t);
		}
		this._l01_a = this._l12_a, this._l12_a = this._l23_a, this._l01_2a = this._l12_2a, this._l12_2a = this._l23_2a, this._x0 = this._x1, this._x1 = this._x2, this._x2 = e, this._y0 = this._y1, this._y1 = this._y2, this._y2 = t;
	}
}, (function e(t) {
	function n(e) {
		return t ? new Xt(e, t) : new Kt(e, 0);
	}
	return n.alpha = function(t) {
		return e(+t);
	}, n;
})(.5);
function Zt(e) {
	this._context = e;
}
Zt.prototype = {
	areaStart: Ft,
	areaEnd: Ft,
	lineStart: function() {
		this._point = 0;
	},
	lineEnd: function() {
		this._point && this._context.closePath();
	},
	point: function(e, t) {
		e = +e, t = +t, this._point ? this._context.lineTo(e, t) : (this._point = 1, this._context.moveTo(e, t));
	}
};
function Qt(e) {
	return new Zt(e);
}
function $t(e) {
	return e < 0 ? -1 : 1;
}
function en(e, t, n) {
	var r = e._x1 - e._x0, i = t - e._x1, a = (e._y1 - e._y0) / (r || i < 0 && -0), o = (n - e._y1) / (i || r < 0 && -0), s = (a * i + o * r) / (r + i);
	return ($t(a) + $t(o)) * Math.min(Math.abs(a), Math.abs(o), .5 * Math.abs(s)) || 0;
}
function tn(e, t) {
	var n = e._x1 - e._x0;
	return n ? (3 * (e._y1 - e._y0) / n - t) / 2 : t;
}
function nn(e, t, n) {
	var r = e._x0, i = e._y0, a = e._x1, o = e._y1, s = (a - r) / 3;
	e._context.bezierCurveTo(r + s, i + s * t, a - s, o - s * n, a, o);
}
function rn(e) {
	this._context = e;
}
rn.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x0 = this._x1 = this._y0 = this._y1 = this._t0 = NaN, this._point = 0;
	},
	lineEnd: function() {
		switch (this._point) {
			case 2:
				this._context.lineTo(this._x1, this._y1);
				break;
			case 3: nn(this, this._t0, tn(this, this._t0));
		}
		(this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line = 1 - this._line;
	},
	point: function(e, t) {
		var n = NaN;
		if (e = +e, t = +t, e !== this._x1 || t !== this._y1) {
			switch (this._point) {
				case 0:
					this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
					break;
				case 1:
					this._point = 2;
					break;
				case 2:
					this._point = 3, nn(this, tn(this, n = en(this, e, t)), n);
					break;
				default: nn(this, this._t0, n = en(this, e, t));
			}
			this._x0 = this._x1, this._x1 = e, this._y0 = this._y1, this._y1 = t, this._t0 = n;
		}
	}
};
function an(e) {
	this._context = new on(e);
}
(an.prototype = Object.create(rn.prototype)).point = function(e, t) {
	rn.prototype.point.call(this, t, e);
};
function on(e) {
	this._context = e;
}
on.prototype = {
	moveTo: function(e, t) {
		this._context.moveTo(t, e);
	},
	closePath: function() {
		this._context.closePath();
	},
	lineTo: function(e, t) {
		this._context.lineTo(t, e);
	},
	bezierCurveTo: function(e, t, n, r, i, a) {
		this._context.bezierCurveTo(t, e, r, n, a, i);
	}
};
function sn(e) {
	return new rn(e);
}
function cn(e) {
	return new an(e);
}
function ln(e) {
	this._context = e;
}
ln.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x = [], this._y = [];
	},
	lineEnd: function() {
		var e = this._x, t = this._y, n = e.length;
		if (n) {
			if (this._line ? this._context.lineTo(e[0], t[0]) : this._context.moveTo(e[0], t[0]), n === 2) this._context.lineTo(e[1], t[1]);
			else for (var r = un(e), i = un(t), a = 0, o = 1; o < n; ++a, ++o) this._context.bezierCurveTo(r[0][a], i[0][a], r[1][a], i[1][a], e[o], t[o]);
		}
		(this._line || this._line !== 0 && n === 1) && this._context.closePath(), this._line = 1 - this._line, this._x = this._y = null;
	},
	point: function(e, t) {
		this._x.push(+e), this._y.push(+t);
	}
};
function un(e) {
	var t, n = e.length - 1, r, i = Array(n), a = Array(n), o = Array(n);
	for (i[0] = 0, a[0] = 2, o[0] = e[0] + 2 * e[1], t = 1; t < n - 1; ++t) i[t] = 1, a[t] = 4, o[t] = 4 * e[t] + 2 * e[t + 1];
	for (i[n - 1] = 2, a[n - 1] = 7, o[n - 1] = 8 * e[n - 1] + e[n], t = 1; t < n; ++t) r = i[t] / a[t - 1], a[t] -= r, o[t] -= r * o[t - 1];
	for (i[n - 1] = o[n - 1] / a[n - 1], t = n - 2; t >= 0; --t) i[t] = (o[t] - i[t + 1]) / a[t];
	for (a[n - 1] = (e[n] + i[n - 1]) / 2, t = 0; t < n - 1; ++t) a[t] = 2 * e[t + 1] - i[t + 1];
	return [i, a];
}
function dn(e) {
	return new ln(e);
}
function fn(e, t) {
	this._context = e, this._t = t;
}
fn.prototype = {
	areaStart: function() {
		this._line = 0;
	},
	areaEnd: function() {
		this._line = NaN;
	},
	lineStart: function() {
		this._x = this._y = NaN, this._point = 0;
	},
	lineEnd: function() {
		0 < this._t && this._t < 1 && this._point === 2 && this._context.lineTo(this._x, this._y), (this._line || this._line !== 0 && this._point === 1) && this._context.closePath(), this._line >= 0 && (this._t = 1 - this._t, this._line = 1 - this._line);
	},
	point: function(e, t) {
		switch (e = +e, t = +t, this._point) {
			case 0:
				this._point = 1, this._line ? this._context.lineTo(e, t) : this._context.moveTo(e, t);
				break;
			case 1: this._point = 2;
			default: if (this._t <= 0) this._context.lineTo(this._x, t), this._context.lineTo(e, t);
			else {
				var n = this._x * (1 - this._t) + e * this._t;
				this._context.lineTo(n, this._y), this._context.lineTo(n, t);
			}
		}
		this._x = e, this._y = t;
	}
};
function pn(e) {
	return new fn(e, .5);
}
function mn(e) {
	return new fn(e, 0);
}
function hn(e) {
	return new fn(e, 1);
}
function gn(e, t) {
	if ((o = e.length) > 1) for (var n = 1, r, i, a = e[t[0]], o, s = a.length; n < o; ++n) for (i = a, a = e[t[n]], r = 0; r < s; ++r) a[r][1] += a[r][0] = isNaN(i[r][1]) ? i[r][0] : i[r][1];
}
function _n(e) {
	for (var t = e.length, n = Array(t); --t >= 0;) n[t] = t;
	return n;
}
function vn(e, t) {
	return e[t];
}
function yn(e) {
	let t = [];
	return t.key = e, t;
}
function bn() {
	var e = R([]), t = _n, n = gn, r = vn;
	function i(i) {
		var a = Array.from(e.apply(this, arguments), yn), o, s = a.length, c = -1, l;
		for (let e of i) for (o = 0, ++c; o < s; ++o) (a[o][c] = [0, +r(e, a[o].key, c, i)]).data = e;
		for (o = 0, l = it(t(a)); o < s; ++o) a[l[o]].index = o;
		return n(a, l), a;
	}
	return i.keys = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : R(Array.from(t)), i) : e;
	}, i.value = function(e) {
		return arguments.length ? (r = typeof e == "function" ? e : R(+e), i) : r;
	}, i.order = function(e) {
		return arguments.length ? (t = e == null ? _n : typeof e == "function" ? e : R(Array.from(e)), i) : t;
	}, i.offset = function(e) {
		return arguments.length ? (n = e ?? gn, i) : n;
	}, i;
}
function xn(e, t) {
	if ((r = e.length) > 0) {
		for (var n, r, i = 0, a = e[0].length, o; i < a; ++i) {
			for (o = n = 0; n < r; ++n) o += e[n][i][1] || 0;
			if (o) for (n = 0; n < r; ++n) e[n][i][1] /= o;
		}
		gn(e, t);
	}
}
function Sn(e, t) {
	if ((i = e.length) > 0) {
		for (var n = 0, r = e[t[0]], i, a = r.length; n < a; ++n) {
			for (var o = 0, s = 0; o < i; ++o) s += e[o][n][1] || 0;
			r[n][1] += r[n][0] = -s / 2;
		}
		gn(e, t);
	}
}
function Cn(e, t) {
	if ((o = e.length) > 0 && (a = (i = e[t[0]]).length) > 0) {
		for (var n = 0, r = 1, i, a, o; r < a; ++r) {
			for (var s = 0, c = 0, l = 0; s < o; ++s) {
				for (var u = e[t[s]], d = u[r][1] || 0, f = (d - (u[r - 1][1] || 0)) / 2, p = 0; p < s; ++p) {
					var m = e[t[p]], h = m[r][1] || 0, g = m[r - 1][1] || 0;
					f += h - g;
				}
				c += d, l += f * d;
			}
			i[r - 1][1] += i[r - 1][0] = n, c && (n -= l / c);
		}
		i[r - 1][1] += i[r - 1][0] = n, gn(e, t);
	}
}
function wn(e, t) {
	return kn(e) || On(e, t) || En(e, t) || Tn();
}
function Tn() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function En(e, t) {
	if (e) {
		if (typeof e == "string") return Dn(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Dn(e, t) : void 0;
	}
}
function Dn(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function On(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function kn(e) {
	if (Array.isArray(e)) return e;
}
var An = S.useId ?? (() => wn(S.useState(() => Ce("uid-")), 1)[0]);
// node_modules/recharts/es6/util/useUniqueId.js
function jn(e, t) {
	var n = An();
	return t || (e ? `${e}-${n}` : n);
}
// node_modules/recharts/es6/theme/RechartsThemeContext.js
var Mn = /*#__PURE__*/ (0, S.createContext)(void 0);
Mn.Provider;
var Nn = () => (0, S.useContext)(Mn);
// node_modules/recharts/es6/theme/pageBackground.js
function Pn(e) {
	if (e != null) {
		if (e.pageBackground != null) return e.pageBackground;
		var t = e.chart?.backgroundColor;
		return typeof t == "string" ? t : void 0;
	}
}
// node_modules/recharts/es6/theme/themeFill.js
var Fn = ["fill", "active"];
function In(e, t) {
	if (e == null) return {};
	var n, r, i = Ln(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Ln(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function Rn(e) {
	return typeof e == "object" && e ? e : void 0;
}
function zn(e) {
	return Rn(e)?.color ?? (typeof e == "string" ? e : void 0);
}
function Bn(e) {
	return Rn(e.fill) == null && Rn(e.active?.fill) == null;
}
var Vn = /* @__PURE__ */ new WeakMap();
function Hn(e) {
	if (e != null) {
		if (Bn(e)) return e;
		var t = Vn.get(e);
		if (t != null) return t;
		var n = e.fill, r = e.active, i = In(e, Fn), a = zn(n);
		return a != null && (i.fill = a), r != null && (i.active = Hn(r)), Vn.set(e, i), i;
	}
}
function Un(e) {
	var t = Nn();
	return t == null ? void 0 : Rn(e(t)?.fill);
}
// node_modules/recharts/es6/fill/fillDefinitions.js
function Wn(e) {
	return `url(#${e})`;
}
function Gn(e) {
	return e == null || typeof e == "string" ? {
		color: e,
		fillObject: void 0
	} : {
		color: e.color,
		fillObject: e
	};
}
function Kn(e) {
	var t = e.id, n = e.fillObject, r = e.color, i = e.bounds, a = n.definition;
	return /*#__PURE__*/ S.createElement(a, {
		id: t,
		color: r,
		bounds: i
	});
}
var qn = /* @__PURE__ */ new WeakMap();
function Jn(e) {
	return typeof e == "function" || typeof e == "object" && !!e && "$$typeof" in e;
}
function Yn(e) {
	if (typeof e != "object" || !e || !("fill" in e)) return {
		color: void 0,
		fillObject: void 0
	};
	var t = e.fill;
	if (typeof t == "string") return {
		color: t,
		fillObject: void 0
	};
	if (typeof t != "object" || !t) return {
		color: void 0,
		fillObject: void 0
	};
	var n = qn.get(t);
	if (n != null) return {
		color: n.color,
		fillObject: n
	};
	var r = "definition" in t ? t.definition : void 0;
	if (!Jn(r)) return {
		color: void 0,
		fillObject: void 0
	};
	var i = "color" in t && typeof t.color == "string" ? t.color : void 0, a = {
		color: i,
		definition: r
	};
	return qn.set(t, a), {
		color: i,
		fillObject: a
	};
}
function Xn(e, t, n, r) {
	var i = jn(n), a = Gn(e), o = a.color, s = a.fillObject, c = o ?? t;
	if (s == null) return {
		paint: c,
		color: c,
		definition: null,
		renderDefinition: () => null
	};
	var l = (e) => /*#__PURE__*/ S.createElement(Kn, {
		id: i,
		fillObject: s,
		color: c,
		bounds: e
	});
	return {
		paint: Wn(i),
		color: c,
		definition: l(r),
		renderDefinition: l
	};
}
function Zn(e, t) {
	var n = jn(t), r = (e ?? []).map((e, t) => typeof e == "string" ? e : Wn(`${n}-${t}`));
	return e == null || e.every((e) => typeof e == "string") ? {
		paints: r,
		definitions: null
	} : {
		paints: r,
		definitions: e.map((e, t) => {
			var r = Gn(e), i = r.color, a = r.fillObject;
			return a == null ? null : /*#__PURE__*/ S.createElement(Kn, {
				key: t,
				id: `${n}-${t}`,
				fillObject: a,
				color: i
			});
		})
	};
}
function Qn(e, t) {
	if (typeof e == "number" && typeof t == "number" && e > 0 && t > 0) return {
		width: e,
		height: t
	};
}
function $n(e) {
	var t = e.fill, n = e.bounds, r = e.children, i = jn("recharts-shape-fill");
	return /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement("defs", null, /*#__PURE__*/ S.createElement(Kn, {
		id: i,
		fillObject: t,
		color: t.color,
		bounds: n
	})), r(Wn(i)));
}
// node_modules/recharts/es6/shape/Symbols.js
var er = [
	"type",
	"size",
	"sizeType"
];
function tr() {
	return tr = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, tr.apply(null, arguments);
}
function nr(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function rr(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? nr(Object(n), !0).forEach(function(t) {
			ir(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : nr(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function ir(e, t, n) {
	return (t = ar(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function ar(e) {
	var t = or(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function or(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function sr(e, t) {
	if (e == null) return {};
	var n, r, i = cr(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function cr(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var lr = {
	symbolCircle: gt,
	symbolCross: _t,
	symbolDiamond: bt,
	symbolSquare: xt,
	symbolStar: Et,
	symbolTriangle: Ot,
	symbolWye: Nt
}, ur = Math.PI / 180, dr = (e) => lr[`symbol${ke(e)}`] || gt, fr = (e, t, n) => {
	if (t === "area") return e;
	switch (n) {
		case "cross": return 5 * e * e / 9;
		case "diamond": return .5 * e * e / Math.sqrt(3);
		case "square": return e * e;
		case "star":
			var r = 18 * ur;
			return 1.25 * e * e * (Math.tan(r) - Math.tan(r * 2) * Math.tan(r) ** 2);
		case "triangle": return Math.sqrt(3) * e * e / 4;
		case "wye": return (21 - 10 * Math.sqrt(3)) * e * e / 8;
		default: return Math.PI * e * e / 4;
	}
}, pr = (e, t) => {
	lr[`symbol${ke(e)}`] = t;
}, mr = (e) => {
	var t = e.type, n = t === void 0 ? "circle" : t, r = e.size, i = r === void 0 ? 64 : r, a = e.sizeType, o = a === void 0 ? "area" : a, s = rr(rr({}, sr(e, er)), {}, {
		type: n,
		size: i,
		sizeType: o
	}), c = "circle";
	typeof n == "string" && (c = n);
	var l = () => {
		var e = dr(c), t = Pt().type(e).size(fr(i, o, c))();
		if (t !== null) return t;
	}, u = s.className, d = s.cx, f = s.cy, p = O(s);
	return L(d) && L(f) && L(i) ? /*#__PURE__*/ S.createElement("path", tr({}, p, {
		className: y("recharts-symbols", u),
		transform: `translate(${d}, ${f})`,
		d: l()
	})) : null;
};
function hr(e, t) {
	var n = e ?? 64, r = t === "diameter" ? n : Math.sqrt(n);
	return Qn(r, r);
}
var gr = (e) => {
	var t = e.fill;
	return typeof t == "object" && t ? /*#__PURE__*/ S.createElement($n, {
		fill: t,
		bounds: hr(e.size, e.sizeType)
	}, (t) => /*#__PURE__*/ S.createElement(mr, tr({}, e, { fill: t }))) : /*#__PURE__*/ S.createElement(mr, tr({}, e, { fill: t }));
};
gr.registerSymbol = pr;
// node_modules/recharts/es6/util/types.js
var _r = (e) => "radius" in e && "startAngle" in e && "endAngle" in e, vr = (e, t) => {
	if (!e || typeof e == "function" || typeof e == "boolean") return null;
	var n = e;
	if (/*#__PURE__*/ (0, S.isValidElement)(e) && (n = e.props), typeof n != "object" && typeof n != "function") return null;
	var r = {};
	return Object.keys(n).forEach((e) => {
		x(e) && typeof n[e] == "function" && (r[e] = t || ((t) => n[e](n, t)));
	}), r;
}, yr = (e, t, n) => (r) => (e(t, n, r), null), br = (e, t, n) => {
	if (e === null || typeof e != "object" && typeof e != "function") return null;
	var r = null;
	return Object.keys(e).forEach((i) => {
		var a = e[i];
		x(i) && typeof a == "function" && (r ||= {}, r[i] = yr(a, t, n));
	}), r;
};
// node_modules/recharts/es6/util/resolveDefaultProps.js
function xr(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Sr(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? xr(Object(n), !0).forEach(function(t) {
			Cr(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : xr(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Cr(e, t, n) {
	return (t = wr(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function wr(e) {
	var t = Tr(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Tr(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function Er(e, t) {
	var n = Sr({}, e), r = t;
	return Object.keys(t).reduce((e, t) => (e[t] === void 0 && r[t] !== void 0 && (e[t] = r[t]), e), n);
}
function Dr(e, t) {
	var n = Sr({}, e);
	return Object.keys(t).forEach((e) => {
		var r = t[e];
		n[e] === void 0 && r !== void 0 && (n[e] = r);
	}), n;
}
// node_modules/recharts/es6/theme/useBackwardsCompatibleTheme.js
var Or = (e, t, n) => {
	var r = Nn();
	if (r == null) return n == null ? t : Dr(t, n);
	var i = e(r);
	return i == null ? t : Dr(t, i);
};
// node_modules/es-toolkit/dist/array/uniqBy.mjs
function kr(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let r = 0; r < e.length; r++) {
		let i = e[r], a = t(i, r, e);
		n.has(a) || n.set(a, i);
	}
	return Array.from(n.values());
}
// node_modules/es-toolkit/dist/function/ary.mjs
function Ar(e, t) {
	return function(...n) {
		return e.apply(this, n.slice(0, t));
	};
}
// node_modules/es-toolkit/dist/function/identity.mjs
function jr(e) {
	return e;
}
// node_modules/es-toolkit/dist/predicate/isLength.mjs
function Mr(e) {
	return Number.isSafeInteger(e) && e >= 0;
}
// node_modules/es-toolkit/dist/compat/predicate/isArrayLike.mjs
function Nr(e) {
	return e != null && typeof e != "function" && Mr(e.length);
}
// node_modules/es-toolkit/dist/compat/object/property.mjs
function Pr(e) {
	return function(t) {
		return he(t, e);
	};
}
// node_modules/es-toolkit/dist/predicate/isPrimitive.mjs
function Fr(e) {
	return e == null || typeof e != "object" && typeof e != "function";
}
// node_modules/es-toolkit/dist/compat/_internal/getTag.mjs
function Ir(e) {
	return e == null ? e === void 0 ? "[object Undefined]" : "[object Null]" : Object.prototype.toString.call(e);
}
// node_modules/es-toolkit/dist/compat/_internal/tags.mjs
var Lr = "[object RegExp]", Rr = "[object String]", zr = "[object Number]", Br = "[object Boolean]", Vr = "[object Arguments]", Hr = "[object Symbol]", Ur = "[object Date]", Wr = "[object Map]", Gr = "[object Set]", Kr = "[object Array]", qr = "[object Function]", Jr = "[object ArrayBuffer]", Yr = "[object Object]", Xr = "[object Error]", Zr = "[object DataView]", Qr = "[object Uint8Array]", $r = "[object Uint8ClampedArray]", ei = "[object Uint16Array]", ti = "[object Uint32Array]", ni = "[object BigUint64Array]", ri = "[object Int8Array]", ii = "[object Int16Array]", ai = "[object Int32Array]", oi = "[object BigInt64Array]", si = "[object Float32Array]", ci = "[object Float64Array]";
// node_modules/es-toolkit/dist/compat/util/eq.mjs
function li(e, t) {
	return e === t || Number.isNaN(e) && Number.isNaN(t);
}
// node_modules/es-toolkit/dist/compat/predicate/isObject.mjs
function ui(e) {
	return e !== null && (typeof e == "object" || typeof e == "function");
}
// node_modules/es-toolkit/dist/compat/predicate/isMatchWith.mjs
function di(e, t, n) {
	return typeof n == "function" ? fi(e, t, function e(t, r, i, a, o, s) {
		let c = n(t, r, i, a, o, s);
		return c === void 0 ? fi(t, r, e, s, !1) : !!c;
	}, /* @__PURE__ */ new Map(), !0) : di(e, t, () => void 0);
}
function fi(e, t, n, r, i = !1) {
	if (t === e) return !0;
	switch (typeof t) {
		case "object": return pi(e, t, n, r, i);
		case "function": return Object.keys(t).length > 0 ? fi(e, Object.assign({}, t), n, r, i) : li(e, t);
		default: return ui(e) && i ? typeof t != "string" || t === "" : li(e, t);
	}
}
function pi(e, t, n, r, i = !1) {
	if (t == null) return !0;
	if (Array.isArray(t)) return hi(e, t, n, r);
	if (t instanceof Map) return mi(e, t, n, r);
	if (t instanceof Set) return gi(e, t, n, r);
	let a = Object.keys(t);
	if (e == null) return i && a.length === 0;
	if (i) Fr(e) && (e = Object(e));
	else {
		if (Ir(t) === "[object Error]") return Ir(e) === "[object Error]" && e.name === t.name && e.message === t.message;
		let n = Ir(e);
		if (n !== "[object Object]" && n !== "[object Arguments]") return !1;
	}
	if (a.length === 0) return !0;
	if (r?.has(t)) return r.get(t) === e;
	r?.set(t, e);
	try {
		for (let i = 0; i < a.length; i++) {
			let o = a[i];
			if (!(o in e) || t[o] === void 0 && e[o] !== void 0 || t[o] === null && e[o] !== null || !n(e[o], t[o], o, e, t, r)) return !1;
		}
		return !0;
	} finally {
		r?.delete(t);
	}
}
function mi(e, t, n, r) {
	if (t.size === 0) return !0;
	if (!(e instanceof Map)) return !1;
	for (let [i, a] of t.entries()) if (n(e.get(i), a, i, e, t, r) === !1) return !1;
	return !0;
}
function hi(e, t, n, r) {
	if (t.length === 0) return !0;
	if (!Array.isArray(e)) return !1;
	let i = /* @__PURE__ */ new Set();
	for (let a = 0; a < t.length; a++) {
		let o = t[a], s = !1;
		for (let c = 0; c < e.length; c++) {
			if (i.has(c)) continue;
			let l = e[c], u = !1;
			if (n(l, o, a, e, t, r) && (u = !0), u) {
				i.add(c), s = !0;
				break;
			}
		}
		if (!s) return !1;
	}
	return !0;
}
function gi(e, t, n, r) {
	return t.size === 0 || e instanceof Set && hi([...e], [...t], n, r);
}
// node_modules/es-toolkit/dist/compat/predicate/isMatch.mjs
function _i(e, t) {
	return di(e, t, () => void 0);
}
// node_modules/es-toolkit/dist/compat/_internal/getSymbols.mjs
function vi(e) {
	return Object.getOwnPropertySymbols(e).filter((t) => Object.prototype.propertyIsEnumerable.call(e, t));
}
// node_modules/es-toolkit/dist/_internal/globalThis.mjs
var yi = typeof globalThis == "object" && globalThis || typeof window == "object" && window || typeof self == "object" && self || typeof global == "object" && global || (function() {
	return this;
})();
// node_modules/es-toolkit/dist/predicate/isBuffer.mjs
function bi(e) {
	return yi.Buffer !== void 0 && yi.Buffer.isBuffer(e);
}
// node_modules/es-toolkit/dist/compat/predicate/isBuffer.mjs
function xi(e) {
	return bi(e);
}
// node_modules/es-toolkit/dist/predicate/isTypedArray.mjs
function Si(e) {
	return ArrayBuffer.isView(e) && !(e instanceof DataView);
}
// node_modules/es-toolkit/dist/compat/predicate/isTypedArray.mjs
function Ci(e) {
	return Si(e);
}
// node_modules/es-toolkit/dist/compat/object/cloneDeepWith.mjs
function wi(e, t) {
	return Ti(e, void 0, e, /* @__PURE__ */ new Map(), t);
}
function Ti(e, t, n, r, i) {
	if (i != null) {
		let a = i(e, t, n, r);
		if (a !== void 0) return a;
	}
	if (Fr(e)) return e;
	if (r.has(e)) return r.get(e);
	if (Array.isArray(e)) {
		let t = Array(e.length);
		r.set(e, t);
		for (let a = 0; a < e.length; a++) t[a] = Ti(e[a], a, n, r, i);
		return se(e, "index") && (t.index = e.index), se(e, "input") && (t.input = e.input), t;
	}
	if (e instanceof Date) return new Date(e.getTime());
	if (e instanceof RegExp) {
		let t = new RegExp(e.source, e.flags);
		return t.lastIndex = e.lastIndex, t;
	}
	if (e instanceof Map) {
		let t = /* @__PURE__ */ new Map();
		return r.set(e, t), e.forEach((e, a) => {
			t.set(a, Ti(e, a, n, r, i));
		}), t;
	}
	if (e instanceof Set) {
		let t = /* @__PURE__ */ new Set();
		return r.set(e, t), e.forEach((e) => {
			t.add(Ti(e, void 0, n, r, i));
		}), t;
	}
	if (xi(e)) return e.subarray();
	if (Ci(e)) {
		let t = new (Object.getPrototypeOf(e)).constructor(e.length);
		r.set(e, t);
		for (let a = 0; a < e.length; a++) t[a] = Ti(e[a], a, n, r, i);
		return t;
	}
	if (e instanceof ArrayBuffer || typeof SharedArrayBuffer < "u" && e instanceof SharedArrayBuffer) return e.slice(0);
	if (e instanceof DataView) {
		let t = new DataView(e.buffer.slice(0), e.byteOffset, e.byteLength);
		return r.set(e, t), Ei(t, e, n, r, i), t;
	}
	if (typeof File < "u" && e instanceof File) {
		let t = new File([e], e.name, { type: e.type });
		return r.set(e, t), Ei(t, e, n, r, i), t;
	}
	if (typeof Blob < "u" && e instanceof Blob) {
		let t = new Blob([e], { type: e.type });
		return r.set(e, t), Ei(t, e, n, r, i), t;
	}
	let a = Ir(e);
	if (a === "[object Error]") return e === n ? {} : e;
	switch (a) {
		case zr:
		case Rr:
		case Br: {
			let t = new e.constructor(e.valueOf());
			return r.set(e, t), Ei(t, e, n, r, i), t;
		}
		case Vr: {
			let t = {};
			return r.set(e, t), Ei(t, e, n, r, i), t.length = e.length, t[Symbol.iterator] = e[Symbol.iterator], t;
		}
	}
	if (typeof e == "object" && Di(a)) {
		let t = a === "[object Object]" && typeof e.constructor != "function" ? {} : Object.create(Object.getPrototypeOf(e));
		return r.set(e, t), Ei(t, e, n, r, i), t;
	}
	return e;
}
function Ei(e, t, n, r, i) {
	let a = [...Object.keys(t), ...vi(t)];
	for (let o = 0; o < a.length; o++) {
		let s = a[o], c = Object.getOwnPropertyDescriptor(e, s);
		(c == null || c.writable) && (e[s] = Ti(t[s], s, n, r, i));
	}
}
function Di(e) {
	switch (e) {
		case Vr:
		case Kr:
		case Jr:
		case Zr:
		case Br:
		case Ur:
		case si:
		case ci:
		case ri:
		case ii:
		case ai:
		case Wr:
		case zr:
		case Yr:
		case Lr:
		case Gr:
		case Rr:
		case Hr:
		case Qr:
		case $r:
		case ei:
		case ti: return !0;
		default: return !1;
	}
}
// node_modules/es-toolkit/dist/compat/object/cloneDeep.mjs
function Oi(e) {
	return wi(e);
}
// node_modules/es-toolkit/dist/compat/predicate/matches.mjs
function ki(e) {
	return e = Oi(e), (t) => _i(t, e);
}
// node_modules/es-toolkit/dist/compat/_internal/isIndex.mjs
var Ai = /^(?:0|[1-9]\d*)$/;
function ji(e, t = 2 ** 53 - 1) {
	switch (typeof e) {
		case "number": return Number.isInteger(e) && e >= 0 && e < t;
		case "symbol": return !1;
		case "string": return Ai.test(e);
	}
}
// node_modules/es-toolkit/dist/compat/predicate/isArguments.mjs
function Mi(e) {
	return typeof e == "object" && !!e && Ir(e) === "[object Arguments]";
}
// node_modules/es-toolkit/dist/compat/object/has.mjs
function Ni(e, t) {
	let n;
	if (n = Array.isArray(t) ? t : typeof t == "string" && le(t) && !(t in Object(e)) ? me(t) : [t], n.length === 0) return !1;
	let r = e;
	for (let e = 0; e < n.length; e++) {
		let t = ue(n[e]);
		if ((r == null || !se(r, t)) && !((Array.isArray(r) || Mi(r)) && ji(t) && Number(t) < r.length)) return !1;
		r = r[t];
	}
	return !0;
}
// node_modules/es-toolkit/dist/compat/predicate/matchesProperty.mjs
function Pi(e, t) {
	switch (typeof e) {
		case "object":
			Object.is(e?.valueOf(), -0) && (e = "-0");
			break;
		case "number": e = ue(e);
	}
	return t = Oi(t), function(n) {
		let r = he(n, e);
		return r === void 0 ? Ni(n, e) : t === void 0 ? r === void 0 : _i(r, t);
	};
}
// node_modules/es-toolkit/dist/compat/util/iteratee.mjs
function Fi(e) {
	if (e == null) return jr;
	switch (typeof e) {
		case "function": return e;
		case "object": return Array.isArray(e) && e.length === 2 ? Pi(e[0], e[1]) : ki(e);
		default: return Pr(e);
	}
}
// node_modules/es-toolkit/dist/compat/_internal/normalizeZero.mjs
function Ii(e) {
	return e === 0 ? 0 : e;
}
// node_modules/es-toolkit/dist/compat/array/uniqBy.mjs
function Li(e, t = jr) {
	return Nr(e) ? kr(Array.from(e), Ar(Fi(t), 1)).map(Ii) : [];
}
// node_modules/recharts/es6/util/payload/getUniqPayload.js
function Ri(e, t, n) {
	return t === !0 ? Li(e, n) : typeof t == "function" ? Li(e, t) : e;
}
// node_modules/use-sync-external-store/cjs/use-sync-external-store-shim.production.js
var zi = /* @__PURE__ */ o(((e) => {
	var t = p();
	function n(e, t) {
		return e === t && (e !== 0 || 1 / e == 1 / t) || e !== e && t !== t;
	}
	var r = typeof Object.is == "function" ? Object.is : n, i = t.useState, a = t.useEffect, o = t.useLayoutEffect, s = t.useDebugValue;
	function c(e, t) {
		var n = t(), r = i({ inst: {
			value: n,
			getSnapshot: t
		} }), c = r[0].inst, u = r[1];
		return o(function() {
			c.value = n, c.getSnapshot = t, l(c) && u({ inst: c });
		}, [
			e,
			n,
			t
		]), a(function() {
			return l(c) && u({ inst: c }), e(function() {
				l(c) && u({ inst: c });
			});
		}, [e]), s(n), n;
	}
	function l(e) {
		var t = e.getSnapshot;
		e = e.value;
		try {
			var n = t();
			return !r(e, n);
		} catch {
			return !0;
		}
	}
	function u(e, t) {
		return t();
	}
	var d = typeof window > "u" || window.document === void 0 || window.document.createElement === void 0 ? u : c;
	e.useSyncExternalStore = t.useSyncExternalStore === void 0 ? d : t.useSyncExternalStore;
})), Bi = /* @__PURE__ */ o(((e, t) => {
	t.exports = zi();
})), Vi = /* @__PURE__ */ o(((e) => {
	var t = p(), n = Bi();
	function r(e, t) {
		return e === t && (e !== 0 || 1 / e == 1 / t) || e !== e && t !== t;
	}
	var i = typeof Object.is == "function" ? Object.is : r, a = n.useSyncExternalStore, o = t.useRef, s = t.useEffect, c = t.useMemo, l = t.useDebugValue;
	e.useSyncExternalStoreWithSelector = function(e, t, n, r, u) {
		var d = o(null);
		if (d.current === null) {
			var f = {
				hasValue: !1,
				value: null
			};
			d.current = f;
		} else f = d.current;
		d = c(function() {
			function e(e) {
				if (!a) {
					if (a = !0, o = e, e = r(e), u !== void 0 && f.hasValue) {
						var t = f.value;
						if (u(t, e)) return s = t;
					}
					return s = e;
				}
				if (t = s, i(o, e)) return t;
				var n = r(e);
				return u !== void 0 && u(t, n) ? (o = e, t) : (o = e, s = n);
			}
			var a = !1, o, s, c = n === void 0 ? null : n;
			return [function() {
				return e(t());
			}, c === null ? void 0 : function() {
				return e(c());
			}];
		}, [
			t,
			n,
			r,
			u
		]);
		var p = a(e, d[0], d[1]);
		return s(function() {
			f.hasValue = !0, f.value = p;
		}, [p]), l(p), p;
	};
})), Hi = /* @__PURE__ */ o(((e, t) => {
	t.exports = Vi();
})), Ui = /*#__PURE__*/ (0, S.createContext)(null), Wi = Hi(), Gi = (e) => e, Ki = () => {
	var e = (0, S.useContext)(Ui);
	return e ? e.store.dispatch : Gi;
}, qi = () => {}, Ji = () => qi, Yi = (e, t) => e === t;
function B(e) {
	var t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : Yi, n = (0, S.useContext)(Ui), r = (0, S.useMemo)(() => n ? (t) => {
		if (t != null) return e(t);
	} : qi, [n, e]);
	return (0, Wi.useSyncExternalStoreWithSelector)(n ? n.subscription.addNestedSub : Ji, n ? n.store.getState : qi, n ? n.store.getState : qi, r, t);
}
// node_modules/reselect/dist/reselect.mjs
function Xi(e, t = `expected a function, instead received ${typeof e}`) {
	if (typeof e != "function") throw TypeError(t);
}
function Zi(e, t = "expected all items to be functions, instead received the following types: ") {
	if (!e.every((e) => typeof e == "function")) {
		let n = e.map((e) => typeof e == "function" ? `function ${e.name || "unnamed"}()` : typeof e).join(", ");
		throw TypeError(`${t}[${n}]`);
	}
}
var Qi = (e) => Array.isArray(e) ? e : [e];
function $i(e) {
	let t = Array.isArray(e[0]) ? e[0] : e;
	return Zi(t, "createSelector expects all input-selectors to be functions, but received the following types: "), t;
}
function ea(e, t) {
	let n = [], { length: r } = e;
	for (let i = 0; i < r; i++) n.push(e[i].apply(null, t));
	return n;
}
var ta = class {
	constructor(e) {
		this.value = e;
	}
	deref() {
		return this.value;
	}
}, na = typeof WeakRef > "u" ? ta : WeakRef, ra = 0, V = 1;
function ia() {
	return {
		s: ra,
		v: void 0,
		o: null,
		p: null
	};
}
function aa(e) {
	return e instanceof na ? e.deref() : e;
}
function oa(e, t = {}) {
	let n = ia(), { resultEqualityCheck: r } = t, i, a = 0;
	function o() {
		let t = n, { length: o } = arguments;
		for (let e = 0, n = o; e < n; e++) {
			let n = arguments[e];
			if (typeof n == "function" || typeof n == "object" && n) {
				let e = t.o;
				e === null && (t.o = e = /* @__PURE__ */ new WeakMap());
				let r = e.get(n);
				r === void 0 ? (t = ia(), e.set(n, t)) : t = r;
			} else {
				let e = t.p;
				e === null && (t.p = e = /* @__PURE__ */ new Map());
				let r = e.get(n);
				r === void 0 ? (t = ia(), e.set(n, t)) : t = r;
			}
		}
		let s = t, c;
		if (t.s === V) c = t.v;
		else if (c = e.apply(null, arguments), a++, r) {
			let e = aa(i);
			e != null && r(e, c) && (c = e, a !== 0 && a--), i = typeof c == "object" && c || typeof c == "function" ? /* @__PURE__ */ new na(c) : c;
		}
		return s.s = V, s.v = c, c;
	}
	return o.clearCache = () => {
		n = ia(), o.resetResultsCount();
	}, o.resultsCount = () => a, o.resetResultsCount = () => {
		a = 0;
	}, o;
}
function sa(e, ...t) {
	let n = typeof e == "function" ? {
		memoize: e,
		memoizeOptions: t
	} : e, r = (...e) => {
		let t = 0, r = 0, i, a = {}, o = e.pop();
		typeof o == "object" && (a = o, o = e.pop()), Xi(o, `createSelector expects an output function after the inputs, but received: [${typeof o}]`);
		let { memoize: s, memoizeOptions: c = [], argsMemoize: l = oa, argsMemoizeOptions: u = [] } = {
			...n,
			...a
		}, d = Qi(c), f = Qi(u), p = $i(e), m = s(function() {
			return t++, o.apply(null, arguments);
		}, ...d), h = l(function() {
			r++;
			let e = ea(p, arguments);
			return i = m.apply(null, e), i;
		}, ...f);
		return Object.assign(h, {
			resultFunc: o,
			memoizedResultFunc: m,
			dependencies: p,
			dependencyRecomputations: () => r,
			resetDependencyRecomputations: () => {
				r = 0;
			},
			lastResult: () => i,
			recomputations: () => t,
			resetRecomputations: () => {
				t = 0;
			},
			memoize: s,
			argsMemoize: l
		});
	};
	return Object.assign(r, { withTypes: () => r }), r;
}
var H = /* @__PURE__ */ sa(oa);
// node_modules/es-toolkit/dist/array/flatten.mjs
function ca(e, t = 1) {
	let n = [], r = Math.floor(t), i = (e, t) => {
		for (let a = 0; a < e.length; a++) {
			let o = e[a];
			Array.isArray(o) && t < r ? i(o, t + 1) : n.push(o);
		}
	};
	return i(e, 0), n;
}
// node_modules/es-toolkit/dist/compat/_internal/isIterateeCall.mjs
function la(e, t, n) {
	return ui(n) && (typeof t == "number" && Nr(n) && ji(t) && t < n.length || typeof t == "string" && t in n) ? li(n[t], e) : !1;
}
// node_modules/es-toolkit/dist/compat/_internal/objectValues.mjs
function ua(e) {
	let t = Object.keys(e), n = Array(t.length);
	for (let r = 0; r < t.length; r++) n[r] = e[t[r]];
	return n;
}
// node_modules/es-toolkit/dist/compat/_internal/compareValues.mjs
function da(e) {
	return typeof e == "symbol" ? 1 : e === null ? 2 : e === void 0 ? 3 : e === e ? 0 : 4;
}
var fa = (e, t, n) => {
	if (e !== t) {
		let r = da(e), i = da(t);
		if (r === i && r === 0) {
			if (e < t) return n === "desc" ? 1 : -1;
			if (e > t) return n === "desc" ? -1 : 1;
		}
		return n === "desc" ? i - r : r - i;
	}
	return 0;
}, pa = /\.|\[(?:[^[\]]*|(["'])(?:(?!\1)[^\\]|\\.)*?\1)\]/, ma = /^\w*$/;
function ha(e, t) {
	return Array.isArray(e) ? !1 : typeof e == "number" || typeof e == "boolean" || e == null || de(e) ? !0 : typeof e == "string" && (ma.test(e) || !pa.test(e)) || t != null && se(t, e);
}
// node_modules/es-toolkit/dist/compat/array/orderBy.mjs
function ga(e, t, n, r) {
	if (e == null) return [];
	n = r ? void 0 : n, Array.isArray(e) || (e = Nr(e) ? Array.from(e) : ua(e)), Array.isArray(t) || (t = t == null ? [null] : [t]), t.length === 0 && (t = [null]), Array.isArray(n) || (n = n == null ? [] : [n]), n = n.map((e) => String(e));
	let i = (e, t) => {
		let n = e, r = 0;
		for (; r < t.length && n != null; ++r) n = n[t[r]];
		return r > 0 && r === t.length ? n : void 0;
	}, a = (e, t) => {
		if (e == null) return t;
		if (t != null) return typeof e == "object" && "key" in e ? se(t, e.key) ? t[e.key] : i(t, e.path) : typeof e == "function" ? e(t) : Array.isArray(e) ? i(t, e) : t[e];
	}, o = t.map((e) => (Array.isArray(e) && e.length === 1 && (e = e[0]), e == null || typeof e == "function" || Array.isArray(e) || ha(e) ? e : {
		key: e,
		path: me(e)
	}));
	return e.map((e) => ({
		original: e,
		criteria: o.map((t) => a(t, e))
	})).slice().sort((e, t) => {
		for (let r = 0; r < o.length; r++) {
			let i = fa(e.criteria[r], t.criteria[r], n[r]);
			if (i !== 0) return i;
		}
		return 0;
	}).map((e) => e.original);
}
// node_modules/es-toolkit/dist/compat/array/sortBy.mjs
function _a(e, ...t) {
	let n = t.length;
	return n > 1 && la(e, t[0], t[1]) ? t = [] : n > 2 && la(t[0], t[1], t[2]) && (t = [t[0]]), ga(e, ca(t), ["asc"]);
}
// node_modules/recharts/es6/state/selectors/legendSelectors.js
var va = (e) => e.legend.settings, ya = (e) => e.legend.size;
H([(e) => e.legend.payload, va], (e, t) => {
	var n = t.itemSorter, r = e.flat(1);
	return n ? _a(r, n) : r;
});
// node_modules/es-toolkit/dist/function/debounce.mjs
function ba(e, t, { signal: n, edges: r } = {}) {
	let i, a = null, o = r != null && r.includes("leading"), s = r == null || r.includes("trailing"), c = () => {
		a !== null && (e.apply(i, a), i = void 0, a = null);
	}, l = () => {
		s && c(), p();
	}, u = null, d = () => {
		u != null && clearTimeout(u), u = setTimeout(() => {
			u = null, l();
		}, t);
	}, f = () => {
		u !== null && (clearTimeout(u), u = null);
	}, p = () => {
		f(), i = void 0, a = null;
	}, m = () => {
		c();
	}, h = function(...e) {
		if (n?.aborted) return;
		i = this, a = e;
		let t = u == null;
		d(), o && t && c();
	};
	return h.schedule = d, h.cancel = p, h.flush = m, n?.addEventListener("abort", p, { once: !0 }), h;
}
// node_modules/es-toolkit/dist/compat/function/debounce.mjs
function xa(e, t = 0, n = {}) {
	typeof n != "object" && (n = {});
	let { leading: r = !1, trailing: i = !0, maxWait: a } = n, o = [, ,];
	r && (o[0] = "leading"), i && (o[1] = "trailing");
	let s, c = null, l = ba(function(...t) {
		s = e.apply(this, t), c = null;
	}, t, { edges: o }), u = function(...t) {
		return a != null && (c === null && (c = Date.now()), Date.now() - c >= a) ? ((r || i) && (s = e.apply(this, t)), c = Date.now(), l.cancel(), l.schedule(), s) : (l.apply(this, t), s);
	};
	return u.cancel = l.cancel, u.flush = () => (l.flush(), s), u;
}
// node_modules/es-toolkit/dist/compat/function/throttle.mjs
function Sa(e, t = 0, n = {}) {
	let { leading: r = !0, trailing: i = !0 } = n;
	return xa(e, t, {
		leading: r,
		maxWait: t,
		trailing: i
	});
}
// node_modules/recharts/es6/util/useElementSize.js
function Ca(e, t) {
	return Oa(e) || Da(e, t) || Ta(e, t) || wa();
}
function wa() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Ta(e, t) {
	if (e) {
		if (typeof e == "string") return Ea(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Ea(e, t) : void 0;
	}
}
function Ea(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Da(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Oa(e) {
	if (Array.isArray(e)) return e;
}
function U(e) {
	var t = parseFloat(e);
	return Number.isNaN(t) ? 0 : t;
}
function ka(e) {
	return e.endsWith("px");
}
function Aa(e, t) {
	if (e.getClientRects().length === 0 || !ka(t.width) || !ka(t.height)) return {
		width: e.offsetWidth,
		height: e.offsetHeight
	};
	var n = U(t.width), r = U(t.height);
	return t.boxSizing === "border-box" ? {
		width: n,
		height: r
	} : {
		width: n + U(t.paddingLeft) + U(t.paddingRight) + U(t.borderLeftWidth) + U(t.borderRightWidth),
		height: r + U(t.paddingTop) + U(t.paddingBottom) + U(t.borderTopWidth) + U(t.borderBottomWidth)
	};
}
function ja(e, t) {
	var n = window.getComputedStyle(e);
	if (t === "border-box") return Aa(e, n);
	var r = U(n.paddingLeft) + U(n.paddingRight), i = U(n.paddingTop) + U(n.paddingBottom);
	return {
		width: Math.max(0, Math.round(e.clientWidth - r)),
		height: Math.max(0, Math.round(e.clientHeight - i))
	};
}
function Ma(e, t, n) {
	return Math.abs(e.width - t.width) > n || Math.abs(e.height - t.height) > n;
}
function Na(e) {
	var t = e.box, n = e.initialSize, r = e.observe, i = e.measureWithoutResizeObserver, a = i === void 0 || i, o = e.throttleMs, s = o === void 0 ? 0 : o, c = e.threshold, l = c === void 0 ? 0 : c, u = e.extraDependencies, d = u === void 0 ? [] : u, f = e.onResize, p = Ca((0, S.useState)(n), 2), m = p[0], h = p[1], g = (0, S.useRef)(null), _ = (0, S.useRef)(null), v = (0, S.useRef)(f);
	(0, S.useLayoutEffect)(() => {
		v.current = f;
	});
	var y = !r || a || typeof ResizeObserver < "u", b = (0, S.useCallback)(() => {
		var e = g.current;
		if (e == null) return null;
		var n = ja(e, t);
		return h((e) => Ma(e, n, l) ? n : e), n;
	}, [t, l]), x = (0, S.useCallback)((e) => {
		var n;
		if (g.current = e, (n = _.current) == null || n.call(_), _.current = null, e != null && y && (b(), r && typeof ResizeObserver < "u")) {
			var i = () => {
				var e = b();
				if (e != null) {
					var t;
					(t = v.current) == null || t.call(v, e);
				}
			}, a = s > 0 ? Sa(i, s, {
				leading: !1,
				trailing: !0
			}) : null, o = new ResizeObserver(a ?? i);
			o.observe(e, { box: t }), _.current = () => {
				o.disconnect(), a?.cancel();
			};
		}
	}, [
		t,
		b,
		r,
		y,
		s
	]);
	return (0, S.useEffect)(() => {
		r && y && b();
	}, [
		b,
		r,
		y,
		...d
	]), [m, x];
}
// node_modules/redux/dist/redux.mjs
function Pa(e) {
	return `Minified Redux error #${e}; visit https://redux.js.org/Errors?code=${e} for the full message or use the non-minified dev environment for full errors. `;
}
var Fa = typeof Symbol == "function" && Symbol.observable || "@@observable", Ia = () => Math.random().toString(36).substring(7).split("").join("."), La = {
	INIT: `@@redux/INIT${/* @__PURE__ */ Ia()}`,
	REPLACE: `@@redux/REPLACE${/* @__PURE__ */ Ia()}`,
	PROBE_UNKNOWN_ACTION: () => `@@redux/PROBE_UNKNOWN_ACTION${Ia()}`
};
function Ra(e) {
	if (typeof e != "object" || !e) return !1;
	let t = e;
	for (; Object.getPrototypeOf(t) !== null;) t = Object.getPrototypeOf(t);
	return Object.getPrototypeOf(e) === t || Object.getPrototypeOf(e) === null;
}
function za(e, t, n) {
	if (typeof e != "function") throw Error(Pa(2));
	if (typeof t == "function" && typeof n == "function" || typeof n == "function" && typeof arguments[3] == "function") throw Error(Pa(0));
	if (typeof t == "function" && n === void 0 && (n = t, t = void 0), n !== void 0) {
		if (typeof n != "function") throw Error(Pa(1));
		return n(za)(e, t);
	}
	let r = e, i = t, a = /* @__PURE__ */ new Map(), o = a, s = 0, c = !1;
	function l() {
		o === a && (o = /* @__PURE__ */ new Map(), a.forEach((e, t) => {
			o.set(t, e);
		}));
	}
	function u() {
		if (c) throw Error(Pa(3));
		return i;
	}
	function d(e) {
		if (typeof e != "function") throw Error(Pa(4));
		if (c) throw Error(Pa(5));
		let t = !0;
		l();
		let n = s++;
		return o.set(n, e), function() {
			if (t) {
				if (c) throw Error(Pa(6));
				t = !1, l(), o.delete(n), a = null;
			}
		};
	}
	function f(e) {
		if (!Ra(e)) throw Error(Pa(7));
		if (e.type === void 0) throw Error(Pa(8));
		if (typeof e.type != "string") throw Error(Pa(17));
		if (c) throw Error(Pa(9));
		try {
			c = !0, i = r(i, e);
		} finally {
			c = !1;
		}
		return (a = o).forEach((e) => {
			e();
		}), e;
	}
	function p(e) {
		if (typeof e != "function") throw Error(Pa(10));
		r = e, f({ type: La.REPLACE });
	}
	function m() {
		let e = d;
		return {
			subscribe(t) {
				if (typeof t != "object" || !t) throw Error(Pa(11));
				function n() {
					let e = t;
					e.next && e.next(u());
				}
				return n(), { unsubscribe: e(n) };
			},
			[Fa]() {
				return this;
			}
		};
	}
	return f({ type: La.INIT }), {
		dispatch: f,
		subscribe: d,
		getState: u,
		replaceReducer: p,
		[Fa]: m
	};
}
function Ba(e) {
	Object.keys(e).forEach((t) => {
		let n = e[t];
		if (n(void 0, { type: La.INIT }) === void 0) throw Error(Pa(12));
		if (n(void 0, { type: La.PROBE_UNKNOWN_ACTION() }) === void 0) throw Error(Pa(13));
	});
}
function Va(e) {
	let t = Object.keys(e), n = {};
	for (let r = 0; r < t.length; r++) {
		let i = t[r];
		typeof e[i] == "function" && (n[i] = e[i]);
	}
	let r = Object.keys(n), i;
	try {
		Ba(n);
	} catch (e) {
		i = e;
	}
	return function(e = {}, t) {
		if (i) throw i;
		let a = !1, o = {};
		for (let i = 0; i < r.length; i++) {
			let s = r[i], c = n[s], l = e[s], u = c(l, t);
			if (u === void 0) throw t && t.type, Error(Pa(14));
			o[s] = u, a ||= u !== l;
		}
		return a ||= r.length !== Object.keys(e).length, a ? o : e;
	};
}
function Ha(...e) {
	return e.length === 0 ? (e) => e : e.length === 1 ? e[0] : e.reduce((e, t) => (...n) => e(t(...n)));
}
function Ua(...e) {
	return (t) => (n, r) => {
		let i = t(n, r), a = () => {
			throw Error(Pa(15));
		}, o = {
			getState: i.getState,
			dispatch: (e, ...t) => a(e, ...t)
		};
		return a = Ha(...e.map((e) => e(o)))(i.dispatch), {
			...i,
			dispatch: a
		};
	};
}
function Wa(e) {
	return Ra(e) && "type" in e && typeof e.type == "string";
}
// node_modules/immer/dist/immer.mjs
var Ga = Symbol.for("immer-nothing"), Ka = Symbol.for("immer-draftable"), qa = Symbol.for("immer-state");
function Ja(e, ...t) {
	throw Error(`[Immer] minified error nr: ${e}. Full error at: https://bit.ly/3cXEKWf`);
}
var Ya = Object, Xa = Ya.getPrototypeOf, Za = "constructor", Qa = "prototype", $a = "configurable", eo = "enumerable", to = "writable", no = "value", ro = (e) => !!e && !!e[qa];
function io(e) {
	return !e || typeof e != "object" && typeof e != "function" ? !1 : so(e) || ho(e) || !!e[Ka] || !!e[Za]?.[Ka] || go(e) || _o(e);
}
var ao = Ya[Qa][Za].toString(), oo = /* @__PURE__ */ new WeakMap();
function so(e) {
	if (!e || !vo(e)) return !1;
	let t = Xa(e);
	if (t === null || t === Ya[Qa]) return !0;
	let n = Ya.hasOwnProperty.call(t, Za) && t[Za];
	if (n === Object) return !0;
	if (!yo(n)) return !1;
	let r = oo.get(n);
	return r === void 0 && (r = Function.toString.call(n), oo.set(n, r)), r === ao;
}
function co(e, t, n = !0) {
	let r = lo(e);
	if (r === 0) {
		let r = n ? Reflect.ownKeys(e) : Ya.keys(e);
		for (let n = 0; n < r.length; n++) {
			let i = r[n];
			t(i, e[i], e);
		}
	} else if (r === 1) for (let n = 0; n < e.length; n++) t(n, e[n], e);
	else e.forEach((n, r) => t(r, n, e));
}
function lo(e) {
	let t = e[qa];
	return t ? t.type_ : ho(e) ? 1 : go(e) ? 2 : _o(e) ? 3 : 0;
}
var uo = (e, t, n = lo(e)) => n === 2 ? e.has(t) : Ya[Qa].hasOwnProperty.call(e, t), fo = (e, t, n = lo(e)) => n === 2 ? e.get(t) : e[t], po = (e, t, n, r = lo(e)) => {
	r === 2 ? e.set(t, n) : r === 3 ? e.add(n) : e[t] = n;
};
function mo(e, t) {
	return e === t ? e !== 0 || 1 / e == 1 / t : e !== e && t !== t;
}
var ho = Array.isArray, go = (e) => e instanceof Map, _o = (e) => e instanceof Set, vo = (e) => typeof e == "object", yo = (e) => typeof e == "function", bo = (e) => typeof e == "boolean";
function xo(e) {
	let t = +e;
	return Number.isInteger(t) && String(t) === e;
}
var So = (e) => e.copy_ || e.base_, Co = (e) => e.modified_ ? e.copy_ : e.base_, wo = Array[Qa][Symbol.iterator];
function To(e, t) {
	if (go(e)) return new Map(e);
	if (_o(e)) return new Set(e);
	if (ho(e)) return Ya.isFrozen(e) && Ya.getPrototypeOf(e) === Array[Qa] && e[Symbol.iterator] === wo && (t !== !0 || !e.includes(void 0)) ? [...e] : Array[Qa].slice.call(e);
	let n = so(e);
	if (t === !0 || t === "class_only" && !n) {
		let t = Ya.getOwnPropertyDescriptors(e);
		delete t[qa];
		let n = Reflect.ownKeys(t);
		for (let r = 0; r < n.length; r++) {
			let i = n[r], a = t[i];
			a[to] === !1 && (a[to] = !0, a[$a] = !0), (a.get || a.set) && (t[i] = {
				[$a]: !0,
				[to]: !0,
				[eo]: a[eo],
				[no]: e[i]
			});
		}
		return Ya.create(Xa(e), t);
	}
	{
		let t = Xa(e);
		if (t !== null && n) return { ...e };
		let r = Ya.create(t);
		return Ya.assign(r, e);
	}
}
function Eo(e, t = !1) {
	return Ao(e) || ro(e) || !io(e) || (lo(e) > 1 && Ya.defineProperties(e, {
		set: ko,
		add: ko,
		clear: ko,
		delete: ko
	}), Ya.freeze(e), t && co(e, Do, !1)), e;
}
function Do(e, t) {
	t !== null && (typeof t == "object" || typeof t == "function") && Eo(t, !0);
}
function Oo() {
	Ja(2);
}
var ko = { [no]: Oo };
function Ao(e) {
	return e === null || !vo(e) || Ya.isFrozen(e);
}
var jo = "MapSet", Mo = "Patches", No = "ArrayMethods", Po = {};
function Fo(e) {
	let t = Po[e];
	return t || Ja(0, e), t;
}
var Io = (e) => !!Po[e], Lo, Ro = () => Lo, zo = (e, t) => ({
	drafts_: [],
	parent_: e,
	immer_: t,
	canAutoFreeze_: !0,
	unfinalizedDrafts_: 0,
	handledSet_: void 0,
	processedForPatches_: void 0,
	mapSetPlugin_: Io(jo) ? Fo(jo) : void 0,
	arrayMethodsPlugin_: Io(No) ? Fo(No) : void 0
});
function W(e, t) {
	t && (e.patchPlugin_ = Fo(Mo), e.patches_ = [], e.inversePatches_ = [], e.patchListener_ = t);
}
function Bo(e) {
	Vo(e), e.drafts_.forEach(Uo), e.drafts_ = null;
}
function Vo(e) {
	e === Lo && (Lo = e.parent_);
}
var Ho = (e) => Lo = zo(Lo, e);
function Uo(e) {
	e.type_ === 0 || e.type_ === 1 ? e.revoke_() : e.revoked_ = !0;
}
function Wo(e, t) {
	t.unfinalizedDrafts_ = t.drafts_.length;
	let n = t.drafts_[0].draft_;
	if (e !== void 0 && e !== n) {
		n[qa].modified_ && (Bo(t), Ja(4)), io(e) && (e = Go(t, e));
		let { patchPlugin_: r } = t;
		r && r.generateReplacementPatches_(n[qa].base_, e, t);
	} else e = Go(t, n);
	return Ko(t) && (qo(t), Eo(e, !0)), Bo(t), t.patches_ && t.patchListener_(t.patches_, t.inversePatches_), e === Ga ? void 0 : e;
}
function Go(e, t) {
	if (Ao(t)) return t;
	let n = t[qa];
	if (!n) return is(t, e);
	if (!Qo(n, e)) return t;
	if (!n.modified_) return n.base_;
	if (!n.finalized_) {
		let { callbacks_: t } = n;
		if (t) for (; t.length > 0;) t.pop()(e);
		ns(n, e);
	}
	return n.copy_;
}
var Ko = (e) => !e.parent_ && e.immer_.autoFreeze_ && e.canAutoFreeze_;
function qo(e) {
	let t = e.drafts_;
	for (let e = t.length - 1; e >= 0; e--) {
		let n = t[e], { copy_: r } = n;
		if (!n.modified_ || !r || Ao(r)) continue;
		if (!Ao(n.base_) || n.type_ === 3) {
			Eo(r, !0);
			continue;
		}
		let { assigned_: i } = n;
		if (n.type_ === 1 && n.allIndicesReassigned_) {
			if (Jo(i)) {
				Eo(r, !0);
				continue;
			}
		} else i && i.forEach((e, t) => {
			e && Yo(n, r, t) && Eo(fo(r, t, n.type_), !0);
		});
		Eo(r);
	}
}
function Jo(e) {
	for (let [t, n] of e) if (n && t !== "length") return !0;
	return !1;
}
function Yo(e, t, n) {
	switch (e.type_) {
		case 2: return !0;
		case 1: return Xo(n);
		default: return typeof n == "string" && Object.prototype.propertyIsEnumerable.call(t, n);
	}
}
function Xo(e) {
	let t = +e;
	return t >>> 0 === t && "" + t == "" + e;
}
function Zo(e) {
	e.finalized_ = !0, e.scope_.unfinalizedDrafts_--;
}
var Qo = (e, t) => e.scope_ === t, $o = [];
function es(e, t, n, r) {
	let i = So(e), a = e.type_;
	if (r !== void 0 && fo(i, r, a) === t) {
		po(i, r, n, a);
		return;
	}
	if (!e.draftLocations_) {
		let t = e.draftLocations_ = /* @__PURE__ */ new Map();
		co(i, (e, n) => {
			if (ro(n)) {
				let r = t.get(n) || [];
				r.push(e), t.set(n, r);
			}
		});
	}
	let o = e.draftLocations_.get(t) ?? $o;
	for (let e of o) po(i, e, n, a);
}
function ts(e, t, n) {
	e.callbacks_.push(function(r) {
		let i = t;
		if (!i || !Qo(i, r)) return;
		r.mapSetPlugin_?.fixSetContents(i);
		let a = Co(i);
		es(e, i.draft_ ?? i, a, n), ns(i, r);
	});
}
function ns(e, t) {
	if (e.modified_ && !e.finalized_ && (e.type_ === 3 || e.type_ === 1 && e.allIndicesReassigned_ || (e.assigned_?.size ?? 0) > 0)) {
		let { patchPlugin_: n } = t;
		if (n) {
			let r = n.getPath(e);
			r && n.generatePatches_(e, r, t);
		}
		Zo(e);
	}
}
function rs(e, t, n) {
	let { scope_: r } = e;
	if (ro(n)) {
		let i = n[qa];
		Qo(i, r) && i.callbacks_.push(function() {
			ms(e), es(e, n, Co(i), t);
		});
	} else io(n) && e.callbacks_.push(function() {
		let i = So(e);
		e.type_ === 3 ? i.has(n) && is(n, r) : fo(i, t, e.type_) === n && r.drafts_.length > 1 && (e.assigned_.get(t) ?? !1) === !0 && e.copy_ && is(fo(e.copy_, t, e.type_), r);
	});
}
function is(e, t) {
	if (!t.immer_.autoFreeze_ && t.unfinalizedDrafts_ < 1) return e;
	let n = t.handledSet_ ??= /* @__PURE__ */ new Set();
	if (ro(e) || n.has(e) || !io(e) || Ao(e)) return e;
	n.add(e);
	let r = lo(e), i = r === 3 ? new Set(e) : e;
	return r === 3 && e.clear(), co(i, (n, i) => {
		if (i === null || typeof i != "object" && typeof i != "function") r === 3 && e.add(i);
		else if (ro(i)) {
			let a = i[qa];
			Qo(a, t) ? (po(e, n, Co(a), r), Zo(a)) : r === 3 && e.add(i);
		} else io(i) && is(i, t), r === 3 && e.add(i);
	}, t.immer_.shouldUseStrictIteration()), e;
}
function as(e, t) {
	let n = ho(e), r = {
		type_: +!!n,
		scope_: t ? t.scope_ : Ro(),
		modified_: !1,
		finalized_: !1,
		assigned_: void 0,
		parent_: t,
		base_: e,
		draft_: null,
		copy_: null,
		revoke_: null,
		isManual_: !1,
		callbacks_: void 0
	}, i = r, a = ss;
	n && (i = [r], a = cs);
	let { revoke: o, proxy: s } = Proxy.revocable(i, a);
	return r.draft_ = s, r.revoke_ = o, [s, r];
}
var os = Object.prototype.hasOwnProperty, ss = {
	get(e, t) {
		if (t === qa) return e;
		let n = e.scope_.arrayMethodsPlugin_, r = e.type_ === 1 && typeof t == "string";
		if (r && n?.isArrayOperationMethod(t)) return n.createMethodInterceptor(e, t);
		let i = So(e);
		if (!os.call(i, t)) return ds(e, i, t);
		let a = i[t];
		if (e.finalized_ || a === null || typeof a != "object" && typeof a != "function" || !io(a) || r && e.operationMethod && n?.isMutatingArrayMethod(e.operationMethod) && xo(t)) return a;
		if (a === ls(e.base_, t) || us(e, t, a)) {
			ms(e);
			let n = e.type_ === 1 ? +t : t, r = gs(e.scope_, a, e, n);
			return e.copy_[n] = r;
		}
		return a;
	},
	has(e, t) {
		return t in So(e);
	},
	ownKeys(e) {
		return Reflect.ownKeys(So(e));
	},
	set(e, t, n) {
		let r = So(e), i = os.call(r, t) ? void 0 : fs(r, t);
		if (i?.set) return i.set.call(e.draft_, n), !0;
		if (!e.modified_) {
			let r = ls(So(e), t), i = r?.[qa];
			if (i && i.base_ === n) return e.copy_[t] = n, e.assigned_.delete(t), !0;
			if (mo(n, r) && (n !== void 0 || uo(e.base_, t, e.type_))) return !0;
			ms(e), ps(e);
		}
		return e.copy_[t] === n && (n !== void 0 || uo(e.copy_, t, e.type_)) || Number.isNaN(n) && Number.isNaN(e.copy_[t]) || (e.copy_[t] = n, e.assigned_.set(t, !0), rs(e, t, n)), !0;
	},
	deleteProperty(e, t) {
		return ms(e), ls(e.base_, t) !== void 0 || t in e.base_ ? (e.assigned_.set(t, !1), ps(e)) : e.assigned_.delete(t), e.copy_ && delete e.copy_[t], !0;
	},
	getOwnPropertyDescriptor(e, t) {
		let n = So(e), r = Reflect.getOwnPropertyDescriptor(n, t);
		return r && {
			[to]: !0,
			[$a]: e.type_ !== 1 || t !== "length",
			[eo]: r[eo],
			[no]: n[t]
		};
	},
	defineProperty() {
		Ja(11);
	},
	getPrototypeOf(e) {
		return Xa(e.base_);
	},
	setPrototypeOf() {
		Ja(12);
	}
}, cs = {
	get(e, t, n) {
		return ss.get(e[0], t, n);
	},
	has(e, t) {
		return t in So(e[0]);
	},
	ownKeys(e) {
		return Reflect.ownKeys(So(e[0]));
	},
	getOwnPropertyDescriptor(e, t) {
		return ss.getOwnPropertyDescriptor(e[0], t);
	},
	defineProperty() {
		Ja(11);
	},
	getPrototypeOf(e) {
		return Xa(e[0].base_);
	},
	setPrototypeOf() {
		Ja(12);
	}
};
cs.deleteProperty = function(e, t) {
	return cs.set.call(this, e, t, void 0);
}, cs.set = function(e, t, n) {
	return ss.set.call(this, e[0], t, n, e[0]);
};
function ls(e, t) {
	let n = e[qa];
	return (n ? So(n) : e)[t];
}
function us(e, t, n) {
	if (e.type_ !== 1 || !e.allIndicesReassigned_ || !io(n) || n[qa]) return !1;
	let r = e;
	return (r.baseRefs_ ??= new Set(r.base_)).has(n);
}
function ds(e, t, n) {
	let r = fs(t, n);
	return r ? no in r ? r[no] : r.get?.call(e.draft_) : void 0;
}
function fs(e, t) {
	if (!(t in e)) return;
	let n = Xa(e);
	for (; n;) {
		let e = Object.getOwnPropertyDescriptor(n, t);
		if (e) return e;
		n = Xa(n);
	}
}
function ps(e) {
	e.modified_ || (e.modified_ = !0, e.parent_ && ps(e.parent_));
}
function ms(e) {
	e.copy_ ||= (e.assigned_ = /* @__PURE__ */ new Map(), To(e.base_, e.scope_.immer_.useStrictShallowCopy_));
}
var hs = class {
	constructor(e) {
		this.autoFreeze_ = !0, this.useStrictShallowCopy_ = !1, this.useStrictIteration_ = !1, this.produce = (e, t, n) => {
			if (yo(e) && !yo(t)) {
				let n = t;
				t = e;
				let r = this;
				return function(e = n, ...i) {
					return r.produce(e, (e) => t.call(this, e, ...i));
				};
			}
			yo(t) || Ja(6), n !== void 0 && !yo(n) && Ja(7);
			let r;
			if (io(e)) {
				let i = Ho(this), a = gs(i, e, void 0), o = !0;
				try {
					r = t(a), o = !1;
				} finally {
					o ? Bo(i) : Vo(i);
				}
				return W(i, n), Wo(r, i);
			}
			if (!e || !vo(e)) {
				if (r = t(e), r === void 0 && (r = e), r === Ga && (r = void 0), this.autoFreeze_ && Eo(r, !0), n) {
					let t = [], i = [];
					Fo(Mo).generateReplacementPatches_(e, r, {
						patches_: t,
						inversePatches_: i
					}), n(t, i);
				}
				return r;
			}
			Ja(1, e);
		}, this.produceWithPatches = (e, t) => {
			if (yo(e)) return (t, ...n) => this.produceWithPatches(t, (t) => e(t, ...n));
			let n, r;
			return [
				this.produce(e, t, (e, t) => {
					n = e, r = t;
				}),
				n,
				r
			];
		}, bo(e?.autoFreeze) && this.setAutoFreeze(e.autoFreeze);
		let t = e?.useStrictShallowCopy;
		(bo(t) || t === "class_only") && this.setUseStrictShallowCopy(t), bo(e?.useStrictIteration) && this.setUseStrictIteration(e.useStrictIteration);
	}
	createDraft(e) {
		io(e) || Ja(8), ro(e) && (e = _s(e));
		let t = Ho(this), n = gs(t, e, void 0);
		return n[qa].isManual_ = !0, Vo(t), n;
	}
	finishDraft(e, t) {
		let n = e && e[qa];
		n && n.isManual_ || Ja(9);
		let { scope_: r } = n;
		return W(r, t), Wo(void 0, r);
	}
	setAutoFreeze(e) {
		this.autoFreeze_ = e;
	}
	setUseStrictShallowCopy(e) {
		this.useStrictShallowCopy_ = e;
	}
	setUseStrictIteration(e) {
		this.useStrictIteration_ = e;
	}
	shouldUseStrictIteration() {
		return this.useStrictIteration_;
	}
	applyPatches(e, t) {
		let n;
		for (n = t.length - 1; n >= 0; n--) {
			let r = t[n];
			if (r.path.length === 0 && r.op === "replace") {
				e = r.value;
				break;
			}
		}
		n > -1 && (t = t.slice(n + 1));
		let r = Fo(Mo).applyPatches_;
		return ro(e) ? r(e, t) : this.produce(e, (e) => r(e, t));
	}
};
function gs(e, t, n, r) {
	let [i, a] = go(t) ? Fo(jo).proxyMap_(t, n) : _o(t) ? Fo(jo).proxySet_(t, n) : as(t, n);
	return (n?.scope_ ?? Ro()).drafts_.push(a), a.callbacks_ = n?.callbacks_ ?? [], a.key_ = r, n && r !== void 0 ? ts(n, a, r) : a.callbacks_.push(function(e) {
		e.mapSetPlugin_?.fixSetContents(a);
		let { patchPlugin_: t } = e;
		a.modified_ && t && t.generatePatches_(a, [], e);
	}), i;
}
function _s(e) {
	return ro(e) || Ja(10, e), vs(e);
}
function vs(e) {
	if (!io(e) || Ao(e)) return e;
	let t = e[qa], n, r = !0;
	if (t) {
		if (!t.modified_) return t.base_;
		t.finalized_ = !0, n = To(e, t.scope_.immer_.useStrictShallowCopy_), r = t.scope_.immer_.shouldUseStrictIteration();
	} else n = To(e, !0);
	let i = n, a = _o(n);
	a && (n = /* @__PURE__ */ new Set());
	let o = t && !a ? t.base_ : void 0;
	return co(i, (e, r) => {
		(o === void 0 || r !== fo(o, e, t.type_)) && po(n, e, vs(r));
	}, r), t && (t.finalized_ = !1), n;
}
globalThis.Iterator?.from;
var ys = new hs().produce, G = (e) => e;
// node_modules/redux-thunk/dist/redux-thunk.mjs
function bs(e) {
	return ({ dispatch: t, getState: n }) => (r) => (i) => typeof i == "function" ? i(t, n, e) : r(i);
}
var xs = bs(), Ss = bs, Cs = typeof window < "u" && window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ ? window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ : function() {
	if (arguments.length !== 0) return typeof arguments[0] == "object" ? Ha : Ha.apply(null, arguments);
};
typeof window < "u" && window.__REDUX_DEVTOOLS_EXTENSION__ && window.__REDUX_DEVTOOLS_EXTENSION__;
function ws(e, t) {
	function n(...n) {
		if (t) {
			let r = t(...n);
			if (!r) throw Error(Nc(0));
			return {
				type: e,
				payload: r.payload,
				..."meta" in r && { meta: r.meta },
				..."error" in r && { error: r.error }
			};
		}
		return {
			type: e,
			payload: n[0]
		};
	}
	return n.toString = () => `${e}`, n.type = e, n.match = (t) => t != null && t.type === e && Wa(t), n;
}
var Ts = class e extends Array {
	constructor(...t) {
		super(...t), Object.setPrototypeOf(this, e.prototype);
	}
	static get [Symbol.species]() {
		return e;
	}
	concat(...e) {
		return super.concat.apply(this, e);
	}
	prepend(...t) {
		return t.length === 1 && Array.isArray(t[0]) ? new e(...t[0].concat(this)) : new e(...t.concat(this));
	}
};
function Es(e) {
	return io(e) ? ys(e, () => {}) : e;
}
function Ds(e, t, n) {
	return e.has(t) ? e.get(t) : e.set(t, n(t)).get(t);
}
function Os(e) {
	return typeof e == "boolean";
}
var ks = () => function(e) {
	let { thunk: t = !0, immutableCheck: n = !0, serializableCheck: r = !0, actionCreatorCheck: i = !0 } = e ?? {}, a = new Ts();
	return t && (Os(t) ? a.push(xs) : a.push(Ss(t.extraArgument))), a;
}, As = "RTK_autoBatch", js = () => (e) => ({
	payload: e,
	meta: { [As]: !0 }
}), Ms = (e) => (t) => {
	setTimeout(t, e);
}, Ns = (e, t, n) => (r) => {
	let i = !1, a, o, s = () => {
		i || (i = !0, t?.(a), clearTimeout(o), r());
	};
	a = e(s), o = setTimeout(s, n);
}, Ps = (e = { type: "raf" }) => (t) => (...n) => {
	let r = t(...n), i = !0, a = !1, o = !1, s = /* @__PURE__ */ new Map(), c, l = e.type === "tick" ? queueMicrotask : e.type === "raf" ? typeof window < "u" && window.requestAnimationFrame ? Ns(window.requestAnimationFrame, window.cancelAnimationFrame, 100) : Ms(10) : e.type === "callback" ? e.queueNotification : Ms(e.timeout), u = () => {
		o = !1, a && (a = !1, c ??= Array.from(s.values()), c.forEach((e) => e()));
	};
	return Object.assign({}, r, {
		subscribe(e) {
			let t = () => i && e(), n = r.subscribe(t);
			return s.set(t, e), c = void 0, () => {
				n(), s.delete(t), c = void 0;
			};
		},
		dispatch(e) {
			try {
				return i = !e?.meta?.[As], a = !i, a && (o || (o = !0, l(u))), r.dispatch(e);
			} finally {
				i = !0;
			}
		}
	});
}, Fs = (e) => function(t) {
	let { autoBatch: n = !0 } = t ?? {}, r = new Ts(e);
	return n && r.push(Ps(typeof n == "object" ? n : void 0)), r;
};
function Is(e) {
	let t = ks(), { reducer: n = void 0, middleware: r, devTools: i = !0, duplicateMiddlewareCheck: a = !0, preloadedState: o = void 0, enhancers: s = void 0 } = e || {}, c;
	if (typeof n == "function") c = n;
	else if (Ra(n)) c = Va(n);
	else throw Error(Nc(1));
	let l;
	l = typeof r == "function" ? r(t) : t();
	let u = Ha;
	i && (u = Cs({
		trace: !1,
		...typeof i == "object" && i
	}));
	let d = Fs(Ua(...l)), f = typeof s == "function" ? s(d) : d(), p = u(...f);
	return za(c, o, p);
}
function Ls(e) {
	let t = {}, n = [], r, i = {
		addCase(e, n) {
			let r = typeof e == "string" ? e : e.type;
			if (!r) throw Error(Nc(28));
			if (r in t) throw Error(Nc(29));
			return t[r] = n, i;
		},
		addAsyncThunk(e, r) {
			return r.pending && (t[e.pending.type] = r.pending), r.rejected && (t[e.rejected.type] = r.rejected), r.fulfilled && (t[e.fulfilled.type] = r.fulfilled), r.settled && n.push({
				matcher: e.settled,
				reducer: r.settled
			}), i;
		},
		addMatcher(e, t) {
			return n.push({
				matcher: e,
				reducer: t
			}), i;
		},
		addDefaultCase(e) {
			return r = e, i;
		}
	};
	return e(i), [
		t,
		n,
		r
	];
}
function Rs(e) {
	return typeof e == "function";
}
function zs(e, t) {
	let [n, r, i] = Ls(t), a;
	if (Rs(e)) a = () => Es(e());
	else {
		let t = Es(e);
		a = () => t;
	}
	function o(e, t, n) {
		if (ro(e)) {
			let r = t(e, n);
			return r === void 0 ? e : r;
		}
		if (io(e)) return ys(e, (e) => t(e, n));
		{
			let r = t(e, n);
			if (r === void 0) {
				if (e === null) return e;
				throw Error(Nc(9));
			}
			return r;
		}
	}
	function s(e = a(), t) {
		let s = n[t.type], c;
		for (let { matcher: e, reducer: n } of r) e(t) && n && (c ??= []).push(n);
		if (!s && !c) return i ? o(e, i, t) : e;
		if (s && (e = o(e, s, t)), c) for (let n of c) e = o(e, n, t);
		return e;
	}
	return s.getInitialState = a, s;
}
var Bs = "ModuleSymbhasOwnPr-0123456789ABCDEFGHNRVfgctiUvz_KqYTJkLxpZXIjQW", Vs = (e = 21) => {
	let t = "", n = e;
	for (; n--;) t += Bs[Math.random() * 64 | 0];
	return t;
}, Hs = /* @__PURE__ */ Symbol.for("rtk-slice-createasyncthunk");
function Us(e, t) {
	return `${e}/${t}`;
}
function Ws({ creators: e } = {}) {
	let t = e?.asyncThunk?.[Hs];
	return function(e) {
		let { name: n, reducerPath: r = n } = e;
		if (!n) throw Error(Nc(11));
		let i = (typeof e.reducers == "function" ? e.reducers(qs()) : e.reducers) || {}, a = Object.keys(i), o = {
			sliceCaseReducersByName: {},
			sliceCaseReducersByType: {},
			actionCreators: {},
			sliceMatchers: []
		}, s = {
			addCase(e, t) {
				let n = typeof e == "string" ? e : e.type;
				if (!n) throw Error(Nc(12));
				if (n in o.sliceCaseReducersByType) throw Error(Nc(13));
				return o.sliceCaseReducersByType[n] = t, s;
			},
			addMatcher(e, t) {
				return o.sliceMatchers.push({
					matcher: e,
					reducer: t
				}), s;
			},
			exposeAction(e, t) {
				return o.actionCreators[e] = t, s;
			},
			exposeCaseReducer(e, t) {
				return o.sliceCaseReducersByName[e] = t, s;
			}
		};
		a.forEach((r) => {
			let a = i[r], o = {
				reducerName: r,
				type: Us(n, r),
				createNotation: typeof e.reducers == "function"
			};
			Ys(a) ? Zs(o, a, s, t) : Js(o, a, s);
		});
		function c() {
			let [t = {}, n = [], r = void 0] = typeof e.extraReducers == "function" ? Ls(e.extraReducers) : [e.extraReducers], i = {
				...t,
				...o.sliceCaseReducersByType
			};
			return zs(e.initialState, (e) => {
				for (let t in i) e.addCase(t, i[t]);
				for (let t of o.sliceMatchers) e.addMatcher(t.matcher, t.reducer);
				for (let t of n) e.addMatcher(t.matcher, t.reducer);
				r && e.addDefaultCase(r);
			});
		}
		let l = (e) => e, u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new WeakMap(), f;
		function p(e, t) {
			return f ||= c(), f(e, t);
		}
		function m() {
			return f ||= c(), f.getInitialState();
		}
		function h(t, n = !1) {
			function r(e) {
				let i = e[t];
				return i === void 0 && n && (i = Ds(d, r, m)), i;
			}
			function i(t = l) {
				return Ds(Ds(u, n, () => /* @__PURE__ */ new WeakMap()), t, () => {
					let r = {};
					for (let [i, a] of Object.entries(e.selectors ?? {})) r[i] = Gs(a, t, () => Ds(d, t, m), n);
					return r;
				});
			}
			return {
				reducerPath: t,
				getSelectors: i,
				get selectors() {
					return i(r);
				},
				selectSlice: r
			};
		}
		let g = {
			name: n,
			reducer: p,
			actions: o.actionCreators,
			caseReducers: o.sliceCaseReducersByName,
			getInitialState: m,
			...h(r),
			injectInto(e, { reducerPath: t, ...n } = {}) {
				let i = t ?? r;
				return e.inject({
					reducerPath: i,
					reducer: p
				}, n), {
					...g,
					...h(i, !0)
				};
			}
		};
		return g;
	};
}
function Gs(e, t, n, r) {
	function i(i, ...a) {
		let o = t(i);
		return o === void 0 && r && (o = n()), e(o, ...a);
	}
	return i.unwrapped = e, i;
}
var Ks = /* @__PURE__ */ Ws();
function qs() {
	function e(e, t) {
		return {
			_reducerDefinitionType: "asyncThunk",
			payloadCreator: e,
			...t
		};
	}
	return e.withTypes = () => e, {
		reducer(e) {
			return Object.assign({ [e.name](...t) {
				return e(...t);
			} }[e.name], { _reducerDefinitionType: "reducer" });
		},
		preparedReducer(e, t) {
			return {
				_reducerDefinitionType: "reducerWithPrepare",
				prepare: e,
				reducer: t
			};
		},
		asyncThunk: e
	};
}
function Js({ type: e, reducerName: t, createNotation: n }, r, i) {
	let a, o;
	if ("reducer" in r) {
		if (n && !Xs(r)) throw Error(Nc(17));
		a = r.reducer, o = r.prepare;
	} else a = r;
	i.addCase(e, a).exposeCaseReducer(t, a).exposeAction(t, o ? ws(e, o) : ws(e));
}
function Ys(e) {
	return e._reducerDefinitionType === "asyncThunk";
}
function Xs(e) {
	return e._reducerDefinitionType === "reducerWithPrepare";
}
function Zs({ type: e, reducerName: t }, n, r, i) {
	if (!i) throw Error(Nc(18));
	let { payloadCreator: a, fulfilled: o, pending: s, rejected: c, settled: l, options: u } = n, d = i(e, a, u);
	r.exposeAction(t, d), o && r.addCase(d.fulfilled, o), s && r.addCase(d.pending, s), c && r.addCase(d.rejected, c), l && r.addMatcher(d.settled, l), r.exposeCaseReducer(t, {
		fulfilled: o || Qs,
		pending: s || Qs,
		rejected: c || Qs,
		settled: l || Qs
	});
}
function Qs() {}
var $s = "task", ec = "listener", tc = "completed", nc = "cancelled", rc = `task-${nc}`, ic = `task-${tc}`, ac = `${ec}-${nc}`, oc = `${ec}-${tc}`, sc = class {
	code;
	name = "TaskAbortError";
	message;
	constructor(e) {
		this.code = e, this.message = `${$s} ${nc} (reason: ${e})`;
	}
}, cc = (e, t) => {
	if (typeof e != "function") throw TypeError(Nc(32));
}, lc = () => {}, uc = (e, t = lc) => (e.catch(t), e), dc = (e, t) => (e.addEventListener("abort", t, { once: !0 }), () => e.removeEventListener("abort", t)), fc = (e) => {
	if (e.aborted) throw new sc(e.reason);
};
function pc(e, t) {
	let n = lc;
	return new Promise((r, i) => {
		let a = () => i(new sc(e.reason));
		e.aborted ? (uc(t), a()) : (n = dc(e, a), t.finally(() => n()).then(r, i));
	}).finally(() => {
		n = lc;
	});
}
var mc = async (e, t) => {
	try {
		return await Promise.resolve(), {
			status: "ok",
			value: await e()
		};
	} catch (e) {
		return {
			status: e instanceof sc ? "cancelled" : "rejected",
			error: e
		};
	} finally {
		t?.();
	}
}, hc = (e) => (t) => uc(pc(e, t).then((t) => (fc(e), t))), gc = (e) => {
	let t = hc(e);
	return (e) => {
		let n;
		return uc(t(new Promise((t) => {
			n = setTimeout(t, e);
		})).finally(() => clearTimeout(n)));
	};
}, { assign: _c } = Object, vc = {}, yc = "listenerMiddleware", bc = async (e) => {
	for (; e.size;) await Promise.all(e);
}, xc = (e, t, n, r) => (i, a) => {
	cc(i, "taskExecutor");
	let o = new AbortController(), { signal: s } = o, c = dc(e, () => o.abort(e.reason)), l = mc(async () => {
		fc(e), fc(s);
		let t = /* @__PURE__ */ new Set(), a;
		try {
			a = await i({
				getState: n.getState,
				dispatch: n.dispatch,
				pause: hc(s),
				delay: gc(s),
				signal: s,
				fork: xc(s, t, n, r)
			});
		} finally {
			await bc(t);
		}
		return fc(s), a;
	}, () => {
		c(), o.abort(ic);
	}), u = lc, d = uc(new Promise((t, n) => {
		let r = () => n(new sc(e.reason));
		e.aborted ? r() : (u = dc(e, r), l.then(t));
	}).finally(() => {
		u(), u = lc;
	}));
	if (a?.autoJoin) {
		let e = l.then((n) => {
			t.delete(e), n.status === "rejected" && Dc(r, n.error, { raisedBy: "fork" });
		});
		t.add(e);
	}
	return {
		result: d,
		cancel() {
			o.abort(rc);
		}
	};
}, Sc = (e, t, n, r) => {
	let i = async (i, a) => {
		fc(t);
		let { timeout: o, checkCurrent: s = !1 } = typeof a == "number" ? { timeout: a } : a ?? {}, c = lc, l = [new Promise((t, a) => {
			if (s) {
				let e = r();
				if (i(n, e, e)) {
					t([
						n,
						e,
						e
					]);
					return;
				}
			}
			let o = e({
				predicate: i,
				effect: (e, n) => {
					n.unsubscribe(), t([
						e,
						n.getState(),
						n.getOriginalState()
					]);
				}
			});
			c = () => {
				o(), a();
			};
		})], u;
		o != null && l.push(new Promise((e) => {
			u = setTimeout(e, o, null);
		}));
		try {
			let e = await pc(t, Promise.race(l));
			return fc(t), e;
		} finally {
			clearTimeout(u), c();
		}
	};
	return ((e, t) => uc(i(e, t)));
}, Cc = (e) => {
	let { type: t, actionCreator: n, matcher: r, predicate: i, effect: a } = e;
	if (t) i = ws(t).match;
	else if (n) t = n.type, i = n.match;
	else if (r) i = r;
	else if (!i) throw Error(Nc(21));
	return cc(a, "options.listener"), {
		predicate: i,
		type: t,
		effect: a
	};
}, wc = /* @__PURE__ */ _c((e) => {
	let { type: t, predicate: n, effect: r } = Cc(e);
	return {
		id: Vs(),
		effect: r,
		type: t,
		predicate: n,
		pending: /* @__PURE__ */ new Set(),
		unsubscribe: () => {
			throw Error(Nc(22));
		}
	};
}, { withTypes: () => wc }), Tc = (e, t) => {
	let { type: n, effect: r, predicate: i } = Cc(t);
	return Array.from(e.values()).find((e) => (typeof n == "string" ? e.type === n : e.predicate === i) && e.effect === r);
}, Ec = (e, t) => {
	e.unsubscribe(), t?.cancelActive && e.pending.forEach((e) => {
		e.abort(ac);
	});
};
function Dc(e, t, n) {
	try {
		e(t, n);
	} catch (e) {
		setTimeout(() => {
			throw e;
		}, 0);
	}
}
var Oc = /* @__PURE__ */ _c(/* @__PURE__ */ ws(`${yc}/add`), { withTypes: () => Oc }), kc = /* @__PURE__ */ ws(`${yc}/removeAll`), Ac = /* @__PURE__ */ _c(/* @__PURE__ */ ws(`${yc}/remove`), { withTypes: () => Ac }), jc = (...e) => {
	console.error(`${yc}/error`, ...e);
}, Mc = (e = {}) => {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set(), { extra: r, onError: i = jc } = e;
	cc(i, "onError");
	let a, o = () => {
		if (!a) {
			let e = Array.from(t.values()), n = /* @__PURE__ */ new Set(), r = !1;
			for (let t of e) typeof t.type == "string" ? n.add(t.type) : r = !0;
			a = {
				entries: e,
				types: n,
				anyType: r
			};
		}
		return a;
	}, s = (e) => {
		t.has(e.id) || (t.set(e.id, e), a = void 0);
	}, c = (e) => (e.unsubscribe = () => {
		t.delete(e.id) && (a = void 0);
	}, s(e), (t) => Ec(e, t)), l = ((e) => {
		let n = Tc(t, e) ?? wc(e);
		return c(n);
	});
	_c(l, { withTypes: () => l });
	let u = (e) => {
		let n = Tc(t, e);
		return n && Ec(n, e), !!n;
	};
	_c(u, { withTypes: () => u });
	let d = async (e, t, a, o) => {
		let c = new AbortController(), { signal: u } = c, d = Sc(l, u, t, a.getState), f = /* @__PURE__ */ new Set();
		try {
			e.pending.add(c), n.add(c), await e.effect(t, _c({}, a, {
				getOriginalState: o,
				condition: (e, t) => d(e, t).then(Boolean),
				take: d,
				delay: gc(u),
				pause: hc(u),
				extra: r,
				signal: u,
				fork: xc(u, f, a, i),
				unsubscribe: e.unsubscribe,
				subscribe: () => {
					s(e);
				},
				cancelActiveListeners: () => {
					e.pending.forEach((e, t, n) => {
						e !== c && (e.abort(ac), n.delete(e));
					});
				},
				cancel: () => {
					c.abort(ac), e.pending.delete(c);
				},
				throwIfCancelled: () => {
					fc(u);
				}
			}));
		} catch (e) {
			e instanceof sc || Dc(i, e, { raisedBy: "effect" });
		} finally {
			await bc(f), c.abort(oc), n.delete(c), e.pending.delete(c);
		}
	}, f = () => {
		n.forEach((e) => {
			e.abort(ac);
		}), t.clear(), a = void 0;
	};
	return {
		middleware: (e) => (t) => (n) => {
			if (!Wa(n)) return t(n);
			if (Oc.match(n)) return l(n.payload);
			if (kc.match(n)) {
				f();
				return;
			}
			if (Ac.match(n)) return u(n.payload);
			let r = e.getState(), a = () => {
				if (r === vc) throw Error(Nc(23));
				return r;
			}, s;
			try {
				s = t(n);
				let { entries: c, types: l, anyType: u } = o();
				if (u || l.has(n.type)) {
					let t = e.getState();
					for (let o of c) {
						if (typeof o.type == "string" && o.type !== n.type) continue;
						let s = !1;
						try {
							s = o.predicate(n, t, r);
						} catch (e) {
							Dc(i, e, { raisedBy: "predicate" });
						}
						s && d(o, n, e, a);
					}
				}
			} finally {
				r = vc;
			}
			return s;
		},
		startListening: l,
		stopListening: u,
		clearListeners: f
	};
};
function Nc(e) {
	return `Minified Redux Toolkit error #${e}; visit https://redux-toolkit.js.org/Errors?code=${e} for the full message or use the non-minified dev environment for full errors. `;
}
// node_modules/recharts/es6/state/layoutSlice.js
var Pc = Ks({
	name: "chartLayout",
	initialState: {
		layoutType: "horizontal",
		width: 0,
		height: 0,
		margin: {
			top: 5,
			right: 5,
			bottom: 5,
			left: 5
		},
		scale: 1
	},
	reducers: {
		setLayout(e, t) {
			e.layoutType = t.payload;
		},
		setChartSize(e, t) {
			e.width = t.payload.width, e.height = t.payload.height;
		},
		setMargin(e, t) {
			e.margin.top = t.payload.top ?? 0, e.margin.right = t.payload.right ?? 0, e.margin.bottom = t.payload.bottom ?? 0, e.margin.left = t.payload.left ?? 0;
		},
		setScale(e, t) {
			e.scale = t.payload;
		}
	}
}), Fc = Pc.actions, Ic = Fc.setMargin, Lc = Fc.setLayout, Rc = Fc.setChartSize, zc = Fc.setScale, Bc = Pc.reducer;
// node_modules/recharts/es6/util/getSliced.js
function Vc(e, t, n) {
	return Array.isArray(e) ? e.slice(t, n + 1) : e;
}
// node_modules/recharts/es6/util/isWellBehavedNumber.js
function K(e) {
	return Number.isFinite(e);
}
function Hc(e) {
	return typeof e == "number" && e > 0 && Number.isFinite(e);
}
// node_modules/recharts/es6/util/ChartUtils.js
var Uc = ["ignoreDataEntryColors"];
function Wc(e, t) {
	if (e == null) return {};
	var n, r, i = Gc(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Gc(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function Kc(e, t) {
	return Zc(e) || Xc(e, t) || Jc(e, t) || qc();
}
function qc() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Jc(e, t) {
	if (e) {
		if (typeof e == "string") return Yc(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Yc(e, t) : void 0;
	}
}
function Yc(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Xc(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Zc(e) {
	if (Array.isArray(e)) return e;
}
function Qc(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function $c(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Qc(Object(n), !0).forEach(function(t) {
			el(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Qc(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function el(e, t, n) {
	return (t = tl(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function tl(e) {
	var t = nl(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function nl(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function rl(e, t, n) {
	if (Oe(e) || Oe(t)) return n;
	if (xe(t)) return he(e, t, n);
	if (typeof t == "function") {
		var r = t(e);
		return r === void 0 ? n : r;
	}
	return n;
}
var il = (e, t, n) => {
	if (t && n) {
		var r = n.width, i = n.height, a = t.align, o = t.verticalAlign, s = t.layout, c = t.position, l = t.offset, u = l === void 0 ? 0 : l;
		if (c != null) {
			if (Be(c)) {
				if (c === "top" && L(e.top)) return $c($c({}, e), {}, { top: e.top + (i || 0) + u });
				if (c === "bottom" && L(e.bottom)) return $c($c({}, e), {}, { bottom: e.bottom + (i || 0) + u });
				if (c === "left" && L(e.left)) return $c($c({}, e), {}, { left: e.left + (r || 0) + u });
				if (c === "right" && L(e.right)) return $c($c({}, e), {}, { right: e.right + (r || 0) + u });
			}
			return e;
		}
		if ((s === "vertical" || s === "horizontal" && o === "middle") && a !== "center" && L(e[a])) return $c($c({}, e), {}, { [a]: e[a] + (r || 0) });
		if ((s === "horizontal" || s === "vertical" && a === "center") && o !== "middle" && L(e[o])) return $c($c({}, e), {}, { [o]: e[o] + (i || 0) });
	}
	return e;
}, al = (e, t) => e === "horizontal" && t === "xAxis" || e === "vertical" && t === "yAxis" || e === "centric" && t === "angleAxis" || e === "radial" && t === "radiusAxis", ol = (e, t, n, r) => {
	if (r) return e.map((e) => e.coordinate);
	var i, a, o = e.map((e) => (e.coordinate === t && (i = !0), e.coordinate === n && (a = !0), e.coordinate));
	return i || o.push(t), a || o.push(n), o;
}, sl = (e, t, n) => {
	if (!e) return null;
	var r = e.duplicateDomain, i = e.type, a = e.range, o = e.scale, s = e.realScaleType, c = e.isCategorical, l = e.categoricalDomain, u = e.tickCount, d = e.ticks, f = e.niceTicks, p = e.axisType;
	if (!o) return null;
	var m = s === "scaleBand" && o.bandwidth ? o.bandwidth() / 2 : 2, h = (t || n) && i === "category" && o.bandwidth ? o.bandwidth() / m : 0;
	return p === "angleAxis" && a && a.length >= 2 && (h = a[0] > a[1] ? 2 * h : 0), t && (d || f) ? (d || f || []).map((e, t) => {
		var n = r ? r.indexOf(e) : e, i = o.map(n);
		return K(i) ? {
			coordinate: i + h,
			value: e,
			offset: h,
			index: t
		} : null;
	}).filter(Ae) : c && l ? l.map((e, t) => {
		var n = o.map(e);
		return K(n) ? {
			coordinate: n + h,
			value: e,
			index: t,
			offset: h
		} : null;
	}).filter(Ae) : o.ticks && !n && u != null ? o.ticks(u).map((e, t) => {
		var n = o.map(e);
		return K(n) ? {
			coordinate: n + h,
			value: e,
			index: t,
			offset: h
		} : null;
	}).filter(Ae) : o.domain().map((e, t) => {
		var n = o.map(e);
		return K(n) ? {
			coordinate: n + h,
			value: r ? r[e] : e,
			index: t,
			offset: h
		} : null;
	}).filter(Ae);
}, cl = {
	sign: (e) => {
		var t = e.length;
		if (!(t <= 0)) {
			var n = e[0]?.length;
			if (!(n == null || n <= 0)) for (var r = 0; r < n; ++r) for (var i = 0, a = 0, o = 0; o < t; ++o) {
				var s = e[o]?.[r];
				if (s != null) {
					var c = s[1], l = s[0], u = ye(c) ? l : c;
					u >= 0 ? (s[0] = i, i += u, s[1] = i) : (s[0] = a, a += u, s[1] = a);
				}
			}
		}
	},
	expand: xn,
	none: gn,
	silhouette: Sn,
	wiggle: Cn,
	positive: (e) => {
		var t = e.length;
		if (!(t <= 0)) {
			var n = e[0]?.length;
			if (!(n == null || n <= 0)) for (var r = 0; r < n; ++r) for (var i = 0, a = 0; a < t; ++a) {
				var o = e[a]?.[r];
				if (o != null) {
					var s = ye(o[1]) ? o[0] : o[1];
					s >= 0 ? (o[0] = i, i += s, o[1] = i) : (o[0] = 0, o[1] = 0);
				}
			}
		}
	}
}, ll = (e, t, n) => {
	var r = cl[n] ?? gn, i = bn().keys(t).value((e, t) => Number(rl(e, t, 0))).order(_n).offset(r)(e);
	return i.forEach((n, r) => {
		n.forEach((n, i) => {
			var a = rl(e[i], t[r], 0);
			Array.isArray(a) && a.length === 2 && L(a[0]) && L(a[1]) && (n[0] = a[0], n[1] = a[1]);
		});
	}), i;
};
function ul(e, t, n, r) {
	var i = t?.[r];
	if (Oe(e)) return i;
	var a = rl(n, e);
	return i?.value === a ? i : t && De(t, "value", a);
}
function dl(e) {
	var t = e.axis, n = e.ticks, r = e.bandSize, i = e.entry, a = e.index, o = e.dataKey;
	if (t.type === "category") {
		var s = ul(t.dataKey, n, i, a);
		return s ? s.coordinate + r / 2 : null;
	}
	var c = rl(i, Oe(o) ? t.dataKey : o), l = t.scale.map(c);
	return L(l) ? l : null;
}
var fl = (e) => {
	var t = 1e400, n = -1e400;
	for (var r of e.flat(2)) L(r) && (t = Math.min(t, r), n = Math.max(n, r));
	return [t, n];
}, pl = (e) => [e[0] === 1e400 ? 0 : e[0], e[1] === -1e400 ? 0 : e[1]], ml = (e, t, n) => {
	if (e != null && Object.keys(e).length !== 0) return pl(Object.keys(e).reduce((r, i) => {
		var a = e[i];
		if (!a) return r;
		var o = a.stackedData.reduce((e, r) => {
			var i = fl(Vc(r, t, n));
			return !K(i[0]) || !K(i[1]) ? e : [Math.min(e[0], i[0]), Math.max(e[1], i[1])];
		}, [1e400, -1e400]);
		return [Math.min(o[0], r[0]), Math.max(o[1], r[1])];
	}, [1e400, -1e400]));
}, hl = /^dataMin[\s]*-[\s]*([0-9]+([.]{1}[0-9]+){0,1})$/, gl = /^dataMax[\s]*\+[\s]*([0-9]+([.]{1}[0-9]+){0,1})$/, _l = (e, t, n) => {
	if (e && e.scale && e.scale.bandwidth) {
		var r = e.scale.bandwidth();
		if (!n || r > 0) return r;
	}
	if (e && t && t.length >= 2) {
		for (var i = _a(t, (e) => e.coordinate), a = [], o = 0, s = 1, c = i.length; s < c; s++) {
			var l = (i[s]?.coordinate || 0) - (i[s - 1]?.coordinate || 0);
			a.push(l), o = Math.max(l, o);
		}
		var u = o * 1e-4, d = 1e400;
		for (var f of a) f > u && (d = Math.min(f, d));
		return d === 1e400 ? 0 : d;
	}
	var p = t?.length === 1 ? t[0] : void 0;
	if (n && e?.scale != null && p != null) {
		var m = Kc(e.scale.range(), 2), h = m[0], g = h === void 0 ? 0 : h, _ = m[1], v = _ === void 0 ? 0 : _, y = p.coordinate, b = 2 * Math.min(Math.abs(y - g), Math.abs(v - y));
		if (b > 0) return b;
	}
	return n ? void 0 : 0;
};
function vl(e) {
	var t = e.tooltipEntrySettings, n = e.dataKey, r = e.payload, i = e.value, a = e.name;
	return t.ignoreDataEntryColors, $c($c({}, Wc(t, Uc)), {}, {
		dataKey: n,
		payload: r,
		value: i,
		name: a
	});
}
function yl(e, t) {
	if (e != null) return String(e);
	if (typeof t == "string") return t;
}
var bl = (e, t) => {
	if (t === "horizontal") return e.relativeX;
	if (t === "vertical") return e.relativeY;
}, xl = (e, t) => t === "centric" ? e.angle : e.radius, Sl = (e) => e.layout.width, Cl = (e) => e.layout.height, wl = (e) => e.layout.margin, Tl = H((e) => e.cartesianAxis.xAxis, (e) => Object.values(e)), El = H((e) => e.cartesianAxis.yAxis, (e) => Object.values(e)), Dl = "data-recharts-item-index";
// node_modules/recharts/es6/state/selectors/selectChartOffsetInternal.js
function Ol(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function kl(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Ol(Object(n), !0).forEach(function(t) {
			Al(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Ol(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Al(e, t, n) {
	return (t = jl(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function jl(e) {
	var t = Ml(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Ml(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var Nl = (e) => e.brush.height;
function Pl(e) {
	return El(e).reduce((e, t) => t.orientation === "left" && !t.mirror && !t.hide ? e + (typeof t.width == "number" ? t.width : 60) : e, 0);
}
function Fl(e) {
	return El(e).reduce((e, t) => t.orientation === "right" && !t.mirror && !t.hide ? e + (typeof t.width == "number" ? t.width : 60) : e, 0);
}
function Il(e) {
	return Tl(e).reduce((e, t) => t.orientation === "top" && !t.mirror && !t.hide ? e + (typeof t.height == "number" ? t.height : 30) : e, 0);
}
function Ll(e) {
	return Tl(e).reduce((e, t) => t.orientation === "bottom" && !t.mirror && !t.hide ? e + (typeof t.height == "number" ? t.height : 30) : e, 0);
}
var q = H([
	Sl,
	Cl,
	wl,
	Nl,
	Pl,
	Fl,
	Il,
	Ll,
	va,
	ya
], (e, t, n, r, i, a, o, s, c, l) => {
	var u = {
		left: (n.left || 0) + i,
		right: (n.right || 0) + a
	}, d = kl(kl({}, {
		top: (n.top || 0) + o,
		bottom: (n.bottom || 0) + s
	}), u), f = d.bottom;
	d.bottom += r, d = il(d, c, l);
	var p = e - d.left - d.right, m = t - d.top - d.bottom;
	return kl(kl({ brushBottom: f }, d), {}, {
		width: Math.max(p, 0),
		height: Math.max(m, 0)
	});
}), Rl = H(q, (e) => ({
	x: e.left,
	y: e.top,
	width: e.width,
	height: e.height
})), zl = H(Sl, Cl, (e, t) => ({
	x: 0,
	y: 0,
	width: e,
	height: t
})), Bl = /*#__PURE__*/ (0, S.createContext)(null), Vl = () => (0, S.useContext)(Bl) != null, Hl = (e) => e.brush, Ul = H([
	Hl,
	q,
	wl
], (e, t, n) => ({
	height: e.height,
	x: L(e.x) ? e.x : t.left,
	y: L(e.y) ? e.y : t.top + t.height + t.brushBottom - (n?.bottom || 0),
	width: L(e.width) ? e.width : t.width
})), Wl = function(e, t) {
	var n = [...arguments].slice(2);
	if (typeof console < "u" && console.warn && (t === void 0 && console.warn("LogUtils requires an error message argument"), !e)) {
		if (t === void 0) console.warn("Minified exception occurred; use the non-minified dev environment for the full error message and additional helpful warnings.");
		else {
			var r = 0;
			console.warn(t.replace(/%s/g, () => n[r++]));
		}
	}
}, Gl = {
	width: "100%",
	height: "100%",
	debounce: 0,
	minWidth: 0,
	initialDimension: {
		width: -1,
		height: -1
	}
}, Kl = (e, t, n) => {
	var r = n.width, i = r === void 0 ? Gl.width : r, a = n.height, o = a === void 0 ? Gl.height : a, s = n.aspect, c = n.maxHeight, l = be(i) ? e : Number(i), u = be(o) ? t : Number(o);
	return s && s > 0 && (l ? u = l / s : u && (l = u * s), c && u != null && u > c && (u = c)), {
		calculatedWidth: l,
		calculatedHeight: u
	};
}, ql = {
	width: 0,
	height: 0,
	overflow: "visible"
}, Jl = {
	width: 0,
	overflowX: "visible"
}, Yl = {
	height: 0,
	overflowY: "visible"
}, Xl = {}, Zl = (e) => {
	var t = e.width, n = e.height, r = be(t), i = be(n);
	return r && i ? ql : r ? Jl : i ? Yl : Xl;
};
function Ql(e) {
	var t = e.width, n = e.height, r = e.aspect, i = t, a = n;
	return i === void 0 && a === void 0 ? (i = Gl.width, a = Gl.height) : i === void 0 ? i = r && r > 0 ? void 0 : Gl.width : a === void 0 && (a = r && r > 0 ? void 0 : Gl.height), {
		width: i,
		height: a
	};
}
// node_modules/recharts/es6/component/ResponsiveContainer.js
var $l = [
	"aspect",
	"initialDimension",
	"width",
	"height",
	"minWidth",
	"minHeight",
	"maxHeight",
	"children",
	"debounce",
	"id",
	"className",
	"onResize",
	"style"
];
function eu() {
	return eu = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, eu.apply(null, arguments);
}
function tu(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function nu(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? tu(Object(n), !0).forEach(function(t) {
			ru(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : tu(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function ru(e, t, n) {
	return (t = iu(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function iu(e) {
	var t = au(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function au(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function ou(e, t) {
	return du(e) || uu(e, t) || cu(e, t) || su();
}
function su() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function cu(e, t) {
	if (e) {
		if (typeof e == "string") return lu(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? lu(e, t) : void 0;
	}
}
function lu(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function uu(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function du(e) {
	if (Array.isArray(e)) return e;
}
function fu(e, t) {
	if (e == null) return {};
	var n, r, i = pu(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function pu(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var mu = /*#__PURE__*/ (0, S.createContext)(Gl.initialDimension);
function hu(e) {
	return Hc(e.width) && Hc(e.height);
}
function gu(e) {
	var t = e.children, n = e.width, r = e.height, i = (0, S.useMemo)(() => ({
		width: n,
		height: r
	}), [n, r]);
	return hu(i) ? /*#__PURE__*/ S.createElement(mu.Provider, { value: i }, t) : null;
}
var _u = () => (0, S.useContext)(mu), vu = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.aspect, r = e.initialDimension, i = r === void 0 ? Gl.initialDimension : r, a = e.width, o = e.height, s = e.minWidth, c = s === void 0 ? Gl.minWidth : s, l = e.minHeight, u = e.maxHeight, d = e.children, f = e.debounce, p = f === void 0 ? Gl.debounce : f, m = e.id, h = e.className, g = e.onResize, _ = e.style, v = _ === void 0 ? {} : _, b = fu(e, $l), x = (0, S.useRef)(null);
	(0, S.useImperativeHandle)(t, () => x.current);
	var C = ou(Na({
		box: "content-box",
		initialSize: i,
		observe: !0,
		measureWithoutResizeObserver: !1,
		throttleMs: p,
		onResize: (e) => g?.(e.width, e.height)
	}), 2), w = C[0], T = w.width, E = w.height, D = C[1], O = (0, S.useCallback)((e) => {
		x.current = e, D(e);
	}, [D]);
	Wl(!n || n > 0, "The aspect(%s) must be greater than zero.", n);
	var k = Kl(T, E, {
		width: a,
		height: o,
		aspect: n,
		maxHeight: u
	}), A = k.calculatedWidth, j = k.calculatedHeight;
	return Wl(T < 0 || E < 0 || A != null && A > 0 || j != null && j > 0, "The width(%s) and height(%s) of chart should be greater than 0,\n       please check the style of container, or the props width(%s) and height(%s),\n       or add a minWidth(%s) or minHeight(%s) or use aspect(%s) to control the\n       height and width.", A, j, a, o, c, l, n), /*#__PURE__*/ S.createElement("div", eu({
		id: m ? `${m}` : void 0,
		className: y("recharts-responsive-container", h),
		style: nu(nu({}, v), {}, {
			width: a,
			height: o,
			minWidth: c,
			minHeight: l,
			maxHeight: u
		}),
		ref: O
	}, b), /*#__PURE__*/ S.createElement("div", { style: Zl({
		width: a,
		height: o
	}) }, /*#__PURE__*/ S.createElement(gu, {
		width: A,
		height: j
	}, d)));
}), yu = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = _u();
	if (Hc(n.width) && Hc(n.height)) return e.children;
	var r = Ql({
		width: e.width,
		height: e.height,
		aspect: e.aspect
	}), i = r.width, a = r.height, o = Kl(void 0, void 0, {
		width: i,
		height: a,
		aspect: e.aspect,
		maxHeight: e.maxHeight
	}), s = o.calculatedWidth, c = o.calculatedHeight;
	return L(s) && L(c) ? /*#__PURE__*/ S.createElement(gu, {
		width: s,
		height: c
	}, e.children) : /*#__PURE__*/ S.createElement(vu, eu({}, e, {
		width: i,
		height: a,
		ref: t
	}));
}), bu = () => {
	var e = Vl(), t = B(Rl), n = B(Ul), r = B(Hl)?.padding;
	return !e || !n || !r ? t : {
		width: n.width - r.left - r.right,
		height: n.height - r.top - r.bottom,
		x: r.left,
		y: r.top
	};
}, xu = {
	top: 0,
	bottom: 0,
	left: 0,
	right: 0,
	width: 0,
	height: 0,
	brushBottom: 0
}, Su = () => B(q) ?? xu, Cu = () => B(Sl), wu = () => B(Cl), J = (e) => e.layout.layoutType, Tu = () => B(J), Eu = () => {
	var e = Tu();
	if (e === "horizontal" || e === "vertical") return e;
}, Du = (e) => {
	var t = e.layout.layoutType;
	if (t === "centric" || t === "radial") return t;
}, Ou = () => Tu() !== void 0, ku = (e) => {
	var t = Ki(), n = Vl(), r = e.width, i = e.height, a = _u(), o = r, s = i;
	return a && (o = a.width > 0 ? a.width : r, s = a.height > 0 ? a.height : i), (0, S.useEffect)(() => {
		!n && Hc(o) && Hc(s) && t(Rc({
			width: o,
			height: s
		}));
	}, [
		t,
		n,
		o,
		s
	]), null;
}, Au = Ks({
	name: "legend",
	initialState: {
		settings: {
			layout: "horizontal",
			align: "center",
			verticalAlign: "bottom",
			itemSorter: "value",
			position: void 0,
			offset: 0
		},
		size: {
			width: 0,
			height: 0
		},
		payload: []
	},
	reducers: {
		setLegendSize(e, t) {
			e.size.width = t.payload.width, e.size.height = t.payload.height;
		},
		setLegendSettings(e, t) {
			e.settings.align = t.payload.align, e.settings.layout = t.payload.layout, e.settings.verticalAlign = t.payload.verticalAlign, e.settings.itemSorter = t.payload.itemSorter, e.settings.position = t.payload.position, e.settings.offset = t.payload.offset;
		},
		addLegendPayload: {
			reducer(e, t) {
				e.payload.push(G(t.payload));
			},
			prepare: js()
		},
		replaceLegendPayload: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next, a = _s(e).payload.indexOf(G(r));
				a > -1 && (e.payload[a] = G(i));
			},
			prepare: js()
		},
		removeLegendPayload: {
			reducer(e, t) {
				var n = _s(e).payload.indexOf(G(t.payload));
				n > -1 && e.payload.splice(n, 1);
			},
			prepare: js()
		}
	}
}), ju = Au.actions;
ju.setLegendSize, ju.setLegendSettings;
var Mu = ju.addLegendPayload, Nu = ju.replaceLegendPayload, Pu = ju.removeLegendPayload, Fu = Au.reducer, Iu = /* @__PURE__ */ o(((e) => {
	var t = p();
	t.useSyncExternalStore, t.useRef, t.useEffect, t.useMemo, t.useDebugValue;
}));
(/* @__PURE__ */ o(((e, t) => {
	t.exports = Iu();
})))();
function Lu(e) {
	e();
}
function Ru() {
	let e = null, t = null;
	return {
		clear() {
			e = null, t = null;
		},
		notify() {
			Lu(() => {
				let t = e;
				for (; t;) t.callback(), t = t.next;
			});
		},
		get() {
			let t = [], n = e;
			for (; n;) t.push(n), n = n.next;
			return t;
		},
		subscribe(n) {
			let r = !0, i = t = {
				callback: n,
				next: null,
				prev: t
			};
			return i.prev ? i.prev.next = i : e = i, function() {
				r && e !== null && (r = !1, i.next ? i.next.prev = i.prev : t = i.prev, i.prev ? i.prev.next = i.next : e = i.next);
			};
		}
	};
}
var zu = {
	notify() {},
	get: () => []
};
function Bu(e, t) {
	let n, r = zu, i = 0, a = !1;
	function o(e) {
		u();
		let t = r.subscribe(e), n = !1;
		return () => {
			n || (n = !0, t(), d());
		};
	}
	function s() {
		r.notify();
	}
	function c() {
		m.onStateChange && m.onStateChange();
	}
	function l() {
		return a;
	}
	function u() {
		i++, n || (n = t ? t.addNestedSub(c) : e.subscribe(c), r = Ru());
	}
	function d() {
		i--, n && i === 0 && (n(), n = void 0, r.clear(), r = zu);
	}
	function f() {
		a || (a = !0, u());
	}
	function p() {
		a && (a = !1, d());
	}
	let m = {
		addNestedSub: o,
		notifyNestedSubs: s,
		handleChangeWrapper: c,
		isSubscribed: l,
		trySubscribe: f,
		tryUnsubscribe: p,
		getListeners: () => r
	};
	return m;
}
var Vu = typeof window < "u" && window.document !== void 0 && window.document.createElement !== void 0, Hu = typeof navigator < "u" && navigator.product === "ReactNative", Uu = Vu || Hu ? S.useLayoutEffect : S.useEffect;
function Wu(e, t) {
	return e === t ? e !== 0 || t !== 0 || 1 / e == 1 / t : e !== e && t !== t;
}
function Gu(e, t) {
	if (Wu(e, t)) return !0;
	if (typeof e != "object" || !e || typeof t != "object" || !t) return !1;
	let n = Object.keys(e), r = Object.keys(t);
	if (n.length !== r.length) return !1;
	for (let r = 0; r < n.length; r++) if (!Object.prototype.hasOwnProperty.call(t, n[r]) || !Wu(e[n[r]], t[n[r]])) return !1;
	return !0;
}
var Ku = /* @__PURE__ */ Symbol.for("react-redux-context"), qu = typeof globalThis < "u" ? globalThis : {};
function Ju() {
	if (!S.createContext) return {};
	let e = qu[Ku] ??= /* @__PURE__ */ new Map(), t = e.get(S.createContext);
	return t || (t = S.createContext(null), e.set(S.createContext, t)), t;
}
var Yu = /*#__PURE__*/ Ju();
function Xu(e) {
	let { children: t, context: n, serverState: r, store: i } = e, a = S.useMemo(() => {
		let e = Bu(i);
		return {
			store: i,
			subscription: e,
			getServerState: r == null ? void 0 : () => r
		};
	}, [i, r]), o = S.useMemo(() => i.getState(), [i]);
	Uu(() => {
		let { subscription: e } = a;
		return e.onStateChange = e.notifyNestedSubs, e.trySubscribe(), o !== i.getState() && e.notifyNestedSubs(), () => {
			e.tryUnsubscribe(), e.onStateChange = void 0;
		};
	}, [a, o]);
	let s = n || Yu;
	return /* @__PURE__ */ S.createElement(s.Provider, { value: a }, t);
}
// node_modules/recharts/es6/util/propsAreEqual.js
var Zu = /* @__PURE__ */ new Set([
	"axisLine",
	"tickLine",
	"activeBar",
	"activeDot",
	"activeLabel",
	"activeShape",
	"allowEscapeViewBox",
	"background",
	"cursor",
	"dot",
	"label",
	"line",
	"margin",
	"padding",
	"position",
	"shape",
	"style",
	"tick",
	"wrapperStyle",
	"radius",
	"throttledEvents"
]);
function Qu(e, t) {
	return e == null && t == null ? !0 : typeof e == "number" && typeof t == "number" ? e === t || e !== e && t !== t : e === t;
}
function Y(e, t) {
	for (var n of /* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])) if (Zu.has(n)) {
		if (e[n] == null && t[n] == null) continue;
		if (!Gu(e[n], t[n])) return !1;
	} else if (!Qu(e[n], t[n])) return !1;
	return !0;
}
var X = 1e-6;
function Z(e, t) {
	return e === t ? !0 : e == null || t == null ? !1 : Number.isNaN(e) && Number.isNaN(t) ? !0 : Math.abs(e - t) < X;
}
function $u(e, t) {
	return typeof e == "number" && typeof t == "number" ? Z(e, t) : e instanceof Date && t instanceof Date ? e.getTime() === t.getTime() : Object.is(e, t);
}
function ed(e, t) {
	return e === t ? !0 : e == null || t == null || e.length !== t.length ? !1 : e.every((e, n) => $u(e, t[n]));
}
function td(e, t) {
	return e === t ? !0 : e == null || t == null ? !1 : ed(e.domain(), t.domain()) && ed(e.range(), t.range()) && Z(e.bandwidth?.call(e), t.bandwidth?.call(t));
}
function nd(e, t) {
	return e == null || e.length !== t.length ? !1 : e.every((e, n) => {
		var r = t[n];
		return r != null && e.value === r.value && Z(e.coordinate, r.coordinate) && Z(e.offset, r.offset) && e.index === r.index;
	});
}
// node_modules/recharts/es6/component/DefaultTooltipContent.js
function rd() {
	return rd = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, rd.apply(null, arguments);
}
function id(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function ad(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? id(Object(n), !0).forEach(function(t) {
			od(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : id(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function od(e, t, n) {
	return (t = sd(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function sd(e) {
	var t = cd(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function cd(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function ld(e, t) {
	return md(e) || pd(e, t) || dd(e, t) || ud();
}
function ud() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function dd(e, t) {
	if (e) {
		if (typeof e == "string") return fd(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? fd(e, t) : void 0;
	}
}
function fd(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function pd(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function md(e) {
	if (Array.isArray(e)) return e;
}
function hd(e) {
	return Array.isArray(e) && xe(e[0]) && xe(e[1]) ? e.join(" ~ ") : e;
}
var gd = {
	contentStyle: {
		margin: 0,
		padding: 10,
		backgroundColor: "#fff",
		border: "1px solid #ccc",
		whiteSpace: "nowrap"
	},
	itemStyle: {
		display: "block",
		paddingTop: 4,
		paddingBottom: 4,
		color: "#000"
	},
	labelStyle: { margin: 0 }
}, _d = {
	separator: " : ",
	accessibilityLayer: !1
};
function vd(e, t) {
	return t == null ? e : _a(e, t);
}
var yd = (e) => {
	var t = Or((e) => ({
		typography: e.typography,
		tooltip: e.tooltip
	}), {}, { tooltip: gd }), n = e.separator, r = n === void 0 ? _d.separator : n, i = e.contentStyle, a = e.itemStyle, o = e.labelStyle, s = e.payload, c = e.formatter, l = e.itemSorter, u = e.wrapperClassName, d = e.labelClassName, f = e.label, p = e.labelFormatter, m = e.accessibilityLayer, h = m === void 0 ? _d.accessibilityLayer : m, g = t?.tooltip ?? {}, _ = t?.typography ?? {}, v = g.contentStyle ?? {}, b = g.itemStyle ?? {}, x = g.labelStyle ?? {}, C = () => {
		if (s && s.length) {
			var e = {
				padding: 0,
				margin: 0
			}, t = vd(s, l).map((e, t) => {
				if (!e || e.type === "none") return null;
				var n = e.formatter || c || hd, i = e.value, o = e.name, l = i, u = o;
				if (n) {
					var d = n(i, o, e, t, s);
					if (Array.isArray(d)) {
						var f = ld(d, 2);
						l = f[0], u = f[1];
					} else if (d != null) l = d;
					else return null;
				}
				var p = ad(ad(ad(ad({}, _), b), e.color ? { color: e.color } : {}), a);
				return /*#__PURE__*/ S.createElement("li", {
					className: "recharts-tooltip-item",
					key: `tooltip-item-${t}`,
					style: p
				}, xe(u) ? /*#__PURE__*/ S.createElement("span", { className: "recharts-tooltip-item-name" }, u) : null, xe(u) ? /*#__PURE__*/ S.createElement("span", { className: "recharts-tooltip-item-separator" }, r) : null, /*#__PURE__*/ S.createElement("span", { className: "recharts-tooltip-item-value" }, l), /*#__PURE__*/ S.createElement("span", { className: "recharts-tooltip-item-unit" }, e.unit || ""));
			});
			return /*#__PURE__*/ S.createElement("ul", {
				className: "recharts-tooltip-item-list",
				style: e
			}, t);
		}
		return null;
	}, w = ad(ad(ad({}, _), v), i), T = ad(ad(ad({}, _), x), o), E = !Oe(f), D = E ? f : "", O = y("recharts-default-tooltip", u), k = y("recharts-tooltip-label", d);
	E && p && s != null && (D = p(f, s));
	var A = h ? {
		role: "status",
		"aria-live": "assertive"
	} : {};
	return /*#__PURE__*/ S.createElement("div", rd({
		className: O,
		style: w
	}, A), /*#__PURE__*/ S.createElement("p", {
		className: k,
		style: T
	}, /*#__PURE__*/ S.isValidElement(D) ? D : `${D}`), C());
}, bd = "recharts-tooltip-wrapper", xd = { visibility: "hidden" };
function Sd(e) {
	var t = e.coordinate, n = e.translateX, r = e.translateY;
	return y(bd, {
		[`${bd}-right`]: L(n) && t && L(t.x) && n >= t.x,
		[`${bd}-left`]: L(n) && t && L(t.x) && n < t.x,
		[`${bd}-bottom`]: L(r) && t && L(t.y) && r >= t.y,
		[`${bd}-top`]: L(r) && t && L(t.y) && r < t.y
	});
}
function Cd(e, t, n, r) {
	if (n != null && r <= n) {
		var i = t + n - r;
		return Math.max(Math.min(e, i), t);
	}
	return Math.max(e, t);
}
function wd(e) {
	var t = e.allowEscapeViewBox, n = e.coordinate, r = e.key, i = e.offset, a = e.position, o = e.reverseDirection, s = e.tooltipDimension, c = e.viewBox, l = e.viewBoxDimension;
	if (a && L(a[r])) return a[r];
	var u = n[r] - s - (i > 0 ? i : 0), d = n[r] + i;
	if (t[r]) return o[r] ? u : d;
	var f = c[r];
	return f == null ? 0 : o[r] ? Cd(u < f ? d : u, f, l, s) : l == null ? 0 : Cd(d + s > f + l ? u : d, f, l, s);
}
function Td(e) {
	var t = e.translateX, n = e.translateY;
	return { transform: e.useTranslate3d ? `translate3d(${t}px, ${n}px, 0)` : `translate(${t}px, ${n}px)` };
}
function Ed(e) {
	var t = e.allowEscapeViewBox, n = e.coordinate, r = e.offsetTop, i = e.offsetLeft, a = e.position, o = e.reverseDirection, s = e.tooltipBox, c = e.useTranslate3d, l = e.viewBox, u, d, f;
	return s && s.height > 0 && s.width > 0 && n ? (d = wd({
		allowEscapeViewBox: t,
		coordinate: n,
		key: "x",
		offset: i,
		position: a,
		reverseDirection: o,
		tooltipDimension: s.width,
		viewBox: l,
		viewBoxDimension: l.width
	}), f = wd({
		allowEscapeViewBox: t,
		coordinate: n,
		key: "y",
		offset: r,
		position: a,
		reverseDirection: o,
		tooltipDimension: s.height,
		viewBox: l,
		viewBoxDimension: l.height
	}), u = Td({
		translateX: d,
		translateY: f,
		useTranslate3d: c
	})) : u = xd, {
		cssProperties: u,
		cssClasses: Sd({
			translateX: d,
			translateY: f,
			coordinate: n
		})
	};
}
var Dd = {
	devToolsEnabled: !0,
	isSsr: !(typeof window < "u" && window.document && window.document.createElement && window.setTimeout)
};
// node_modules/recharts/es6/util/usePrefersReducedMotion.js
function Od(e, t) {
	return Nd(e) || Md(e, t) || Ad(e, t) || kd();
}
function kd() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Ad(e, t) {
	if (e) {
		if (typeof e == "string") return jd(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? jd(e, t) : void 0;
	}
}
function jd(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Md(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Nd(e) {
	if (Array.isArray(e)) return e;
}
function Pd() {
	var e = Od((0, S.useState)(() => Dd.isSsr || !window.matchMedia ? !1 : window.matchMedia("(prefers-reduced-motion: reduce)").matches), 2), t = e[0], n = e[1];
	return (0, S.useEffect)(() => {
		if (window.matchMedia) {
			var e = window.matchMedia("(prefers-reduced-motion: reduce)"), t = () => {
				n(e.matches);
			};
			return e.addEventListener("change", t), () => {
				e.removeEventListener("change", t);
			};
		}
	}, []), t;
}
// node_modules/recharts/es6/component/TooltipBoundingBox.js
function Fd(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Id(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Fd(Object(n), !0).forEach(function(t) {
			Ld(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Fd(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Ld(e, t, n) {
	return (t = Rd(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Rd(e) {
	var t = zd(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function zd(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function Bd(e, t) {
	return Gd(e) || Wd(e, t) || Hd(e, t) || Vd();
}
function Vd() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Hd(e, t) {
	if (e) {
		if (typeof e == "string") return Ud(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Ud(e, t) : void 0;
	}
}
function Ud(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Wd(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Gd(e) {
	if (Array.isArray(e)) return e;
}
function Kd(e) {
	if (!(e.prefersReducedMotion && e.isAnimationActive === "auto") && e.isAnimationActive && e.active) {
		var t = typeof e.animationEasing == "string" ? e.animationEasing : "ease";
		return `transform ${e.animationDuration}ms ${t}`;
	}
}
function qd(e) {
	return e != null && e.width > 0 && e.height > 0;
}
function Jd(e) {
	var t = Pd(), n = Bd(S.useState(() => ({
		dismissed: !1,
		dismissedAtCoordinate: {
			x: 0,
			y: 0
		}
	})), 2), r = n[0], i = n[1];
	S.useEffect(() => {
		var t = (t) => {
			t.key === "Escape" && i({
				dismissed: !0,
				dismissedAtCoordinate: {
					x: e.coordinate?.x ?? 0,
					y: e.coordinate?.y ?? 0
				}
			});
		};
		return document.addEventListener("keydown", t), () => {
			document.removeEventListener("keydown", t);
		};
	}, [e.coordinate?.x, e.coordinate?.y]), r.dismissed && ((e.coordinate?.x ?? 0) !== r.dismissedAtCoordinate.x || (e.coordinate?.y ?? 0) !== r.dismissedAtCoordinate.y) && i(Id(Id({}, r), {}, { dismissed: !1 }));
	var a = Bd(S.useState(null), 2), o = a[0], s = a[1];
	qd(e.lastBoundingBox) && e.lastBoundingBox !== o && s(e.lastBoundingBox);
	var c = qd(e.lastBoundingBox) ? e.lastBoundingBox : o, l = Ed({
		allowEscapeViewBox: e.allowEscapeViewBox,
		coordinate: e.coordinate,
		offsetLeft: typeof e.offset == "number" ? e.offset : e.offset.x,
		offsetTop: typeof e.offset == "number" ? e.offset : e.offset.y,
		position: e.position,
		reverseDirection: e.reverseDirection,
		tooltipBox: c,
		useTranslate3d: e.useTranslate3d,
		viewBox: e.viewBox
	}), u = l.cssClasses, d = l.cssProperties, f = Id(Id({}, e.hasPortalFromProps ? {} : Id(Id({ transition: Kd({
		prefersReducedMotion: t,
		isAnimationActive: e.isAnimationActive,
		active: e.active,
		animationDuration: e.animationDuration,
		animationEasing: e.animationEasing
	}) }, d), {}, {
		pointerEvents: "none",
		position: "absolute",
		top: 0,
		left: 0
	})), {}, { visibility: !r.dismissed && e.active && e.hasPayload ? "visible" : "hidden" }, e.wrapperStyle);
	return /*#__PURE__*/ S.createElement("div", {
		xmlns: "http://www.w3.org/1999/xhtml",
		tabIndex: -1,
		className: u,
		style: f,
		ref: e.innerRef
	}, e.children);
}
var Yd = /*#__PURE__*/ S.memo(Jd), Xd = () => B((e) => e.rootProps.accessibilityLayer) ?? !0;
// node_modules/recharts/es6/shape/Curve.js
function Zd() {
	return Zd = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, Zd.apply(null, arguments);
}
function Qd(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function $d(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Qd(Object(n), !0).forEach(function(t) {
			ef(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Qd(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function ef(e, t, n) {
	return (t = tf(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function tf(e) {
	var t = nf(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function nf(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var rf = {
	curveBasisClosed: Bt,
	curveBasisOpen: Ht,
	curveBasis: Rt,
	curveBumpX: mt,
	curveBumpY: ht,
	curveLinearClosed: Qt,
	curveLinear: ot,
	curveMonotoneX: sn,
	curveMonotoneY: cn,
	curveNatural: dn,
	curveStep: pn,
	curveStepAfter: hn,
	curveStepBefore: mn
}, af = (e) => K(e.x) && K(e.y), of = (e) => e.base != null && af(e.base) && af(e), sf = (e) => e.x, cf = (e) => e.y, lf = (e, t) => {
	if (typeof e == "function") return e;
	var n = `curve${ke(e)}`;
	if ((n === "curveMonotone" || n === "curveBump") && t) {
		var r = rf[`${n}${t === "vertical" ? "Y" : "X"}`];
		if (r) return r;
	}
	return rf[n] || ot;
}, uf = {
	connectNulls: !1,
	type: "linear"
}, df = (e) => {
	var t = e.type, n = t === void 0 ? uf.type : t, r = e.points, i = r === void 0 ? [] : r, a = e.baseLine, o = e.layout, s = e.connectNulls, c = s === void 0 ? uf.connectNulls : s, l = lf(n, o);
	if (Array.isArray(a)) {
		var u, d = i.map((e, t) => $d($d({}, e), {}, { base: a[t] }));
		return u = o === "vertical" ? ut().y(cf).x1(sf).x0((e) => e.base.x) : ut().x(sf).y1(cf).y0((e) => e.base.y), u.defined(of).curve(l)(c ? d.filter(of) : d);
	}
	var f = c ? i.filter(af) : i;
	return (o === "vertical" && L(a) ? ut().y(cf).x1(sf).x0(a) : L(a) ? ut().x(sf).y1(cf).y0(a) : lt().x(sf).y(cf)).defined(af).curve(l)(f);
}, ff = (e) => {
	var t = e.className, n = e.points, r = e.path, i = e.pathRef, a = Tu();
	if ((!n || !n.length) && !r) return null;
	var o = {
		type: e.type,
		points: e.points,
		baseLine: e.baseLine,
		layout: e.layout || a,
		connectNulls: e.connectNulls
	}, s = n && n.length ? df(o) : r;
	return /*#__PURE__*/ S.createElement("path", Zd({}, E(e), vr(e), {
		className: y("recharts-curve", t),
		d: s === null ? void 0 : s,
		ref: i
	}));
}, pf = (e) => {
	var t = e.fill;
	return typeof t == "object" && t ? /*#__PURE__*/ S.createElement($n, { fill: t }, (t) => /*#__PURE__*/ S.createElement(ff, Zd({}, e, { fill: t }))) : /*#__PURE__*/ S.createElement(ff, Zd({}, e, { fill: t }));
}, mf = [
	"x",
	"y",
	"top",
	"left",
	"width",
	"height",
	"className"
];
function hf() {
	return hf = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, hf.apply(null, arguments);
}
function gf(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function _f(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? gf(Object(n), !0).forEach(function(t) {
			vf(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : gf(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function vf(e, t, n) {
	return (t = yf(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function yf(e) {
	var t = bf(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function bf(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function xf(e, t) {
	if (e == null) return {};
	var n, r, i = Sf(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Sf(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var Cf = (e, t, n, r, i, a) => `M${e},${i}v${r}M${a},${t}h${n}`, wf = (e) => {
	var t = e.x, n = t === void 0 ? 0 : t, r = e.y, i = r === void 0 ? 0 : r, a = e.top, o = a === void 0 ? 0 : a, s = e.left, c = s === void 0 ? 0 : s, l = e.width, u = l === void 0 ? 0 : l, d = e.height, f = d === void 0 ? 0 : d, p = e.className, m = xf(e, mf), h = _f({
		x: n,
		y: i,
		top: o,
		left: c,
		width: u,
		height: f
	}, m);
	return !L(n) || !L(i) || !L(u) || !L(f) || !L(o) || !L(c) ? null : /*#__PURE__*/ S.createElement("path", hf({}, O(h), {
		className: y("recharts-cross", p),
		d: Cf(n, i, u, f, o, c)
	}));
};
// node_modules/recharts/es6/util/cursor/getCursorRectangle.js
function Tf(e, t, n, r) {
	var i = r / 2;
	return {
		x: e === "horizontal" ? t.x - i : n.left + .5,
		y: e === "horizontal" ? n.top + .5 : t.y - i,
		width: e === "horizontal" ? r : n.width - 1,
		height: e === "horizontal" ? n.height - 1 : r
	};
}
var Ef = (e, t) => [
	0,
	3 * e,
	3 * t - 6 * e,
	3 * e - 3 * t + 1
], Df = (e, t) => e.map((e, n) => e * t ** n).reduce((e, t) => e + t), Of = (e, t) => (n) => Df(Ef(e, t), n), kf = (e, t) => (n) => Df([...Ef(e, t).map((e, t) => e * t).slice(1), 0], n), Af = (e) => {
	var t, n = e.split("(");
	if (n.length !== 2 || n[0] !== "cubic-bezier") return null;
	var r = (t = n[1]) == null || (t = t.split(")")[0]) == null ? void 0 : t.split(",");
	if (r == null || r.length !== 4) return null;
	var i = r.map((e) => parseFloat(e));
	return [
		i[0],
		i[1],
		i[2],
		i[3]
	];
}, jf = function() {
	var e = [...arguments];
	if (e.length === 1) switch (e[0]) {
		case "linear": return [
			0,
			0,
			1,
			1
		];
		case "ease": return [
			.25,
			.1,
			.25,
			1
		];
		case "ease-in": return [
			.42,
			0,
			1,
			1
		];
		case "ease-out": return [
			0,
			0,
			.58,
			1
		];
		case "ease-in-out": return [
			.42,
			0,
			.58,
			1
		];
		default:
			var t = Af(e[0]);
			if (t) return t;
	}
	return e.length === 4 ? e : [
		0,
		0,
		1,
		1
	];
}, Mf = (e, t, n, r) => {
	var i = Of(e, n), a = Of(t, r), o = kf(e, n), s = (e) => e > 1 ? 1 : e < 0 ? 0 : e, c = (e) => {
		for (var t = e > 1 ? 1 : e, n = t, r = 0; r < 8; ++r) {
			var c = i(n) - t, l = o(n);
			if (Math.abs(c - t) < 1e-4 || l < 1e-4) return a(n);
			n = s(n - c / l);
		}
		return a(n);
	};
	return c.isStepper = !1, c;
}, Nf = function() {
	return Mf(...jf(...arguments));
}, Pf = function() {
	for (var e = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {}, t = e.stiff, n = t === void 0 ? 100 : t, r = e.damping, i = r === void 0 ? 8 : r, a = e.dt, o = a === void 0 ? 16.67 : a, s = 1, c = [0], l = 0, u = 0, d = 1e4, f = 0; f < d;) {
		var p = -(l - s) * n, m = u * i;
		if (u += (p - m) * o / 1e3, l += u * o / 1e3, c.push(l), Math.abs(l - s) < 1e-4 && Math.abs(u) < 1e-4) break;
		f++;
	}
	c[c.length - 1] = s;
	var h = c.length - 1;
	return (e) => {
		if (e <= 0) return 0;
		if (e >= 1) return s;
		var t = e * h, n = Math.floor(t), r = t - n;
		return (c[n] ?? 0) + ((c[n + 1] ?? 0) - (c[n] ?? 0)) * r;
	};
}, Ff = (e) => {
	if (typeof e == "string") switch (e) {
		case "ease":
		case "ease-in-out":
		case "ease-out":
		case "ease-in":
		case "linear": return Nf(e);
		case "spring": return Pf();
		default: if (e.split("(")[0] === "cubic-bezier") return Nf(e);
	}
	return typeof e == "function" ? e : null;
}, If = /*#__PURE__*/ (0, S.createContext)((e, t, n) => {
	var r, i = (a) => {
		var o = t.tick(a);
		if (t.getState() === "active") {
			if (n(t.getInterpolated()), t.getProgress() === 1) {
				t.complete(), r = void 0;
				return;
			}
			r = e.setTimeout(i, o);
		} else r = e.setTimeout(i, o);
	};
	return r = e.setTimeout(i, 0), () => r?.();
});
If.Provider;
function Lf(e) {
	var t = (0, S.useContext)(If);
	return (0, S.useMemo)(() => e ?? t, [e, t]);
}
// node_modules/recharts/es6/animation/AnimationHandle.js
function Rf(e, t, n) {
	return (t = zf(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function zf(e) {
	var t = Bf(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Bf(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var Vf = "init", Q = "pending", Hf = "active", Uf = "completed";
function Wf(e) {
	return Math.max(0, e);
}
var Gf = class {
	getAnimationStartedTime() {
		return this.animationStartedTime;
	}
	getBeginStartedTime() {
		return this.beginStartedTime;
	}
	constructor(e) {
		var t;
		Rf(this, "state", Vf), this.animationId = e.animationId, this.onAnimationEnd = e.onAnimationEnd, this.animationDuration = Wf(e.animationDuration), this.animationBegin = Wf(e.animationBegin), this.progress = 0, this.from = e.from, this.to = e.to, this.easing = e.easing, (t = e.onAnimationStart) == null || t.call(e);
	}
	getState() {
		return this.state;
	}
	getEasing() {
		return this.easing;
	}
	getAnimationDuration() {
		return this.animationDuration;
	}
	tick(e) {
		if (this.getState() === Vf) return this.state = Q, this.beginStartedTime = e, this.animationBegin;
		if (this.getState() === Q) {
			if (this.beginStartedTime == null) throw Error();
			var t = e - this.beginStartedTime;
			return t >= this.animationBegin ? (this.state = Hf, this.animationStartedTime = e, this.nextAnimationUpdate(0)) : Wf(this.animationBegin - t);
		}
		if (this.getState() === Hf) {
			if (this.animationStartedTime == null) throw Error();
			var n = e - this.animationStartedTime;
			return this.setProgress(n / this.animationDuration), this.nextAnimationUpdate(n);
		}
		return 0;
	}
	setProgress(e) {
		this.progress = Math.min(1, Math.max(0, e));
	}
	getProgress() {
		return this.progress;
	}
	complete() {
		if (this.progress = 1, this.state === "active") {
			var e;
			(e = this.onAnimationEnd) == null || e.call(this);
		}
		this.state = Uf;
	}
	getFrom() {
		return this.from;
	}
	getTo() {
		return this.to;
	}
	getAnimationId() {
		return this.animationId;
	}
	getAnimationBegin() {
		return this.animationBegin;
	}
}, Kf = class extends Gf {
	nextAnimationUpdate() {
		return 0;
	}
	getInterpolated() {
		return this.easing(Ee(this.getFrom(), this.getTo(), this.getProgress()));
	}
}, qf = class {
	setTimeout(e) {
		var t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, n = performance.now(), r = null, i = (a) => {
			a - n >= t ? e(a) : r = requestAnimationFrame(i);
		};
		return r = requestAnimationFrame(i), () => {
			r != null && cancelAnimationFrame(r);
		};
	}
};
// node_modules/recharts/es6/animation/JavascriptAnimate.js
function Jf(e, t) {
	return $f(e) || Qf(e, t) || Xf(e, t) || Yf();
}
function Yf() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Xf(e, t) {
	if (e) {
		if (typeof e == "string") return Zf(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Zf(e, t) : void 0;
	}
}
function Zf(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Qf(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function $f(e) {
	if (Array.isArray(e)) return e;
}
var ep = {
	begin: 0,
	duration: 1e3,
	easing: "ease",
	isActive: !0,
	canBegin: !0,
	onAnimationEnd: () => {},
	onAnimationStart: () => {}
}, tp = 0, np = 1;
function rp(e) {
	var t = Er(e, ep), n = t.animationId, r = t.isActive, i = t.canBegin, a = t.duration, o = t.easing, s = t.begin, c = t.onAnimationEnd, l = t.onAnimationStart, u = t.children, d = Pd(), f = r === "auto" ? !Dd.isSsr && !d : r, p = Lf(t.animationController), m = Jf((0, S.useState)(f ? tp : np), 2), h = m[0], g = m[1];
	return (0, S.useEffect)(() => {
		f || g(np);
	}, [f]), (0, S.useEffect)(() => {
		var e = Ff(o);
		return !f || !i || e == null ? je : p(new qf(), new Kf({
			animationId: n,
			easing: e,
			animationDuration: a,
			animationBegin: s,
			onAnimationStart: l,
			onAnimationEnd: c,
			from: tp,
			to: np
		}), g);
	}, [
		p,
		n,
		f,
		i,
		a,
		o,
		s,
		l,
		c
	]), u(Number(h));
}
// node_modules/recharts/es6/util/useAnimationId.js
function ip(e) {
	var t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "animation-", n = (0, S.useRef)(Ce(t)), r = (0, S.useRef)(e);
	return r.current !== e && (n.current = Ce(t), r.current = e), n.current;
}
// node_modules/recharts/es6/animation/util.js
var ap = (e) => e.replace(/([A-Z])/g, (e) => `-${e.toLowerCase()}`), op = (e, t, n) => e.map((e) => `${ap(e)} ${t}ms ${n}`).join(","), sp = ["radius"], cp = ["radius"], lp, up, dp, fp, pp, mp, hp, gp, _p, vp;
function yp(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function bp(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? yp(Object(n), !0).forEach(function(t) {
			xp(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : yp(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function xp(e, t, n) {
	return (t = Sp(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Sp(e) {
	var t = Cp(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Cp(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function wp() {
	return wp = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, wp.apply(null, arguments);
}
function Tp(e, t) {
	if (e == null) return {};
	var n, r, i = Ep(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Ep(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function Dp(e, t) {
	return Mp(e) || jp(e, t) || kp(e, t) || Op();
}
function Op() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function kp(e, t) {
	if (e) {
		if (typeof e == "string") return Ap(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Ap(e, t) : void 0;
	}
}
function Ap(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function jp(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Mp(e) {
	if (Array.isArray(e)) return e;
}
function Np(e, t) {
	return t ||= e.slice(0), Object.freeze(Object.defineProperties(e, { raw: { value: Object.freeze(t) } }));
}
var Pp = (e, t, n, r, i) => {
	var a = ge(n), o = ge(r), s = Math.min(Math.abs(a) / 2, Math.abs(o) / 2), c = o >= 0 ? 1 : -1, l = a >= 0 ? 1 : -1, u = +(o >= 0 && a >= 0 || o < 0 && a < 0), d;
	if (s > 0 && Array.isArray(i)) {
		for (var f = [
			0,
			0,
			0,
			0
		], p = 0, m = 4; p < m; p++) {
			var h = i[p] ?? 0;
			f[p] = h > s ? s : h;
		}
		d = _e(lp ||= Np([
			"M",
			",",
			""
		]), e, t + c * f[0]), f[0] > 0 && (d += _e(up ||= Np([
			"A ",
			",",
			",0,0,",
			",",
			",",
			""
		]), f[0], f[0], u, e + l * f[0], t)), d += _e(dp ||= Np([
			"L ",
			",",
			""
		]), e + n - l * f[1], t), f[1] > 0 && (d += _e(fp ||= Np([
			"A ",
			",",
			",0,0,",
			",\n        ",
			",",
			""
		]), f[1], f[1], u, e + n, t + c * f[1])), d += _e(pp ||= Np([
			"L ",
			",",
			""
		]), e + n, t + r - c * f[2]), f[2] > 0 && (d += _e(mp ||= Np([
			"A ",
			",",
			",0,0,",
			",\n        ",
			",",
			""
		]), f[2], f[2], u, e + n - l * f[2], t + r)), d += _e(hp ||= Np([
			"L ",
			",",
			""
		]), e + l * f[3], t + r), f[3] > 0 && (d += _e(gp ||= Np([
			"A ",
			",",
			",0,0,",
			",\n        ",
			",",
			""
		]), f[3], f[3], u, e, t + r - c * f[3])), d += "Z";
	} else if (s > 0 && i === +i && i > 0) {
		var g = Math.min(s, i);
		d = _e(_p ||= Np(/* @__PURE__ */ "M .,.\n            A .,.,0,0,.,.,.\n            L .,.\n            A .,.,0,0,.,.,.\n            L .,.\n            A .,.,0,0,.,.,.\n            L .,.\n            A .,.,0,0,.,.,. Z".split(".")), e, t + c * g, g, g, u, e + l * g, t, e + n - l * g, t, g, g, u, e + n, t + c * g, e + n, t + r - c * g, g, g, u, e + n - l * g, t + r, e + l * g, t + r, g, g, u, e, t + r - c * g);
	} else d = _e(vp ||= Np([
		"M ",
		",",
		" h ",
		" v ",
		" h ",
		" Z"
	]), e, t, n, r, -n);
	return d;
}, Fp = {
	x: 0,
	y: 0,
	width: 0,
	height: 0,
	radius: 0,
	isAnimationActive: !1,
	isUpdateAnimationActive: !1,
	animationBegin: 0,
	animationDuration: 1500,
	animationEasing: "ease"
}, Ip = (e) => {
	var t = Er(e, Fp), n = (0, S.useRef)(null), r = Dp((0, S.useState)(-1), 2), i = r[0], a = r[1];
	(0, S.useEffect)(() => {
		if (n.current && n.current.getTotalLength) try {
			var e = n.current.getTotalLength();
			e && a(e);
		} catch {}
	}, []);
	var o = t.x, s = t.y, c = t.width, l = t.height, u = t.radius, d = t.className, f = t.animationEasing, p = t.animationDuration, m = t.animationBegin, h = t.isAnimationActive, g = t.isUpdateAnimationActive, _ = (0, S.useRef)(c), v = (0, S.useRef)(l), b = (0, S.useRef)(o), x = (0, S.useRef)(s), C = ip((0, S.useMemo)(() => ({
		x: o,
		y: s,
		width: c,
		height: l,
		radius: u
	}), [
		o,
		s,
		c,
		l,
		u
	]), "rectangle-"), w = Dp((0, S.useState)(0), 2)[1], T = (0, S.useCallback)(() => {
		w((e) => e + 1);
	}, []);
	if (o !== +o || s !== +s || c !== +c || l !== +l) return null;
	var E = c === 0 || l === 0, D = _.current !== 0 && v.current !== 0;
	if (E && !(g && D)) return null;
	var k = y("recharts-rectangle", d);
	if (!g) {
		var A = O(t);
		A.radius;
		var j = Tp(A, sp);
		return /*#__PURE__*/ S.createElement("path", wp({}, j, {
			x: ge(o),
			y: ge(s),
			width: ge(c),
			height: ge(l),
			radius: typeof u == "number" ? u : void 0,
			className: k,
			d: Pp(o, s, c, l, u)
		}));
	}
	var M = _.current, N = v.current, ee = b.current, P = x.current, te = `0px ${i === -1 ? 1 : i}px`, ne = `${i}px ${i}px`, re = op(["strokeDasharray"], p, typeof f == "string" ? f : Fp.animationEasing);
	return /*#__PURE__*/ S.createElement(rp, {
		animationId: C,
		key: C,
		canBegin: i > 0,
		duration: p,
		easing: f,
		isActive: g,
		begin: m,
		onAnimationEnd: E ? T : void 0
	}, (e) => {
		var r = Ee(M, c, e), i = Ee(N, l, e), a = Ee(ee, o, e), d = Ee(P, s, e);
		n.current && (_.current = r, v.current = i, b.current = a, x.current = d);
		var f = h ? e > 0 ? {
			transition: re,
			strokeDasharray: ne
		} : { strokeDasharray: te } : { strokeDasharray: ne }, p = O(t);
		p.radius;
		var m = Tp(p, cp);
		return /*#__PURE__*/ S.createElement("path", wp({}, m, {
			radius: typeof u == "number" ? u : void 0,
			className: k,
			d: Pp(a, d, r, i, u),
			ref: n,
			style: bp(bp({}, f), t.style)
		}));
	});
}, Lp = (e) => {
	var t = e.fill;
	return typeof t == "object" && t ? /*#__PURE__*/ S.createElement($n, {
		fill: t,
		bounds: Qn(Math.abs(e.width ?? 0), Math.abs(e.height ?? 0))
	}, (t) => /*#__PURE__*/ S.createElement(Ip, wp({}, e, { fill: t }))) : /*#__PURE__*/ S.createElement(Ip, wp({}, e, { fill: t }));
};
// node_modules/recharts/es6/util/PolarUtils.js
function Rp(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function zp(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Rp(Object(n), !0).forEach(function(t) {
			Bp(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Rp(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Bp(e, t, n) {
	return (t = Vp(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Vp(e) {
	var t = Hp(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Hp(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var Up = Math.PI / 180, Wp = (e) => e * 180 / Math.PI, Gp = (e, t, n, r) => ({
	x: e + Math.cos(-Up * r) * n,
	y: t + Math.sin(-Up * r) * n
}), Kp = function(e, t) {
	var n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : {
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		width: 0,
		height: 0,
		brushBottom: 0
	};
	return Math.min(Math.abs(e - (n.left || 0) - (n.right || 0)), Math.abs(t - (n.top || 0) - (n.bottom || 0))) / 2;
}, qp = (e, t) => {
	var n = e.x, r = e.y, i = t.x, a = t.y;
	return Math.sqrt((n - i) ** 2 + (r - a) ** 2);
}, Jp = (e, t) => {
	var n = e.x, r = e.y, i = t.cx, a = t.cy, o = qp({
		x: n,
		y: r
	}, {
		x: i,
		y: a
	});
	if (o <= 0) return {
		radius: o,
		angle: 0
	};
	var s = (n - i) / o, c = Math.acos(s);
	return r > a && (c = 2 * Math.PI - c), {
		radius: o,
		angle: Wp(c),
		angleInRadian: c
	};
}, Yp = (e) => {
	var t = e.startAngle, n = e.endAngle, r = Math.floor(t / 360), i = Math.floor(n / 360), a = Math.min(r, i);
	return {
		startAngle: t - a * 360,
		endAngle: n - a * 360
	};
}, Xp = (e, t) => {
	var n = t.startAngle, r = t.endAngle, i = Math.floor(n / 360), a = Math.floor(r / 360);
	return e + Math.min(i, a) * 360;
}, Zp = (e, t) => {
	var n = Jp({
		x: e.relativeX,
		y: e.relativeY
	}, t), r = n.radius, i = n.angle, a = t.innerRadius, o = t.outerRadius;
	if (r < a || r > o || r === 0) return null;
	var s = Yp(t), c = s.startAngle, l = s.endAngle, u = i, d;
	if (c <= l) {
		for (; u > l;) u -= 360;
		for (; u < c;) u += 360;
		d = u >= c && u <= l;
	} else {
		for (; u > c;) u -= 360;
		for (; u < l;) u += 360;
		d = u >= l && u <= c;
	}
	return d ? zp(zp({}, t), {}, {
		radius: r,
		angle: Xp(u, t)
	}) : null;
};
// node_modules/recharts/es6/util/cursor/getRadialCursorPoints.js
function Qp(e) {
	var t = e.cx, n = e.cy, r = e.radius, i = e.startAngle, a = e.endAngle;
	return {
		points: [Gp(t, n, r, i), Gp(t, n, r, a)],
		cx: t,
		cy: n,
		radius: r,
		startAngle: i,
		endAngle: a
	};
}
// node_modules/recharts/es6/shape/Sector.js
var $p, em, tm, nm, rm, im, am;
function om() {
	return om = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, om.apply(null, arguments);
}
function sm(e, t) {
	return t ||= e.slice(0), Object.freeze(Object.defineProperties(e, { raw: { value: Object.freeze(t) } }));
}
var cm = (e, t) => ve(t - e) * Math.min(Math.abs(t - e), 359.999), lm = (e) => {
	var t = e.cx, n = e.cy, r = e.radius, i = e.angle, a = e.sign, o = e.isExternal, s = e.cornerRadius, c = e.cornerIsExternal, l = s * (o ? 1 : -1) + r, u = Math.asin(s / l) / Up, d = c ? i : i + a * u, f = Gp(t, n, l, d), p = Gp(t, n, r, d), m = c ? i - a * u : i;
	return {
		center: f,
		circleTangency: p,
		lineTangency: Gp(t, n, l * Math.cos(u * Up), m),
		theta: u
	};
}, um = (e) => {
	var t = e.cx, n = e.cy, r = e.innerRadius, i = e.outerRadius, a = e.startAngle, o = cm(a, e.endAngle), s = a + o, c = Gp(t, n, i, a), l = Gp(t, n, i, s), u = _e($p ||= sm([
		"M ",
		",",
		"\n    A ",
		",",
		",0,\n    ",
		",",
		",\n    ",
		",",
		"\n  "
	]), c.x, c.y, i, i, +(Math.abs(o) > 180), +(a > s), l.x, l.y);
	if (r > 0) {
		var d = Gp(t, n, r, a), f = Gp(t, n, r, s);
		u += _e(em ||= sm([
			"L ",
			",",
			"\n            A ",
			",",
			",0,\n            ",
			",",
			",\n            ",
			",",
			" Z"
		]), f.x, f.y, r, r, +(Math.abs(o) > 180), +(a <= s), d.x, d.y);
	} else u += _e(tm ||= sm([
		"L ",
		",",
		" Z"
	]), t, n);
	return u;
}, dm = (e) => {
	var t = e.cx, n = e.cy, r = e.innerRadius, i = e.outerRadius, a = e.cornerRadius, o = e.forceCornerRadius, s = e.cornerIsExternal, c = e.startAngle, l = e.endAngle, u = ve(l - c), d = Math.abs(c - l), f = !o && !s && d < 180, p = Math.sin(d / 2 * Up), m = f ? Math.min(a, i * p / (1 + p)) : a, h = f ? Math.min(a, r * p / (1 - p)) : a, g = lm({
		cx: t,
		cy: n,
		radius: i,
		angle: c,
		sign: u,
		cornerRadius: m,
		cornerIsExternal: s
	}), _ = g.circleTangency, v = g.lineTangency, y = g.theta, b = lm({
		cx: t,
		cy: n,
		radius: i,
		angle: l,
		sign: -u,
		cornerRadius: m,
		cornerIsExternal: s
	}), x = b.circleTangency, S = b.lineTangency, C = b.theta, w = s ? Math.abs(c - l) : Math.abs(c - l) - y - C;
	if (w < 0 && o) return _e(nm ||= sm([
		"M ",
		",",
		"\n      a",
		",",
		",0,0,1,",
		",0\n      a",
		",",
		",0,0,1,",
		",0\n    "
	]), v.x, v.y, a, a, a * 2, a, a, -a * 2);
	var T = _e(rm ||= sm([
		"M ",
		",",
		"\n    A",
		",",
		",0,0,",
		",",
		",",
		"\n    A",
		",",
		",0,",
		",",
		",",
		",",
		"\n    A",
		",",
		",0,0,",
		",",
		",",
		"\n  "
	]), v.x, v.y, m, m, +(u < 0), _.x, _.y, i, i, +(w > 180), +(u < 0), x.x, x.y, m, m, +(u < 0), S.x, S.y);
	if (r > 0) {
		var E = lm({
			cx: t,
			cy: n,
			radius: r,
			angle: c,
			sign: u,
			isExternal: !0,
			cornerRadius: h,
			cornerIsExternal: s
		}), D = E.circleTangency, O = E.lineTangency, k = E.theta, A = lm({
			cx: t,
			cy: n,
			radius: r,
			angle: l,
			sign: -u,
			isExternal: !0,
			cornerRadius: h,
			cornerIsExternal: s
		}), j = A.circleTangency, M = A.lineTangency, N = A.theta, ee = s ? Math.abs(c - l) : Math.abs(c - l) - k - N;
		if (ee < 0 && a === 0) return `${T}L${t},${n}Z`;
		T += _e(im ||= sm([
			"L",
			",",
			"\n      A",
			",",
			",0,0,",
			",",
			",",
			"\n      A",
			",",
			",0,",
			",",
			",",
			",",
			"\n      A",
			",",
			",0,0,",
			",",
			",",
			"Z"
		]), M.x, M.y, h, h, +(u < 0), j.x, j.y, r, r, +(ee > 180), +(u > 0), D.x, D.y, h, h, +(u < 0), O.x, O.y);
	} else T += _e(am ||= sm([
		"L",
		",",
		"Z"
	]), t, n);
	return T;
}, fm = {
	cx: 0,
	cy: 0,
	innerRadius: 0,
	outerRadius: 0,
	startAngle: 0,
	endAngle: 0,
	cornerRadius: 0,
	forceCornerRadius: !1,
	cornerIsExternal: !1
}, pm = (e) => {
	var t = Er(e, fm), n = t.cx, r = t.cy, i = t.innerRadius, a = t.outerRadius, o = t.cornerRadius, s = t.forceCornerRadius, c = t.cornerIsExternal, l = t.startAngle, u = t.endAngle, d = t.className;
	if (a < i || l === u) return null;
	var f = y("recharts-sector", d), p = a - i, m = we(o, p, 0, !0), h = m > 0 && Math.abs(l - u) < 360 ? dm({
		cx: n,
		cy: r,
		innerRadius: i,
		outerRadius: a,
		cornerRadius: Math.min(m, p / 2),
		forceCornerRadius: s,
		cornerIsExternal: c,
		startAngle: l,
		endAngle: u
	}) : um({
		cx: n,
		cy: r,
		innerRadius: i,
		outerRadius: a,
		startAngle: l,
		endAngle: u
	});
	return /*#__PURE__*/ S.createElement("path", om({}, O(t), {
		className: f,
		d: h
	}));
}, mm = (e) => {
	var t = e.fill;
	return typeof t == "object" && t ? /*#__PURE__*/ S.createElement($n, { fill: t }, (t) => /*#__PURE__*/ S.createElement(pm, om({}, e, { fill: t }))) : /*#__PURE__*/ S.createElement(pm, om({}, e, { fill: t }));
};
// node_modules/recharts/es6/util/cursor/getCursorPoints.js
function hm(e, t, n) {
	if (e === "horizontal") return [{
		x: t.x,
		y: n.top
	}, {
		x: t.x,
		y: n.top + n.height
	}];
	if (e === "vertical") return [{
		x: n.left,
		y: t.y
	}, {
		x: n.left + n.width,
		y: t.y
	}];
	if (_r(t)) {
		if (e === "centric") {
			var r = t.cx, i = t.cy, a = t.innerRadius, o = t.outerRadius, s = t.angle, c = Gp(r, i, a, s), l = Gp(r, i, o, s);
			return [{
				x: c.x,
				y: c.y
			}, {
				x: l.x,
				y: l.y
			}];
		}
		return Qp(t);
	}
}
// node_modules/es-toolkit/dist/compat/util/toNumber.mjs
function gm(e) {
	return de(e) ? NaN : Number(e);
}
// node_modules/es-toolkit/dist/compat/util/toFinite.mjs
function _m(e) {
	return e ? (e = gm(e), e === 1e400 || e === -1e400 ? (e < 0 ? -1 : 1) * Number.MAX_VALUE : e === e ? e : 0) : e === 0 ? e : 0;
}
// node_modules/es-toolkit/dist/compat/math/range.mjs
function vm(e, t, n) {
	n && typeof n != "number" && la(e, t, n) && (t = n = void 0), e = _m(e), t === void 0 ? (t = e, e = 0) : t = _m(t), n = n === void 0 ? e < t ? 1 : -1 : _m(n);
	let r = Math.max(Math.ceil((t - e) / (n || 1)), 0), i = Array(r);
	for (let t = 0; t < r; t++) i[t] = e, e += n;
	return i;
}
// node_modules/recharts/es6/state/selectors/dataSelectors.js
var ym = (e) => e.chartData, bm = H([(e) => e.chartData.chartData, (e) => e.chartData.computedData], (e, t) => ({
	chartData: e,
	computedData: t,
	dataEndIndex: e == null ? 0 : e.length - 1,
	dataStartIndex: 0
})), xm = (e, t, n, r) => r ? bm(e) : ym(e), Sm = H([xm], (e) => {
	var t = e.chartData, n = e.dataStartIndex, r = e.dataEndIndex;
	return t == null ? [] : t.slice(n, r + 1);
});
H([bm], (e) => {
	var t = e.chartData, n = e.dataStartIndex, r = e.dataEndIndex;
	return t == null ? [] : t.slice(n, r + 1);
});
var Cm = H([ym], (e) => {
	var t = e.chartData, n = e.dataStartIndex, r = e.dataEndIndex;
	return t == null ? [] : t.slice(n, r + 1);
});
// node_modules/recharts/es6/util/isDomainSpecifiedByUser.js
function wm(e, t) {
	return km(e) || Om(e, t) || Em(e, t) || Tm();
}
function Tm() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Em(e, t) {
	if (e) {
		if (typeof e == "string") return Dm(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Dm(e, t) : void 0;
	}
}
function Dm(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Om(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function km(e) {
	if (Array.isArray(e)) return e;
}
function Am(e) {
	if (Array.isArray(e) && e.length === 2) {
		var t = wm(e, 2), n = t[0], r = t[1];
		if (K(n) && K(r)) return !0;
	}
	return !1;
}
function jm(e, t, n) {
	return n ? e : [Math.min(e[0], t[0]), Math.max(e[1], t[1])];
}
function Mm(e, t) {
	if (t && typeof e != "function" && Array.isArray(e) && e.length === 2) {
		var n = wm(e, 2), r = n[0], i = n[1], a, o;
		if (K(r)) a = r;
		else if (typeof r == "function") return;
		if (K(i)) o = i;
		else if (typeof i == "function") return;
		var s = [a, o];
		if (Am(s)) return s;
	}
}
function Nm(e, t, n) {
	if (n || t != null) {
		if (typeof e == "function" && t != null) try {
			var r = e(t, n);
			if (Am(r)) return jm(r, t, n);
		} catch {}
		if (Array.isArray(e) && e.length === 2) {
			var i = wm(e, 2), a = i[0], o = i[1], s, c;
			if (a === "auto") t != null && (s = Math.min(...t));
			else if (L(a)) s = a;
			else if (typeof a == "function") try {
				t != null && (s = a(t?.[0]));
			} catch {}
			else if (typeof a == "string" && hl.test(a)) {
				var l = hl.exec(a);
				if (l == null || l[1] == null || t == null) s = void 0;
				else {
					var u = +l[1];
					s = t[0] - u;
				}
			} else s = t?.[0];
			if (o === "auto") t != null && (c = Math.max(...t));
			else if (L(o)) c = o;
			else if (typeof o == "function") try {
				t != null && (c = o(t?.[1]));
			} catch {}
			else if (typeof o == "string" && gl.test(o)) {
				var d = gl.exec(o);
				if (d == null || d[1] == null || t == null) c = void 0;
				else {
					var f = +d[1];
					c = t[1] + f;
				}
			} else c = t?.[1];
			var p = [s, c];
			if (Am(p)) return t == null ? p : jm(p, t, n);
		}
	}
}
// node_modules/recharts/es6/state/chartDataSlice.js
var Pm = {
	chartData: void 0,
	computedData: void 0,
	dataStartIndex: 0,
	dataEndIndex: 0
};
function Fm(e) {
	var t = e.chartData, n = e.dataStartIndex, r = e.dataEndIndex;
	return t == null || t.length === 0 ? [0, 1e400] : [n, r];
}
var Im = Ks({
	name: "chartData",
	initialState: Pm,
	reducers: {
		setChartData(e, t) {
			e.chartData = G(t.payload), t.payload == null ? (e.dataStartIndex = 0, e.dataEndIndex = 0) : (t.payload.length > 0 && e.dataEndIndex !== t.payload.length - 1 && (e.dataEndIndex = t.payload.length - 1), t.payload.length > 0 && (e.dataStartIndex = Math.min(Math.max(e.dataStartIndex, 0), t.payload.length - 1)));
		},
		setComputedData(e, t) {
			e.computedData = t.payload;
		},
		setDataStartEndIndexes(e, t) {
			var n = t.payload, r = n.startIndex, i = n.endIndex, a = e.chartData != null && e.chartData.length > 0 ? e.chartData.length - 1 : void 0, o = (e) => a == null ? e : Math.min(Math.max(e, 0), a);
			r != null && (e.dataStartIndex = o(r)), i != null && (e.dataEndIndex = o(i));
		}
	}
}), Lm = Im.actions, Rm = Lm.setChartData, zm = Lm.setDataStartEndIndexes;
Lm.setComputedData;
var Bm = Im.reducer, $ = /* @__PURE__ */ l((/* @__PURE__ */ o(((e, t, n) => {
	var r;
	(function(e) {
		var n = 1e9, i = {
			precision: 20,
			rounding: 4,
			toExpNeg: -7,
			toExpPos: 21,
			LN10: "2.302585092994045684017991454684364207601101488628772976033327900967572609677352480235997205089598298341967784042286"
		}, a = !0, o = "[DecimalError] ", s = o + "Invalid argument: ", c = o + "Exponent out of range: ", l = Math.floor, u = Math.pow, d = /^(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i, f, p = 1e7, m = 7, h = 0x1fffffffffffff, g = l(h / m), _ = {};
		_.absoluteValue = _.abs = function() {
			var e = new this.constructor(this);
			return e.s &&= 1, e;
		}, _.comparedTo = _.cmp = function(e) {
			var t, n, r, i, a = this;
			if (e = new a.constructor(e), a.s !== e.s) return a.s || -e.s;
			if (a.e !== e.e) return a.e > e.e ^ a.s < 0 ? 1 : -1;
			for (r = a.d.length, i = e.d.length, t = 0, n = r < i ? r : i; t < n; ++t) if (a.d[t] !== e.d[t]) return a.d[t] > e.d[t] ^ a.s < 0 ? 1 : -1;
			return r === i ? 0 : r > i ^ a.s < 0 ? 1 : -1;
		}, _.decimalPlaces = _.dp = function() {
			var e = this, t = e.d.length - 1, n = (t - e.e) * m;
			if (t = e.d[t], t) for (; t % 10 == 0; t /= 10) n--;
			return n < 0 ? 0 : n;
		}, _.dividedBy = _.div = function(e) {
			return x(this, new this.constructor(e));
		}, _.dividedToIntegerBy = _.idiv = function(e) {
			var t = this, n = t.constructor;
			return O(x(t, new n(e), 0, 1), n.precision);
		}, _.equals = _.eq = function(e) {
			return !this.cmp(e);
		}, _.exponent = function() {
			return C(this);
		}, _.greaterThan = _.gt = function(e) {
			return this.cmp(e) > 0;
		}, _.greaterThanOrEqualTo = _.gte = function(e) {
			return this.cmp(e) >= 0;
		}, _.isInteger = _.isint = function() {
			return this.e > this.d.length - 2;
		}, _.isNegative = _.isneg = function() {
			return this.s < 0;
		}, _.isPositive = _.ispos = function() {
			return this.s > 0;
		}, _.isZero = function() {
			return this.s === 0;
		}, _.lessThan = _.lt = function(e) {
			return this.cmp(e) < 0;
		}, _.lessThanOrEqualTo = _.lte = function(e) {
			return this.cmp(e) < 1;
		}, _.logarithm = _.log = function(e) {
			var t, n = this, r = n.constructor, i = r.precision, s = i + 5;
			if (e === void 0) e = new r(10);
			else if (e = new r(e), e.s < 1 || e.eq(f)) throw Error(o + "NaN");
			if (n.s < 1) throw Error(o + (n.s ? "NaN" : "-Infinity"));
			return n.eq(f) ? new r(0) : (a = !1, t = x(E(n, s), E(e, s), s), a = !0, O(t, i));
		}, _.minus = _.sub = function(e) {
			var t = this;
			return e = new t.constructor(e), t.s == e.s ? k(t, e) : v(t, (e.s = -e.s, e));
		}, _.modulo = _.mod = function(e) {
			var t, n = this, r = n.constructor, i = r.precision;
			if (e = new r(e), !e.s) throw Error(o + "NaN");
			return n.s ? (a = !1, t = x(n, e, 0, 1).times(e), a = !0, n.minus(t)) : O(new r(n), i);
		}, _.naturalExponential = _.exp = function() {
			return S(this);
		}, _.naturalLogarithm = _.ln = function() {
			return E(this);
		}, _.negated = _.neg = function() {
			var e = new this.constructor(this);
			return e.s = -e.s || 0, e;
		}, _.plus = _.add = function(e) {
			var t = this;
			return e = new t.constructor(e), t.s == e.s ? v(t, e) : k(t, (e.s = -e.s, e));
		}, _.precision = _.sd = function(e) {
			var t, n, r, i = this;
			if (e !== void 0 && e !== !!e && e !== 1 && e !== 0) throw Error(s + e);
			if (t = C(i) + 1, r = i.d.length - 1, n = r * m + 1, r = i.d[r], r) {
				for (; r % 10 == 0; r /= 10) n--;
				for (r = i.d[0]; r >= 10; r /= 10) n++;
			}
			return e && t > n ? t : n;
		}, _.squareRoot = _.sqrt = function() {
			var e, t, n, r, i, s, c, u = this, d = u.constructor;
			if (u.s < 1) {
				if (!u.s) return new d(0);
				throw Error(o + "NaN");
			}
			for (e = C(u), a = !1, i = Math.sqrt(+u), i == 0 || i == 1 / 0 ? (t = b(u.d), (t.length + e) % 2 == 0 && (t += "0"), i = Math.sqrt(t), e = l((e + 1) / 2) - (e < 0 || e % 2), i == 1 / 0 ? t = "5e" + e : (t = i.toExponential(), t = t.slice(0, t.indexOf("e") + 1) + e), r = new d(t)) : r = new d(i.toString()), n = d.precision, i = c = n + 3;;) if (s = r, r = s.plus(x(u, s, c + 2)).times(.5), b(s.d).slice(0, c) === (t = b(r.d)).slice(0, c)) {
				if (t = t.slice(c - 3, c + 1), i == c && t == "4999") {
					if (O(s, n + 1, 0), s.times(s).eq(u)) {
						r = s;
						break;
					}
				} else if (t != "9999") break;
				c += 4;
			}
			return a = !0, O(r, n);
		}, _.times = _.mul = function(e) {
			var t, n, r, i, o, s, c, l, u, d = this, f = d.constructor, m = d.d, h = (e = new f(e)).d;
			if (!d.s || !e.s) return new f(0);
			for (e.s *= d.s, n = d.e + e.e, l = m.length, u = h.length, l < u && (o = m, m = h, h = o, s = l, l = u, u = s), o = [], s = l + u, r = s; r--;) o.push(0);
			for (r = u; --r >= 0;) {
				for (t = 0, i = l + r; i > r;) c = o[i] + h[r] * m[i - r - 1] + t, o[i--] = c % p | 0, t = c / p | 0;
				o[i] = (o[i] + t) % p | 0;
			}
			for (; !o[--s];) o.pop();
			return t ? ++n : o.shift(), e.d = o, e.e = n, a ? O(e, f.precision) : e;
		}, _.toDecimalPlaces = _.todp = function(e, t) {
			var r = this, i = r.constructor;
			return r = new i(r), e === void 0 ? r : (y(e, 0, n), t === void 0 ? t = i.rounding : y(t, 0, 8), O(r, e + C(r) + 1, t));
		}, _.toExponential = function(e, t) {
			var r, i = this, a = i.constructor;
			return e === void 0 ? r = A(i, !0) : (y(e, 0, n), t === void 0 ? t = a.rounding : y(t, 0, 8), i = O(new a(i), e + 1, t), r = A(i, !0, e + 1)), r;
		}, _.toFixed = function(e, t) {
			var r, i, a = this, o = a.constructor;
			return e === void 0 ? A(a) : (y(e, 0, n), t === void 0 ? t = o.rounding : y(t, 0, 8), i = O(new o(a), e + C(a) + 1, t), r = A(i.abs(), !1, e + C(i) + 1), a.isneg() && !a.isZero() ? "-" + r : r);
		}, _.toInteger = _.toint = function() {
			var e = this, t = e.constructor;
			return O(new t(e), C(e) + 1, t.rounding);
		}, _.toNumber = function() {
			return +this;
		}, _.toPower = _.pow = function(e) {
			var t, n, r, i, s, c, u = this, d = u.constructor, p = 12, g = +(e = new d(e));
			if (!e.s) return new d(f);
			if (u = new d(u), !u.s) {
				if (e.s < 1) throw Error(o + "Infinity");
				return u;
			}
			if (u.eq(f)) return u;
			if (r = d.precision, e.eq(f)) return O(u, r);
			if (t = e.e, n = e.d.length - 1, c = t >= n, s = u.s, !c) {
				if (s < 0) throw Error(o + "NaN");
			} else if ((n = g < 0 ? -g : g) <= h) {
				for (i = new d(f), t = Math.ceil(r / m + 4), a = !1; n % 2 && (i = i.times(u), j(i.d, t)), n = l(n / 2), n !== 0;) u = u.times(u), j(u.d, t);
				return a = !0, e.s < 0 ? new d(f).div(i) : O(i, r);
			}
			return s = s < 0 && e.d[Math.max(t, n)] & 1 ? -1 : 1, u.s = 1, a = !1, i = e.times(E(u, r + p)), a = !0, i = S(i), i.s = s, i;
		}, _.toPrecision = function(e, t) {
			var r, i, a = this, o = a.constructor;
			return e === void 0 ? (r = C(a), i = A(a, r <= o.toExpNeg || r >= o.toExpPos)) : (y(e, 1, n), t === void 0 ? t = o.rounding : y(t, 0, 8), a = O(new o(a), e, t), r = C(a), i = A(a, e <= r || r <= o.toExpNeg, e)), i;
		}, _.toSignificantDigits = _.tosd = function(e, t) {
			var r = this, i = r.constructor;
			return e === void 0 ? (e = i.precision, t = i.rounding) : (y(e, 1, n), t === void 0 ? t = i.rounding : y(t, 0, 8)), O(new i(r), e, t);
		}, _.toString = _.valueOf = _.val = _.toJSON = function() {
			var e = this, t = C(e), n = e.constructor;
			return A(e, t <= n.toExpNeg || t >= n.toExpPos);
		};
		function v(e, t) {
			var n, r, i, o, s, c, l, u, d = e.constructor, f = d.precision;
			if (!e.s || !t.s) return t.s || (t = new d(e)), a ? O(t, f) : t;
			if (l = e.d, u = t.d, s = e.e, i = t.e, l = l.slice(), o = s - i, o) {
				for (o < 0 ? (r = l, o = -o, c = u.length) : (r = u, i = s, c = l.length), s = Math.ceil(f / m), c = s > c ? s + 1 : c + 1, o > c && (o = c, r.length = 1), r.reverse(); o--;) r.push(0);
				r.reverse();
			}
			for (c = l.length, o = u.length, c - o < 0 && (o = c, r = u, u = l, l = r), n = 0; o;) n = (l[--o] = l[o] + u[o] + n) / p | 0, l[o] %= p;
			for (n && (l.unshift(n), ++i), c = l.length; l[--c] == 0;) l.pop();
			return t.d = l, t.e = i, a ? O(t, f) : t;
		}
		function y(e, t, n) {
			if (e !== ~~e || e < t || e > n) throw Error(s + e);
		}
		function b(e) {
			var t, n, r, i = e.length - 1, a = "", o = e[0];
			if (i > 0) {
				for (a += o, t = 1; t < i; t++) r = e[t] + "", n = m - r.length, n && (a += T(n)), a += r;
				o = e[t], r = o + "", n = m - r.length, n && (a += T(n));
			} else if (o === 0) return "0";
			for (; o % 10 == 0;) o /= 10;
			return a + o;
		}
		var x = (function() {
			function e(e, t) {
				var n, r = 0, i = e.length;
				for (e = e.slice(); i--;) n = e[i] * t + r, e[i] = n % p | 0, r = n / p | 0;
				return r && e.unshift(r), e;
			}
			function t(e, t, n, r) {
				var i, a;
				if (n != r) a = n > r ? 1 : -1;
				else for (i = a = 0; i < n; i++) if (e[i] != t[i]) {
					a = e[i] > t[i] ? 1 : -1;
					break;
				}
				return a;
			}
			function n(e, t, n) {
				for (var r = 0; n--;) e[n] -= r, r = +(e[n] < t[n]), e[n] = r * p + e[n] - t[n];
				for (; !e[0] && e.length > 1;) e.shift();
			}
			return function(r, i, a, s) {
				var c, l, u, d, f, h, g, _, v, y, b, x, S, w, T, E, D, k, A = r.constructor, j = r.s == i.s ? 1 : -1, M = r.d, N = i.d;
				if (!r.s) return new A(r);
				if (!i.s) throw Error(o + "Division by zero");
				for (l = r.e - i.e, D = N.length, T = M.length, g = new A(j), _ = g.d = [], u = 0; N[u] == (M[u] || 0);) ++u;
				if (N[u] > (M[u] || 0) && --l, x = a == null ? a = A.precision : s ? a + (C(r) - C(i)) + 1 : a, x < 0) return new A(0);
				if (x = x / m + 2 | 0, u = 0, D == 1) for (d = 0, N = N[0], x++; (u < T || d) && x--; u++) S = d * p + (M[u] || 0), _[u] = S / N | 0, d = S % N | 0;
				else {
					for (d = p / (N[0] + 1) | 0, d > 1 && (N = e(N, d), M = e(M, d), D = N.length, T = M.length), w = D, v = M.slice(0, D), y = v.length; y < D;) v[y++] = 0;
					k = N.slice(), k.unshift(0), E = N[0], N[1] >= p / 2 && ++E;
					do
						d = 0, c = t(N, v, D, y), c < 0 ? (b = v[0], D != y && (b = b * p + (v[1] || 0)), d = b / E | 0, d > 1 ? (d >= p && (d = p - 1), f = e(N, d), h = f.length, y = v.length, c = t(f, v, h, y), c == 1 && (d--, n(f, D < h ? k : N, h))) : (d == 0 && (c = d = 1), f = N.slice()), h = f.length, h < y && f.unshift(0), n(v, f, y), c == -1 && (y = v.length, c = t(N, v, D, y), c < 1 && (d++, n(v, D < y ? k : N, y))), y = v.length) : c === 0 && (d++, v = [0]), _[u++] = d, c && v[0] ? v[y++] = M[w] || 0 : (v = [M[w]], y = 1);
					while ((w++ < T || v[0] !== void 0) && x--);
				}
				return _[0] || _.shift(), g.e = l, O(g, s ? a + C(g) + 1 : a);
			};
		})();
		function S(e, t) {
			var n, r, i, o, s, l, d = 0, p = 0, m = e.constructor, h = m.precision;
			if (C(e) > 16) throw Error(c + C(e));
			if (!e.s) return new m(f);
			for (t == null ? (a = !1, l = h) : l = t, s = new m(.03125); e.abs().gte(.1);) e = e.times(s), p += 5;
			for (r = Math.log(u(2, p)) / Math.LN10 * 2 + 5 | 0, l += r, n = i = o = new m(f), m.precision = l;;) {
				if (i = O(i.times(e), l), n = n.times(++d), s = o.plus(x(i, n, l)), b(s.d).slice(0, l) === b(o.d).slice(0, l)) {
					for (; p--;) o = O(o.times(o), l);
					return m.precision = h, t == null ? (a = !0, O(o, h)) : o;
				}
				o = s;
			}
		}
		function C(e) {
			for (var t = e.e * m, n = e.d[0]; n >= 10; n /= 10) t++;
			return t;
		}
		function w(e, t, n) {
			if (t > e.LN10.sd()) throw a = !0, n && (e.precision = n), Error(o + "LN10 precision limit exceeded");
			return O(new e(e.LN10), t);
		}
		function T(e) {
			for (var t = ""; e--;) t += "0";
			return t;
		}
		function E(e, t) {
			var n, r, i, s, c, l, u, d, p, m = 1, h = 10, g = e, _ = g.d, v = g.constructor, y = v.precision;
			if (g.s < 1) throw Error(o + (g.s ? "NaN" : "-Infinity"));
			if (g.eq(f)) return new v(0);
			if (t == null ? (a = !1, d = y) : d = t, g.eq(10)) return t ?? (a = !0), w(v, d);
			if (d += h, v.precision = d, n = b(_), r = n.charAt(0), s = C(g), Math.abs(s) < 15e14) {
				for (; r < 7 && r != 1 || r == 1 && n.charAt(1) > 3;) g = g.times(e), n = b(g.d), r = n.charAt(0), m++;
				s = C(g), r > 1 ? (g = new v("0." + n), s++) : g = new v(r + "." + n.slice(1));
			} else return u = w(v, d + 2, y).times(s + ""), g = E(new v(r + "." + n.slice(1)), d - h).plus(u), v.precision = y, t == null ? (a = !0, O(g, y)) : g;
			for (l = c = g = x(g.minus(f), g.plus(f), d), p = O(g.times(g), d), i = 3;;) {
				if (c = O(c.times(p), d), u = l.plus(x(c, new v(i), d)), b(u.d).slice(0, d) === b(l.d).slice(0, d)) return l = l.times(2), s !== 0 && (l = l.plus(w(v, d + 2, y).times(s + ""))), l = x(l, new v(m), d), v.precision = y, t == null ? (a = !0, O(l, y)) : l;
				l = u, i += 2;
			}
		}
		function D(e, t) {
			var n, r, i;
			for ((n = t.indexOf(".")) > -1 && (t = t.replace(".", "")), (r = t.search(/e/i)) > 0 ? (n < 0 && (n = r), n += +t.slice(r + 1), t = t.substring(0, r)) : n < 0 && (n = t.length), r = 0; t.charCodeAt(r) === 48;) ++r;
			for (i = t.length; t.charCodeAt(i - 1) === 48;) --i;
			if (t = t.slice(r, i), t) {
				if (i -= r, n = n - r - 1, e.e = l(n / m), e.d = [], r = (n + 1) % m, n < 0 && (r += m), r < i) {
					for (r && e.d.push(+t.slice(0, r)), i -= m; r < i;) e.d.push(+t.slice(r, r += m));
					t = t.slice(r), r = m - t.length;
				} else r -= i;
				for (; r--;) t += "0";
				if (e.d.push(+t), a && (e.e > g || e.e < -g)) throw Error(c + n);
			} else e.s = 0, e.e = 0, e.d = [0];
			return e;
		}
		function O(e, t, n) {
			var r, i, o, s, d, f, h, _, v = e.d;
			for (s = 1, o = v[0]; o >= 10; o /= 10) s++;
			if (r = t - s, r < 0) r += m, i = t, h = v[_ = 0];
			else {
				if (_ = Math.ceil((r + 1) / m), o = v.length, _ >= o) return e;
				for (h = o = v[_], s = 1; o >= 10; o /= 10) s++;
				r %= m, i = r - m + s;
			}
			if (n !== void 0 && (o = u(10, s - i - 1), d = h / o % 10 | 0, f = t < 0 || v[_ + 1] !== void 0 || h % o, f = n < 4 ? (d || f) && (n == 0 || n == (e.s < 0 ? 3 : 2)) : d > 5 || d == 5 && (n == 4 || f || n == 6 && (r > 0 ? i > 0 ? h / u(10, s - i) : 0 : v[_ - 1]) % 10 & 1 || n == (e.s < 0 ? 8 : 7))), t < 1 || !v[0]) return f ? (o = C(e), v.length = 1, t = t - o - 1, v[0] = u(10, (m - t % m) % m), e.e = l(-t / m) || 0) : (v.length = 1, v[0] = e.e = e.s = 0), e;
			if (r == 0 ? (v.length = _, o = 1, _--) : (v.length = _ + 1, o = u(10, m - r), v[_] = i > 0 ? (h / u(10, s - i) % u(10, i) | 0) * o : 0), f) for (;;) if (_ == 0) {
				(v[0] += o) == p && (v[0] = 1, ++e.e);
				break;
			} else {
				if (v[_] += o, v[_] != p) break;
				v[_--] = 0, o = 1;
			}
			for (r = v.length; v[--r] === 0;) v.pop();
			if (a && (e.e > g || e.e < -g)) throw Error(c + C(e));
			return e;
		}
		function k(e, t) {
			var n, r, i, o, s, c, l, u, d, f, h = e.constructor, g = h.precision;
			if (!e.s || !t.s) return t.s ? t.s = -t.s : t = new h(e), a ? O(t, g) : t;
			if (l = e.d, f = t.d, r = t.e, u = e.e, l = l.slice(), s = u - r, s) {
				for (d = s < 0, d ? (n = l, s = -s, c = f.length) : (n = f, r = u, c = l.length), i = Math.max(Math.ceil(g / m), c) + 2, s > i && (s = i, n.length = 1), n.reverse(), i = s; i--;) n.push(0);
				n.reverse();
			} else {
				for (i = l.length, c = f.length, d = i < c, d && (c = i), i = 0; i < c; i++) if (l[i] != f[i]) {
					d = l[i] < f[i];
					break;
				}
				s = 0;
			}
			for (d && (n = l, l = f, f = n, t.s = -t.s), c = l.length, i = f.length - c; i > 0; --i) l[c++] = 0;
			for (i = f.length; i > s;) {
				if (l[--i] < f[i]) {
					for (o = i; o && l[--o] === 0;) l[o] = p - 1;
					--l[o], l[i] += p;
				}
				l[i] -= f[i];
			}
			for (; l[--c] === 0;) l.pop();
			for (; l[0] === 0; l.shift()) --r;
			return l[0] ? (t.d = l, t.e = r, a ? O(t, g) : t) : new h(0);
		}
		function A(e, t, n) {
			var r, i = C(e), a = b(e.d), o = a.length;
			return t ? (n && (r = n - o) > 0 ? a = a.charAt(0) + "." + a.slice(1) + T(r) : o > 1 && (a = a.charAt(0) + "." + a.slice(1)), a = a + (i < 0 ? "e" : "e+") + i) : i < 0 ? (a = "0." + T(-i - 1) + a, n && (r = n - o) > 0 && (a += T(r))) : i >= o ? (a += T(i + 1 - o), n && (r = n - i - 1) > 0 && (a = a + "." + T(r))) : ((r = i + 1) < o && (a = a.slice(0, r) + "." + a.slice(r)), n && (r = n - o) > 0 && (i + 1 === o && (a += "."), a += T(r))), e.s < 0 ? "-" + a : a;
		}
		function j(e, t) {
			if (e.length > t) return e.length = t, !0;
		}
		function M(e) {
			var t, n, r;
			function i(e) {
				var t = this;
				if (!(t instanceof i)) return new i(e);
				if (t.constructor = i, e instanceof i) t.s = e.s, t.e = e.e, t.d = (e = e.d) ? e.slice() : e;
				else {
					if (typeof e == "number") {
						if (e * 0 != 0) throw Error(s + e);
						if (e > 0) t.s = 1;
						else if (e < 0) e = -e, t.s = -1;
						else {
							t.s = 0, t.e = 0, t.d = [0];
							return;
						}
						if (e === ~~e && e < 1e7) {
							t.e = 0, t.d = [e];
							return;
						}
						return D(t, e.toString());
					}
					if (typeof e != "string") throw Error(s + e);
					if (e.charCodeAt(0) === 45 ? (e = e.slice(1), t.s = -1) : t.s = 1, d.test(e)) D(t, e);
					else throw Error(s + e);
				}
			}
			if (i.prototype = _, i.ROUND_UP = 0, i.ROUND_DOWN = 1, i.ROUND_CEIL = 2, i.ROUND_FLOOR = 3, i.ROUND_HALF_UP = 4, i.ROUND_HALF_DOWN = 5, i.ROUND_HALF_EVEN = 6, i.ROUND_HALF_CEIL = 7, i.ROUND_HALF_FLOOR = 8, i.clone = M, i.config = i.set = N, e === void 0 && (e = {}), e) for (r = [
				"precision",
				"rounding",
				"toExpNeg",
				"toExpPos",
				"LN10"
			], t = 0; t < r.length;) e.hasOwnProperty(n = r[t++]) || (e[n] = this[n]);
			return i.config(e), i;
		}
		function N(e) {
			if (!e || typeof e != "object") throw Error(o + "Object expected");
			var t, r, i, a = [
				"precision",
				1,
				n,
				"rounding",
				0,
				8,
				"toExpNeg",
				-1 / 0,
				0,
				"toExpPos",
				0,
				1 / 0
			];
			for (t = 0; t < a.length; t += 3) if ((i = e[r = a[t]]) !== void 0) {
				if (l(i) === i && i >= a[t + 1] && i <= a[t + 2]) this[r] = i;
				else throw Error(s + r + ": " + i);
			}
			if ((i = e[r = "LN10"]) !== void 0) {
				if (i == Math.LN10) this[r] = new this(i);
				else throw Error(s + r + ": " + i);
			}
			return this;
		}
		i = M(i), i.default = i.Decimal = i, f = new i(1), typeof r == "function" && r.amd ? r(function() {
			return i;
		}) : t !== void 0 && t.exports ? t.exports = i : (e ||= typeof self < "u" && self && self.self == self ? self : Function("return this")(), e.Decimal = i);
	})(n);
})))());
function Vm(e) {
	return e === 0 ? 1 : Math.floor(new $.default(e).abs().log(10).toNumber()) + 1;
}
function Hm(e, t, n) {
	for (var r = new $.default(e), i = 0, a = []; r.lt(t) && i < 1e5;) {
		a.push(r.toNumber());
		var o = r.add(n);
		if (!o.gt(r)) break;
		r = o, i++;
	}
	return a;
}
// node_modules/recharts/es6/util/scale/getNiceTickValues.js
function Um(e, t) {
	return Jm(e) || qm(e, t) || Gm(e, t) || Wm();
}
function Wm() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Gm(e, t) {
	if (e) {
		if (typeof e == "string") return Km(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Km(e, t) : void 0;
	}
}
function Km(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function qm(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Jm(e) {
	if (Array.isArray(e)) return e;
}
var Ym = (e) => {
	var t = Um(e, 2), n = t[0], r = t[1], i = n, a = r;
	return n > r && (i = r, a = n), [i, a];
}, Xm = (e, t, n) => {
	if (e.lte(0)) return new $.default(0);
	var r = Vm(e.toNumber()), i = new $.default(10).pow(r), a = e.div(i), o = r === 1 ? .1 : .05, s = new $.default(Math.ceil(a.div(o).toNumber())).add(n).mul(o).mul(i);
	return t ? new $.default(s.toNumber()) : new $.default(Math.ceil(s.toNumber()));
}, Zm = (e, t, n) => {
	if (e.lte(0)) return new $.default(0);
	var r = [
		1,
		2,
		2.5,
		5
	], i = e.toNumber(), a = Math.floor(new $.default(i).abs().log(10).toNumber()), o = new $.default(10).pow(a), s = e.div(o).toNumber(), c = r.findIndex((e) => e >= s - 1e-10);
	if (c === -1 && (o = o.mul(10), c = 0), c += n, c >= r.length) {
		var l = Math.floor(c / r.length);
		c %= r.length, o = o.mul(new $.default(10).pow(l));
	}
	var u = r[c] ?? 1, d = new $.default(u).mul(o);
	return t ? d : new $.default(Math.ceil(d.toNumber()));
}, Qm = (e, t, n) => {
	var r = new $.default(1), i = new $.default(e);
	if (!i.isint() && n) {
		var a = Math.abs(e);
		a < 1 ? (r = new $.default(10).pow(Vm(e) - 1), i = new $.default(Math.floor(i.div(r).toNumber())).mul(r)) : a > 1 && (i = new $.default(Math.floor(e)));
	} else e === 0 ? i = new $.default(Math.floor((t - 1) / 2)) : n || (i = new $.default(Math.floor(e)));
	for (var o = Math.floor((t - 1) / 2), s = [], c = 0; c < t; c++) s.push(i.add(new $.default(c - o).mul(r)).toNumber());
	return s;
}, $m = function(e, t, n, r) {
	var i = arguments.length > 4 && arguments[4] !== void 0 ? arguments[4] : 0, a = arguments.length > 5 && arguments[5] !== void 0 ? arguments[5] : Xm;
	if (!Number.isFinite((t - e) / (n - 1))) return {
		step: new $.default(0),
		tickMin: new $.default(0),
		tickMax: new $.default(0)
	};
	var o = e < 0 && t > 0 ? Math.max(n, 3) : n, s = a(new $.default(t).sub(e).div(o - 1), r, i), c;
	e <= 0 && t >= 0 ? c = new $.default(0) : (c = new $.default(e).add(t).div(2), c = c.sub(new $.default(c).mod(s)));
	var l = Math.ceil(c.sub(e).div(s).toNumber()), u = Math.ceil(new $.default(t).sub(c).div(s).toNumber()), d = l + u + 1;
	return d > o ? $m(e, t, o, r, i + 1, a) : (d < o && (u = t > 0 ? u + (o - d) : u, l = t > 0 ? l : l + (o - d)), {
		step: s,
		tickMin: c.sub(new $.default(l).mul(s)),
		tickMax: c.add(new $.default(u).mul(s))
	});
}, eh = function(e) {
	var t = Um(e, 2), n = t[0], r = t[1], i = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 6, a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !0, o = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : "auto", s = Math.max(i, 2), c = Um(Ym([n, r]), 2), l = c[0], u = c[1];
	if (l === -1e400 || u === 1e400) {
		var d = u === 1e400 ? [l, ...Array(s - 1).fill(1e400)] : [...Array(s - 1).fill(-1e400), u];
		return n > r ? d.reverse() : d;
	}
	if (l === u) return Qm(l, i, a);
	var f = $m(l, u, s, a, 0, o === "snap125" ? Zm : Xm), p = f.step, m = Hm(f.tickMin, f.tickMax.add(new $.default(.1).mul(p)), p);
	return n > r ? m.reverse() : m;
}, th = function(e, t) {
	var n = Um(e, 2), r = n[0], i = n[1], a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !0, o = arguments.length > 3 && arguments[3] !== void 0 ? arguments[3] : "auto", s = Um(Ym([r, i]), 2), c = s[0], l = s[1];
	if (c === -1e400 || l === 1e400) return [r, i];
	if (c === l) return [c];
	var u = o === "snap125" ? Zm : Xm, d = Math.max(t, 2), f = u(new $.default(l).sub(c).div(d - 1), a, 0), p = [...Hm(new $.default(c), new $.default(l), f), l];
	if (a === !1) {
		p = p.map((e) => Math.round(e));
		var m = p.length - 1;
		m > 0 && p[m] === p[m - 1] && (p = p.slice(0, m));
	}
	return r > i ? p.reverse() : p;
}, nh = (e) => e.rootProps.barCategoryGap, rh = (e) => e.rootProps.stackOffset, ih = (e) => e.rootProps.reverseStackOrder, ah = (e) => e.options.chartName, oh = (e) => e.rootProps.syncId, sh = (e) => e.rootProps.syncMethod, ch = (e) => e.options.eventEmitter, lh = {
	grid: -100,
	barBackground: -50,
	area: 100,
	cursorRectangle: 200,
	bar: 300,
	line: 400,
	axis: 500,
	scatter: 600,
	activeBar: 1e3,
	cursorLine: 1100,
	activeDot: 1200,
	labelBackground: 1900,
	label: 2e3
}, uh = {
	allowDecimals: !1,
	allowDuplicatedCategory: !0,
	allowDataOverflow: !1,
	angle: 0,
	angleAxisId: 0,
	axisLine: !0,
	axisLineType: "polygon",
	cx: 0,
	cy: 0,
	hide: !1,
	includeHidden: !1,
	label: !1,
	niceTicks: "auto",
	orientation: "outer",
	reversed: !1,
	scale: "auto",
	tick: !0,
	tickLine: !0,
	tickSize: 8,
	type: "auto",
	zIndex: lh.axis
}, dh = {
	allowDataOverflow: !1,
	allowDecimals: !1,
	allowDuplicatedCategory: !0,
	angle: 0,
	axisLine: !0,
	includeHidden: !1,
	hide: !1,
	niceTicks: "auto",
	label: !1,
	orientation: "right",
	radiusAxisId: 0,
	reversed: !1,
	scale: "auto",
	tick: !0,
	tickCount: 5,
	tickLine: !0,
	type: "auto",
	zIndex: lh.axis
}, fh = (e, t) => {
	if (e && t) return e != null && e.reversed ? [t[1], t[0]] : t;
};
// node_modules/recharts/es6/util/getAxisTypeBasedOnLayout.js
function ph(e, t, n) {
	if (n !== "auto") return n;
	if (e != null) return al(e, t) ? "category" : "number";
}
// node_modules/recharts/es6/state/selectors/polarAxisSelectors.js
function mh(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function hh(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? mh(Object(n), !0).forEach(function(t) {
			gh(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : mh(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function gh(e, t, n) {
	return (t = _h(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function _h(e) {
	var t = vh(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function vh(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var yh = {
	allowDataOverflow: uh.allowDataOverflow,
	allowDecimals: uh.allowDecimals,
	allowDuplicatedCategory: !1,
	dataKey: void 0,
	domain: void 0,
	id: uh.angleAxisId,
	includeHidden: !1,
	name: void 0,
	reversed: uh.reversed,
	scale: uh.scale,
	tick: uh.tick,
	tickCount: void 0,
	ticks: void 0,
	type: uh.type,
	unit: void 0,
	niceTicks: "auto"
}, bh = {
	allowDataOverflow: dh.allowDataOverflow,
	allowDecimals: dh.allowDecimals,
	allowDuplicatedCategory: dh.allowDuplicatedCategory,
	dataKey: void 0,
	domain: void 0,
	id: dh.radiusAxisId,
	includeHidden: dh.includeHidden,
	name: void 0,
	reversed: dh.reversed,
	scale: dh.scale,
	tick: dh.tick,
	tickCount: dh.tickCount,
	ticks: void 0,
	type: dh.type,
	unit: void 0,
	niceTicks: "auto"
}, xh = H([(e, t) => {
	if (t != null) return e.polarAxis.angleAxis[t];
}, Du], (e, t) => {
	if (e != null) return e;
	var n = ph(t, "angleAxis", yh.type) ?? "category";
	return hh(hh({}, yh), {}, { type: n });
}), Sh = H([(e, t) => e.polarAxis.radiusAxis[t], Du], (e, t) => {
	if (e != null) return e;
	var n = ph(t, "radiusAxis", bh.type) ?? "category";
	return hh(hh({}, bh), {}, { type: n });
}), Ch = (e) => e.polarOptions, wh = H([
	Sl,
	Cl,
	q
], Kp), Th = H([Ch, wh], (e, t) => {
	if (e != null) return we(e.innerRadius, t, 0);
}), Eh = H([Ch, wh], (e, t) => {
	if (e != null) return we(e.outerRadius, t, t * .8);
}), Dh = H([Ch], (e) => e == null ? [0, 0] : [e.startAngle, e.endAngle]);
H([xh, Dh], fh);
var Oh = H([
	wh,
	Th,
	Eh
], (e, t, n) => {
	if (e != null && t != null && n != null) return [t, n];
});
H([Sh, Oh], fh);
var kh = H([
	J,
	Ch,
	Th,
	Eh,
	Sl,
	Cl
], (e, t, n, r, i, a) => {
	if (!(e !== "centric" && e !== "radial" || t == null || n == null || r == null)) {
		var o = t.cx, s = t.cy, c = t.startAngle, l = t.endAngle;
		return {
			cx: we(o, i, i / 2),
			cy: we(s, a, a / 2),
			innerRadius: n,
			outerRadius: r,
			startAngle: c,
			endAngle: l,
			clockWise: !1
		};
	}
}), Ah = (e, t) => t, jh = (e, t, n) => n;
// node_modules/recharts/es6/util/stacks/getStackSeriesIdentifier.js
function Mh(e) {
	return e?.id;
}
// node_modules/recharts/es6/state/selectors/combiners/combineDisplayedStackedData.js
function Nh(e, t, n) {
	var r = t.chartData, i = r === void 0 ? [] : r, a = n.allowDuplicatedCategory, o = n.dataKey, s = /* @__PURE__ */ new Map();
	return e.forEach((e) => {
		var t = e.data ?? i;
		if (t != null && t.length !== 0) {
			var n = Mh(e);
			t.forEach((t, r) => {
				var i = o == null || a ? r : String(rl(t, o, null)), c = rl(t, e.dataKey, 0), l = s.get(i) ?? {};
				Object.assign(l, { [n]: c }), s.set(i, l);
			});
		}
	}), Array.from(s.values());
}
// node_modules/recharts/es6/state/types/StackedGraphicalItem.js
function Ph(e) {
	return "stackId" in e && e.stackId != null && e.dataKey != null;
}
function Fh(e) {
	return "type" in e && (e.type === "area" || e.type === "bar" || e.type === "radialBar") && Ph(e);
}
// node_modules/recharts/es6/state/selectors/numberDomainEqualityCheck.js
var Ih = (e, t) => e === t ? !0 : e == null || t == null ? !1 : e[0] === t[0] && e[1] === t[1];
// node_modules/recharts/es6/state/selectors/arrayEqualityCheck.js
function Lh(e, t) {
	return Array.isArray(e) && Array.isArray(t) && e.length === 0 && t.length === 0 ? !0 : e === t;
}
function Rh(e, t) {
	if (e.length === t.length) {
		for (var n = 0; n < e.length; n++) if (e[n] !== t[n]) return !1;
		return !0;
	}
	return !1;
}
// node_modules/recharts/es6/state/selectors/selectTooltipAxisType.js
var zh = (e) => {
	var t = J(e);
	return t === "horizontal" ? "xAxis" : t === "vertical" ? "yAxis" : t === "centric" ? "angleAxis" : "radiusAxis";
};
// node_modules/recharts/es6/state/cartesianAxisSlice.js
function Bh(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Vh(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Bh(Object(n), !0).forEach(function(t) {
			Hh(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Bh(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Hh(e, t, n) {
	return (t = Uh(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Uh(e) {
	var t = Wh(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Wh(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var Gh = Ks({
	name: "cartesianAxis",
	initialState: {
		xAxis: {},
		yAxis: {},
		zAxis: {}
	},
	reducers: {
		addXAxis: {
			reducer(e, t) {
				e.xAxis[t.payload.id] = G(t.payload);
			},
			prepare: js()
		},
		replaceXAxis: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next;
				e.xAxis[r.id] !== void 0 && (r.id !== i.id && delete e.xAxis[r.id], e.xAxis[i.id] = G(i));
			},
			prepare: js()
		},
		removeXAxis: {
			reducer(e, t) {
				delete e.xAxis[t.payload.id];
			},
			prepare: js()
		},
		addYAxis: {
			reducer(e, t) {
				e.yAxis[t.payload.id] = G(t.payload);
			},
			prepare: js()
		},
		replaceYAxis: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next;
				e.yAxis[r.id] !== void 0 && (r.id !== i.id && delete e.yAxis[r.id], e.yAxis[i.id] = G(i));
			},
			prepare: js()
		},
		removeYAxis: {
			reducer(e, t) {
				delete e.yAxis[t.payload.id];
			},
			prepare: js()
		},
		addZAxis: {
			reducer(e, t) {
				e.zAxis[t.payload.id] = G(t.payload);
			},
			prepare: js()
		},
		replaceZAxis: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next;
				e.zAxis[r.id] !== void 0 && (r.id !== i.id && delete e.zAxis[r.id], e.zAxis[i.id] = G(i));
			},
			prepare: js()
		},
		removeZAxis: {
			reducer(e, t) {
				delete e.zAxis[t.payload.id];
			},
			prepare: js()
		},
		updateYAxisWidth(e, t) {
			var n = t.payload, r = n.id, i = n.width, a = e.yAxis[r];
			if (a) {
				var o = a.widthHistory || [];
				if (o.length === 3 && o[0] === o[2] && i === o[1] && i !== a.width && Math.abs(i - (o[0] ?? 0)) <= 1) return;
				var s = [...o, i].slice(-3);
				e.yAxis[r] = Vh(Vh({}, a), {}, {
					width: i,
					widthHistory: s
				});
			}
		},
		updateXAxisHeight(e, t) {
			var n = t.payload, r = n.id, i = n.height, a = e.xAxis[r];
			if (a) {
				var o = a.heightHistory || [];
				if (o.length === 3 && o[0] === o[2] && i === o[1] && i !== a.height && Math.abs(i - (o[0] ?? 0)) <= 1) return;
				var s = [...o, i].slice(-3);
				e.xAxis[r] = Vh(Vh({}, a), {}, {
					height: i,
					heightHistory: s
				});
			}
		}
	}
}), Kh = Gh.actions, qh = Kh.addXAxis, Jh = Kh.replaceXAxis, Yh = Kh.removeXAxis, Xh = Kh.addYAxis, Zh = Kh.replaceYAxis, Qh = Kh.removeYAxis;
Kh.addZAxis, Kh.replaceZAxis, Kh.removeZAxis;
var $h = Kh.updateYAxisWidth, eg = Kh.updateXAxisHeight, tg = Gh.reducer, ng = H([(e) => e.graphicalItems.cartesianItems, (e) => e.graphicalItems.polarItems], (e, t) => [...e, ...t]);
// node_modules/recharts/es6/state/selectors/effectiveDataKeySelectors.js
function rg(e, t) {
	return e === "horizontal" && t === "yAxis" || e === "vertical" && t === "xAxis" || e === "centric" && t === "radiusAxis" || e === "radial" && t === "angleAxis";
}
function ig(e, t, n, r) {
	return rg(n, r) ? e ?? t : t ?? e;
}
function ag(e, t, n) {
	var r = n.cartesianAxis, i = n.polarAxis;
	switch (t) {
		case "horizontal": return e.yAxisId == null ? void 0 : r.yAxis[e.yAxisId]?.dataKey;
		case "vertical": return e.xAxisId == null ? void 0 : r.xAxis[e.xAxisId]?.dataKey;
		case "centric": return e.radiusAxisId == null ? void 0 : i.radiusAxis[e.radiusAxisId]?.dataKey;
		case "radial": return e.angleAxisId == null ? void 0 : i.angleAxis[e.angleAxisId]?.dataKey;
		default: return;
	}
}
function og(e, t) {
	return t.dataKey ?? ag(t, J(e), e);
}
var sg = H([
	ng,
	J,
	(e) => e.cartesianAxis,
	(e) => e.polarAxis
], (e, t, n, r) => e.map((e) => e.dataKey ?? ag(e, t, {
	cartesianAxis: n,
	polarAxis: r
})).filter(Ae)), cg = (e) => e.tooltip.settings.axisId;
// node_modules/recharts/es6/util/scale/RechartsScale.js
function lg(e) {
	if (e != null) {
		var t = e.ticks, n = e.bandwidth, r = e.range(), i = [Math.min(...r), Math.max(...r)];
		return {
			domain: () => e.domain(),
			range: function(e) {
				function t() {
					return e.apply(this, arguments);
				}
				return t.toString = function() {
					return e.toString();
				}, t;
			}(() => i),
			rangeMin: () => i[0],
			rangeMax: () => i[1],
			isInRange(e) {
				var t = i[0], n = i[1];
				return t <= n ? e >= t && e <= n : e >= n && e <= t;
			},
			bandwidth: n ? () => n.call(e) : void 0,
			ticks: t ? (n) => t.call(e, n) : void 0,
			map: (t, n) => {
				var r = e(t);
				if (r != null) {
					if (e.bandwidth && n != null && n.position) {
						var i = e.bandwidth();
						switch (n.position) {
							case "middle":
								r += i / 2;
								break;
							case "end": r += i;
						}
					}
					return r;
				}
			}
		};
	}
}
// node_modules/recharts/es6/util/zoom/viewport.js
function ug(e, t) {
	return hg(e) || mg(e, t) || fg(e, t) || dg();
}
function dg() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function fg(e, t) {
	if (e) {
		if (typeof e == "string") return pg(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? pg(e, t) : void 0;
	}
}
function pg(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function mg(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function hg(e) {
	if (Array.isArray(e)) return e;
}
var gg = {
	startRatio: 0,
	endRatio: 1
}, _g = 1e-4, vg = 1e-9;
function yg(e) {
	return Number.isNaN(e) || e < 0 ? 0 : e > 1 ? 1 : e;
}
function bg(e) {
	return e.endRatio - e.startRatio;
}
function xg(e) {
	return e.startRatio <= vg && e.endRatio >= 1 - vg;
}
function Sg(e, t) {
	return Math.abs(e.startRatio - t.startRatio) < 1e-6 && Math.abs(e.endRatio - t.endRatio) < 1e-6;
}
function Cg(e) {
	var t = yg(e.startRatio), n = yg(e.endRatio);
	if (n < t) {
		var r = [n, t];
		t = r[0], n = r[1];
	}
	if (n - t < 1e-4) {
		var i = (t + n) / 2;
		t = Math.max(0, i - _g / 2), n = Math.min(1, t + _g), t = Math.max(0, n - _g);
	}
	return {
		startRatio: t,
		endRatio: n
	};
}
function wg(e, t) {
	var n = bg(t);
	if (xg(t) || n <= 0) return [e[0], e[1]];
	var r = ug(e, 2), i = r[0], a = (r[1] - i) / n, o = i - t.startRatio * a;
	return [o, o + a];
}
// node_modules/recharts/es6/state/selectors/combiners/combineCheckedDomain.js
var Tg = (e, t) => {
	if (t != null) {
		if (e === "linear") {
			if (!Am(t)) {
				for (var n, r, i = 0; i < t.length; i++) {
					var a = t[i];
					K(a) && ((n === void 0 || a < n) && (n = a), (r === void 0 || a > r) && (r = a));
				}
				return n !== void 0 && r !== void 0 ? [n, r] : void 0;
			}
			return t;
		}
		return t;
	}
};
// node_modules/d3-array/dist/d3-array.mjs
function Eg(e, t) {
	return e == null || t == null ? NaN : e < t ? -1 : e > t ? 1 : e >= t ? 0 : NaN;
}
function Dg(e, t) {
	return e == null || t == null ? NaN : t < e ? -1 : t > e ? 1 : t >= e ? 0 : NaN;
}
function Og(e) {
	let t, n, r;
	e.length === 2 ? (t = e === Eg || e === Dg ? e : kg, n = e, r = e) : (t = Eg, n = (t, n) => Eg(e(t), n), r = (t, n) => e(t) - n);
	function i(e, r, i = 0, a = e.length) {
		if (i < a) {
			if (t(r, r) !== 0) return a;
			do {
				let t = i + a >>> 1;
				n(e[t], r) < 0 ? i = t + 1 : a = t;
			} while (i < a);
		}
		return i;
	}
	function a(e, r, i = 0, a = e.length) {
		if (i < a) {
			if (t(r, r) !== 0) return a;
			do {
				let t = i + a >>> 1;
				n(e[t], r) <= 0 ? i = t + 1 : a = t;
			} while (i < a);
		}
		return i;
	}
	function o(e, t, n = 0, a = e.length) {
		let o = i(e, t, n, a - 1);
		return o > n && r(e[o - 1], t) > -r(e[o], t) ? o - 1 : o;
	}
	return {
		left: i,
		center: o,
		right: a
	};
}
function kg() {
	return 0;
}
function Ag(e) {
	return e === null ? NaN : +e;
}
function* jg(e, t) {
	if (t === void 0) for (let t of e) t != null && (t = +t) >= t && (yield t);
	else {
		let n = -1;
		for (let r of e) (r = t(r, ++n, e)) != null && (r = +r) >= r && (yield r);
	}
}
var Mg = Og(Eg), Ng = Mg.right;
Mg.left, Og(Ag).center;
var Pg = class extends Map {
	constructor(e, t = Rg) {
		if (super(), Object.defineProperties(this, {
			_intern: { value: /* @__PURE__ */ new Map() },
			_key: { value: t }
		}), e != null) for (let [t, n] of e) this.set(t, n);
	}
	get(e) {
		return super.get(Fg(this, e));
	}
	has(e) {
		return super.has(Fg(this, e));
	}
	set(e, t) {
		return super.set(Ig(this, e), t);
	}
	delete(e) {
		return super.delete(Lg(this, e));
	}
};
function Fg({ _intern: e, _key: t }, n) {
	let r = t(n);
	return e.has(r) ? e.get(r) : n;
}
function Ig({ _intern: e, _key: t }, n) {
	let r = t(n);
	return e.has(r) ? e.get(r) : (e.set(r, n), n);
}
function Lg({ _intern: e, _key: t }, n) {
	let r = t(n);
	return e.has(r) && (n = e.get(r), e.delete(r)), n;
}
function Rg(e) {
	return typeof e == "object" && e ? e.valueOf() : e;
}
function zg(e = Eg) {
	if (e === Eg) return Bg;
	if (typeof e != "function") throw TypeError("compare is not a function");
	return (t, n) => {
		let r = e(t, n);
		return r || r === 0 ? r : (e(n, n) === 0) - (e(t, t) === 0);
	};
}
function Bg(e, t) {
	return (e == null || !(e >= e)) - (t == null || !(t >= t)) || (e < t ? -1 : +(e > t));
}
Array.prototype.slice;
var Vg = Math.sqrt(50), Hg = Math.sqrt(10), Ug = Math.sqrt(2);
function Wg(e, t, n) {
	let r = (t - e) / Math.max(0, n), i = Math.floor(Math.log10(r)), a = r / 10 ** i, o = a >= Vg ? 10 : a >= Hg ? 5 : a >= Ug ? 2 : 1, s, c, l;
	return i < 0 ? (l = 10 ** -i / o, s = Math.round(e * l), c = Math.round(t * l), s / l < e && ++s, c / l > t && --c, l = -l) : (l = 10 ** i * o, s = Math.round(e / l), c = Math.round(t / l), s * l < e && ++s, c * l > t && --c), c < s && .5 <= n && n < 2 ? Wg(e, t, n * 2) : [
		s,
		c,
		l
	];
}
function Gg(e, t, n) {
	if (t = +t, e = +e, n = +n, !(n > 0)) return [];
	if (e === t) return [e];
	let r = t < e, [i, a, o] = r ? Wg(t, e, n) : Wg(e, t, n);
	if (!(a >= i)) return [];
	let s = a - i + 1, c = Array(s);
	if (r) {
		if (o < 0) for (let e = 0; e < s; ++e) c[e] = (a - e) / -o;
		else for (let e = 0; e < s; ++e) c[e] = (a - e) * o;
	} else if (o < 0) for (let e = 0; e < s; ++e) c[e] = (i + e) / -o;
	else for (let e = 0; e < s; ++e) c[e] = (i + e) * o;
	return c;
}
function Kg(e, t, n) {
	return t = +t, e = +e, n = +n, Wg(e, t, n)[2];
}
function qg(e, t, n) {
	t = +t, e = +e, n = +n;
	let r = t < e, i = r ? Kg(t, e, n) : Kg(e, t, n);
	return (r ? -1 : 1) * (i < 0 ? 1 / -i : i);
}
function Jg(e, t) {
	let n;
	if (t === void 0) for (let t of e) t != null && (n < t || n === void 0 && t >= t) && (n = t);
	else {
		let r = -1;
		for (let i of e) (i = t(i, ++r, e)) != null && (n < i || n === void 0 && i >= i) && (n = i);
	}
	return n;
}
function Yg(e, t) {
	let n;
	if (t === void 0) for (let t of e) t != null && (n > t || n === void 0 && t >= t) && (n = t);
	else {
		let r = -1;
		for (let i of e) (i = t(i, ++r, e)) != null && (n > i || n === void 0 && i >= i) && (n = i);
	}
	return n;
}
function Xg(e, t, n = 0, r = 1e400, i) {
	if (t = Math.floor(t), n = Math.floor(Math.max(0, n)), r = Math.floor(Math.min(e.length - 1, r)), !(n <= t && t <= r)) return e;
	for (i = i === void 0 ? Bg : zg(i); r > n;) {
		if (r - n > 600) {
			let a = r - n + 1, o = t - n + 1, s = Math.log(a), c = .5 * Math.exp(2 * s / 3), l = .5 * Math.sqrt(s * c * (a - c) / a) * (o - a / 2 < 0 ? -1 : 1), u = Math.max(n, Math.floor(t - o * c / a + l)), d = Math.min(r, Math.floor(t + (a - o) * c / a + l));
			Xg(e, t, u, d, i);
		}
		let a = e[t], o = n, s = r;
		for (Zg(e, n, t), i(e[r], a) > 0 && Zg(e, n, r); o < s;) {
			for (Zg(e, o, s), ++o, --s; i(e[o], a) < 0;) ++o;
			for (; i(e[s], a) > 0;) --s;
		}
		i(e[n], a) === 0 ? Zg(e, n, s) : (++s, Zg(e, s, r)), s <= t && (n = s + 1), t <= s && (r = s - 1);
	}
	return e;
}
function Zg(e, t, n) {
	let r = e[t];
	e[t] = e[n], e[n] = r;
}
function Qg(e, t, n) {
	if (e = Float64Array.from(jg(e, n)), (r = e.length) && !isNaN(t = +t)) {
		if (t <= 0 || r < 2) return Yg(e);
		if (t >= 1) return Jg(e);
		var r, i = (r - 1) * t, a = Math.floor(i), o = Jg(Xg(e, a).subarray(0, a + 1));
		return o + (Yg(e.subarray(a + 1)) - o) * (i - a);
	}
}
function $g(e, t, n = Ag) {
	if ((r = e.length) && !isNaN(t = +t)) {
		if (t <= 0 || r < 2) return +n(e[0], 0, e);
		if (t >= 1) return +n(e[r - 1], r - 1, e);
		var r, i = (r - 1) * t, a = Math.floor(i), o = +n(e[a], a, e);
		return o + (+n(e[a + 1], a + 1, e) - o) * (i - a);
	}
}
function e_(e, t, n) {
	e = +e, t = +t, n = (i = arguments.length) < 2 ? (t = e, e = 0, 1) : i < 3 ? 1 : +n;
	for (var r = -1, i = Math.max(0, Math.ceil((t - e) / n)) | 0, a = Array(i); ++r < i;) a[r] = e + r * n;
	return a;
}
// node_modules/d3-color/dist/d3-color.mjs
function t_(e, t, n) {
	e.prototype = t.prototype = n, n.constructor = e;
}
function n_(e, t) {
	var n = Object.create(e.prototype);
	for (var r in t) n[r] = t[r];
	return n;
}
function r_() {}
var i_ = .7, a_ = 1 / i_, o_ = "\\s*([+-]?\\d+)\\s*", s_ = "\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)\\s*", c_ = "\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)%\\s*", l_ = /^#([0-9a-f]{3,8})$/, u_ = RegExp(`^rgb\\(${o_},${o_},${o_}\\)$`), d_ = RegExp(`^rgb\\(${c_},${c_},${c_}\\)$`), f_ = RegExp(`^rgba\\(${o_},${o_},${o_},${s_}\\)$`), p_ = RegExp(`^rgba\\(${c_},${c_},${c_},${s_}\\)$`), m_ = RegExp(`^hsl\\(${s_},${c_},${c_}\\)$`), h_ = RegExp(`^hsla\\(${s_},${c_},${c_},${s_}\\)$`), g_ = {
	aliceblue: 0xf0f8ff,
	antiquewhite: 0xfaebd7,
	aqua: 65535,
	aquamarine: 8388564,
	azure: 0xf0ffff,
	beige: 0xf5f5dc,
	bisque: 0xffe4c4,
	black: 0,
	blanchedalmond: 0xffebcd,
	blue: 255,
	blueviolet: 9055202,
	brown: 0xa52a2a,
	burlywood: 0xdeb887,
	cadetblue: 6266528,
	chartreuse: 8388352,
	chocolate: 0xd2691e,
	coral: 0xff7f50,
	cornflowerblue: 6591981,
	cornsilk: 0xfff8dc,
	crimson: 0xdc143c,
	cyan: 65535,
	darkblue: 139,
	darkcyan: 35723,
	darkgoldenrod: 0xb8860b,
	darkgray: 0xa9a9a9,
	darkgreen: 25600,
	darkgrey: 0xa9a9a9,
	darkkhaki: 0xbdb76b,
	darkmagenta: 9109643,
	darkolivegreen: 5597999,
	darkorange: 0xff8c00,
	darkorchid: 0x9932cc,
	darkred: 9109504,
	darksalmon: 0xe9967a,
	darkseagreen: 9419919,
	darkslateblue: 4734347,
	darkslategray: 3100495,
	darkslategrey: 3100495,
	darkturquoise: 52945,
	darkviolet: 9699539,
	deeppink: 0xff1493,
	deepskyblue: 49151,
	dimgray: 6908265,
	dimgrey: 6908265,
	dodgerblue: 2003199,
	firebrick: 0xb22222,
	floralwhite: 0xfffaf0,
	forestgreen: 2263842,
	fuchsia: 0xff00ff,
	gainsboro: 0xdcdcdc,
	ghostwhite: 0xf8f8ff,
	gold: 0xffd700,
	goldenrod: 0xdaa520,
	gray: 8421504,
	green: 32768,
	greenyellow: 0xadff2f,
	grey: 8421504,
	honeydew: 0xf0fff0,
	hotpink: 0xff69b4,
	indianred: 0xcd5c5c,
	indigo: 4915330,
	ivory: 0xfffff0,
	khaki: 0xf0e68c,
	lavender: 0xe6e6fa,
	lavenderblush: 0xfff0f5,
	lawngreen: 8190976,
	lemonchiffon: 0xfffacd,
	lightblue: 0xadd8e6,
	lightcoral: 0xf08080,
	lightcyan: 0xe0ffff,
	lightgoldenrodyellow: 0xfafad2,
	lightgray: 0xd3d3d3,
	lightgreen: 9498256,
	lightgrey: 0xd3d3d3,
	lightpink: 0xffb6c1,
	lightsalmon: 0xffa07a,
	lightseagreen: 2142890,
	lightskyblue: 8900346,
	lightslategray: 7833753,
	lightslategrey: 7833753,
	lightsteelblue: 0xb0c4de,
	lightyellow: 0xffffe0,
	lime: 65280,
	limegreen: 3329330,
	linen: 0xfaf0e6,
	magenta: 0xff00ff,
	maroon: 8388608,
	mediumaquamarine: 6737322,
	mediumblue: 205,
	mediumorchid: 0xba55d3,
	mediumpurple: 9662683,
	mediumseagreen: 3978097,
	mediumslateblue: 8087790,
	mediumspringgreen: 64154,
	mediumturquoise: 4772300,
	mediumvioletred: 0xc71585,
	midnightblue: 1644912,
	mintcream: 0xf5fffa,
	mistyrose: 0xffe4e1,
	moccasin: 0xffe4b5,
	navajowhite: 0xffdead,
	navy: 128,
	oldlace: 0xfdf5e6,
	olive: 8421376,
	olivedrab: 7048739,
	orange: 0xffa500,
	orangered: 0xff4500,
	orchid: 0xda70d6,
	palegoldenrod: 0xeee8aa,
	palegreen: 0x98fb98,
	paleturquoise: 0xafeeee,
	palevioletred: 0xdb7093,
	papayawhip: 0xffefd5,
	peachpuff: 0xffdab9,
	peru: 0xcd853f,
	pink: 0xffc0cb,
	plum: 0xdda0dd,
	powderblue: 0xb0e0e6,
	purple: 8388736,
	rebeccapurple: 6697881,
	red: 0xff0000,
	rosybrown: 0xbc8f8f,
	royalblue: 4286945,
	saddlebrown: 9127187,
	salmon: 0xfa8072,
	sandybrown: 0xf4a460,
	seagreen: 3050327,
	seashell: 0xfff5ee,
	sienna: 0xa0522d,
	silver: 0xc0c0c0,
	skyblue: 8900331,
	slateblue: 6970061,
	slategray: 7372944,
	slategrey: 7372944,
	snow: 0xfffafa,
	springgreen: 65407,
	steelblue: 4620980,
	tan: 0xd2b48c,
	teal: 32896,
	thistle: 0xd8bfd8,
	tomato: 0xff6347,
	turquoise: 4251856,
	violet: 0xee82ee,
	wheat: 0xf5deb3,
	white: 0xffffff,
	whitesmoke: 0xf5f5f5,
	yellow: 0xffff00,
	yellowgreen: 0x9acd32
};
t_(r_, x_, {
	copy(e) {
		return Object.assign(new this.constructor(), this, e);
	},
	displayable() {
		return this.rgb().displayable();
	},
	hex: __,
	formatHex: __,
	formatHex8: v_,
	formatHsl: y_,
	formatRgb: b_,
	toString: b_
});
function __() {
	return this.rgb().formatHex();
}
function v_() {
	return this.rgb().formatHex8();
}
function y_() {
	return P_(this).formatHsl();
}
function b_() {
	return this.rgb().formatRgb();
}
function x_(e) {
	var t, n;
	return e = (e + "").trim().toLowerCase(), (t = l_.exec(e)) ? (n = t[1].length, t = parseInt(t[1], 16), n === 6 ? S_(t) : n === 3 ? new E_(t >> 8 & 15 | t >> 4 & 240, t >> 4 & 15 | t & 240, (t & 15) << 4 | t & 15, 1) : n === 8 ? C_(t >> 24 & 255, t >> 16 & 255, t >> 8 & 255, (t & 255) / 255) : n === 4 ? C_(t >> 12 & 15 | t >> 8 & 240, t >> 8 & 15 | t >> 4 & 240, t >> 4 & 15 | t & 240, ((t & 15) << 4 | t & 15) / 255) : null) : (t = u_.exec(e)) ? new E_(t[1], t[2], t[3], 1) : (t = d_.exec(e)) ? new E_(t[1] * 255 / 100, t[2] * 255 / 100, t[3] * 255 / 100, 1) : (t = f_.exec(e)) ? C_(t[1], t[2], t[3], t[4]) : (t = p_.exec(e)) ? C_(t[1] * 255 / 100, t[2] * 255 / 100, t[3] * 255 / 100, t[4]) : (t = m_.exec(e)) ? N_(t[1], t[2] / 100, t[3] / 100, 1) : (t = h_.exec(e)) ? N_(t[1], t[2] / 100, t[3] / 100, t[4]) : g_.hasOwnProperty(e) ? S_(g_[e]) : e === "transparent" ? new E_(NaN, NaN, NaN, 0) : null;
}
function S_(e) {
	return new E_(e >> 16 & 255, e >> 8 & 255, e & 255, 1);
}
function C_(e, t, n, r) {
	return r <= 0 && (e = t = n = NaN), new E_(e, t, n, r);
}
function w_(e) {
	return e instanceof r_ || (e = x_(e)), e ? (e = e.rgb(), new E_(e.r, e.g, e.b, e.opacity)) : new E_();
}
function T_(e, t, n, r) {
	return arguments.length === 1 ? w_(e) : new E_(e, t, n, r ?? 1);
}
function E_(e, t, n, r) {
	this.r = +e, this.g = +t, this.b = +n, this.opacity = +r;
}
t_(E_, T_, n_(r_, {
	brighter(e) {
		return e = e == null ? a_ : a_ ** +e, new E_(this.r * e, this.g * e, this.b * e, this.opacity);
	},
	darker(e) {
		return e = e == null ? i_ : i_ ** +e, new E_(this.r * e, this.g * e, this.b * e, this.opacity);
	},
	rgb() {
		return this;
	},
	clamp() {
		return new E_(j_(this.r), j_(this.g), j_(this.b), A_(this.opacity));
	},
	displayable() {
		return -.5 <= this.r && this.r < 255.5 && -.5 <= this.g && this.g < 255.5 && -.5 <= this.b && this.b < 255.5 && 0 <= this.opacity && this.opacity <= 1;
	},
	hex: D_,
	formatHex: D_,
	formatHex8: O_,
	formatRgb: k_,
	toString: k_
}));
function D_() {
	return `#${M_(this.r)}${M_(this.g)}${M_(this.b)}`;
}
function O_() {
	return `#${M_(this.r)}${M_(this.g)}${M_(this.b)}${M_((isNaN(this.opacity) ? 1 : this.opacity) * 255)}`;
}
function k_() {
	let e = A_(this.opacity);
	return `${e === 1 ? "rgb(" : "rgba("}${j_(this.r)}, ${j_(this.g)}, ${j_(this.b)}${e === 1 ? ")" : `, ${e})`}`;
}
function A_(e) {
	return isNaN(e) ? 1 : Math.max(0, Math.min(1, e));
}
function j_(e) {
	return Math.max(0, Math.min(255, Math.round(e) || 0));
}
function M_(e) {
	return e = j_(e), (e < 16 ? "0" : "") + e.toString(16);
}
function N_(e, t, n, r) {
	return r <= 0 ? e = t = n = NaN : n <= 0 || n >= 1 ? e = t = NaN : t <= 0 && (e = NaN), new I_(e, t, n, r);
}
function P_(e) {
	if (e instanceof I_) return new I_(e.h, e.s, e.l, e.opacity);
	if (e instanceof r_ || (e = x_(e)), !e) return new I_();
	if (e instanceof I_) return e;
	e = e.rgb();
	var t = e.r / 255, n = e.g / 255, r = e.b / 255, i = Math.min(t, n, r), a = Math.max(t, n, r), o = NaN, s = a - i, c = (a + i) / 2;
	return s ? (o = t === a ? (n - r) / s + (n < r) * 6 : n === a ? (r - t) / s + 2 : (t - n) / s + 4, s /= c < .5 ? a + i : 2 - a - i, o *= 60) : s = c > 0 && c < 1 ? 0 : o, new I_(o, s, c, e.opacity);
}
function F_(e, t, n, r) {
	return arguments.length === 1 ? P_(e) : new I_(e, t, n, r ?? 1);
}
function I_(e, t, n, r) {
	this.h = +e, this.s = +t, this.l = +n, this.opacity = +r;
}
t_(I_, F_, n_(r_, {
	brighter(e) {
		return e = e == null ? a_ : a_ ** +e, new I_(this.h, this.s, this.l * e, this.opacity);
	},
	darker(e) {
		return e = e == null ? i_ : i_ ** +e, new I_(this.h, this.s, this.l * e, this.opacity);
	},
	rgb() {
		var e = this.h % 360 + (this.h < 0) * 360, t = isNaN(e) || isNaN(this.s) ? 0 : this.s, n = this.l, r = n + (n < .5 ? n : 1 - n) * t, i = 2 * n - r;
		return new E_(z_(e >= 240 ? e - 240 : e + 120, i, r), z_(e, i, r), z_(e < 120 ? e + 240 : e - 120, i, r), this.opacity);
	},
	clamp() {
		return new I_(L_(this.h), R_(this.s), R_(this.l), A_(this.opacity));
	},
	displayable() {
		return (0 <= this.s && this.s <= 1 || isNaN(this.s)) && 0 <= this.l && this.l <= 1 && 0 <= this.opacity && this.opacity <= 1;
	},
	formatHsl() {
		let e = A_(this.opacity);
		return `${e === 1 ? "hsl(" : "hsla("}${L_(this.h)}, ${R_(this.s) * 100}%, ${R_(this.l) * 100}%${e === 1 ? ")" : `, ${e})`}`;
	}
}));
function L_(e) {
	return e = (e || 0) % 360, e < 0 ? e + 360 : e;
}
function R_(e) {
	return Math.max(0, Math.min(1, e || 0));
}
function z_(e, t, n) {
	return (e < 60 ? t + (n - t) * e / 60 : e < 180 ? n : e < 240 ? t + (n - t) * (240 - e) / 60 : t) * 255;
}
var B_ = Math.PI / 180, V_ = 180 / Math.PI, H_ = 18, U_ = .96422, W_ = 1, G_ = .82521, K_ = 4 / 29, q_ = 6 / 29, J_ = 3 * q_ * q_, Y_ = q_ * q_ * q_;
function X_(e) {
	if (e instanceof Q_) return new Q_(e.l, e.a, e.b, e.opacity);
	if (e instanceof a1) return o1(e);
	e instanceof E_ || (e = w_(e));
	var t = n1(e.r), n = n1(e.g), r = n1(e.b), i = $_((.2225045 * t + .7168786 * n + .0606169 * r) / W_), a, o;
	return t === n && n === r ? a = o = i : (a = $_((.4360747 * t + .3850649 * n + .1430804 * r) / U_), o = $_((.0139322 * t + .0971045 * n + .7141733 * r) / G_)), new Q_(116 * i - 16, 500 * (a - i), 200 * (i - o), e.opacity);
}
function Z_(e, t, n, r) {
	return arguments.length === 1 ? X_(e) : new Q_(e, t, n, r ?? 1);
}
function Q_(e, t, n, r) {
	this.l = +e, this.a = +t, this.b = +n, this.opacity = +r;
}
t_(Q_, Z_, n_(r_, {
	brighter(e) {
		return new Q_(this.l + H_ * (e ?? 1), this.a, this.b, this.opacity);
	},
	darker(e) {
		return new Q_(this.l - H_ * (e ?? 1), this.a, this.b, this.opacity);
	},
	rgb() {
		var e = (this.l + 16) / 116, t = isNaN(this.a) ? e : e + this.a / 500, n = isNaN(this.b) ? e : e - this.b / 200;
		return t = U_ * e1(t), e = W_ * e1(e), n = G_ * e1(n), new E_(t1(3.1338561 * t - 1.6168667 * e - .4906146 * n), t1(-.9787684 * t + 1.9161415 * e + .033454 * n), t1(.0719453 * t - .2289914 * e + 1.4052427 * n), this.opacity);
	}
}));
function $_(e) {
	return e > Y_ ? e ** (1 / 3) : e / J_ + K_;
}
function e1(e) {
	return e > q_ ? e * e * e : J_ * (e - K_);
}
function t1(e) {
	return 255 * (e <= .0031308 ? 12.92 * e : 1.055 * e ** (1 / 2.4) - .055);
}
function n1(e) {
	return (e /= 255) <= .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4;
}
function r1(e) {
	if (e instanceof a1) return new a1(e.h, e.c, e.l, e.opacity);
	if (e instanceof Q_ || (e = X_(e)), e.a === 0 && e.b === 0) return new a1(NaN, 0 < e.l && e.l < 100 ? 0 : NaN, e.l, e.opacity);
	var t = Math.atan2(e.b, e.a) * V_;
	return new a1(t < 0 ? t + 360 : t, Math.sqrt(e.a * e.a + e.b * e.b), e.l, e.opacity);
}
function i1(e, t, n, r) {
	return arguments.length === 1 ? r1(e) : new a1(e, t, n, r ?? 1);
}
function a1(e, t, n, r) {
	this.h = +e, this.c = +t, this.l = +n, this.opacity = +r;
}
function o1(e) {
	if (isNaN(e.h)) return new Q_(e.l, 0, 0, e.opacity);
	var t = e.h * B_;
	return new Q_(e.l, Math.cos(t) * e.c, Math.sin(t) * e.c, e.opacity);
}
t_(a1, i1, n_(r_, {
	brighter(e) {
		return new a1(this.h, this.c, this.l + H_ * (e ?? 1), this.opacity);
	},
	darker(e) {
		return new a1(this.h, this.c, this.l - H_ * (e ?? 1), this.opacity);
	},
	rgb() {
		return o1(this).rgb();
	}
}));
var s1 = -.14861, c1 = 1.78277, l1 = -.29227, u1 = -.90649, d1 = 1.97294, f1 = d1 * u1, p1 = d1 * c1, m1 = c1 * l1 - u1 * s1;
function h1(e) {
	if (e instanceof _1) return new _1(e.h, e.s, e.l, e.opacity);
	e instanceof E_ || (e = w_(e));
	var t = e.r / 255, n = e.g / 255, r = e.b / 255, i = (m1 * r + f1 * t - p1 * n) / (m1 + f1 - p1), a = r - i, o = (d1 * (n - i) - l1 * a) / u1, s = Math.sqrt(o * o + a * a) / (d1 * i * (1 - i)), c = s ? Math.atan2(o, a) * V_ - 120 : NaN;
	return new _1(c < 0 ? c + 360 : c, s, i, e.opacity);
}
function g1(e, t, n, r) {
	return arguments.length === 1 ? h1(e) : new _1(e, t, n, r ?? 1);
}
function _1(e, t, n, r) {
	this.h = +e, this.s = +t, this.l = +n, this.opacity = +r;
}
t_(_1, g1, n_(r_, {
	brighter(e) {
		return e = e == null ? a_ : a_ ** +e, new _1(this.h, this.s, this.l * e, this.opacity);
	},
	darker(e) {
		return e = e == null ? i_ : i_ ** +e, new _1(this.h, this.s, this.l * e, this.opacity);
	},
	rgb() {
		var e = isNaN(this.h) ? 0 : (this.h + 120) * B_, t = +this.l, n = isNaN(this.s) ? 0 : this.s * t * (1 - t), r = Math.cos(e), i = Math.sin(e);
		return new E_(255 * (t + n * (s1 * r + c1 * i)), 255 * (t + n * (l1 * r + u1 * i)), 255 * (t + d1 * r * n), this.opacity);
	}
}));
var v1 = (e) => () => e;
function y1(e, t) {
	return function(n) {
		return e + n * t;
	};
}
function b1(e, t, n) {
	return e **= +n, t = t ** +n - e, n = 1 / n, function(r) {
		return (e + r * t) ** +n;
	};
}
function x1(e, t) {
	var n = t - e;
	return n ? y1(e, n > 180 || n < -180 ? n - 360 * Math.round(n / 360) : n) : v1(isNaN(e) ? t : e);
}
function S1(e) {
	return (e = +e) == 1 ? C1 : function(t, n) {
		return n - t ? b1(t, n, e) : v1(isNaN(t) ? n : t);
	};
}
function C1(e, t) {
	var n = t - e;
	return n ? y1(e, n) : v1(isNaN(e) ? t : e);
}
var w1 = (function e(t) {
	var n = S1(t);
	function r(e, t) {
		var r = n((e = T_(e)).r, (t = T_(t)).r), i = n(e.g, t.g), a = n(e.b, t.b), o = C1(e.opacity, t.opacity);
		return function(t) {
			return e.r = r(t), e.g = i(t), e.b = a(t), e.opacity = o(t), e + "";
		};
	}
	return r.gamma = e, r;
})(1);
function T1(e, t) {
	t ||= [];
	var n = e ? Math.min(t.length, e.length) : 0, r = t.slice(), i;
	return function(a) {
		for (i = 0; i < n; ++i) r[i] = e[i] * (1 - a) + t[i] * a;
		return r;
	};
}
function E1(e) {
	return ArrayBuffer.isView(e) && !(e instanceof DataView);
}
function D1(e, t) {
	for (var n = t ? t.length : 0, r = e ? Math.min(n, e.length) : 0, i = Array(r), a = Array(n), o = 0; o < r; ++o) i[o] = I1(e[o], t[o]);
	for (; o < n; ++o) a[o] = t[o];
	return function(e) {
		for (o = 0; o < r; ++o) a[o] = i[o](e);
		return a;
	};
}
function O1(e, t) {
	var n = /* @__PURE__ */ new Date();
	return e = +e, t = +t, function(r) {
		return n.setTime(e * (1 - r) + t * r), n;
	};
}
function k1(e, t) {
	return e = +e, t = +t, function(n) {
		return e * (1 - n) + t * n;
	};
}
function A1(e, t) {
	var n = {}, r = {}, i;
	for (i in typeof e == "object" && e || (e = {}), typeof t == "object" && t || (t = {}), t) i in e ? n[i] = I1(e[i], t[i]) : r[i] = t[i];
	return function(e) {
		for (i in n) r[i] = n[i](e);
		return r;
	};
}
var j1 = /[-+]?(?:\d+\.?\d*|\.?\d+)(?:[eE][-+]?\d+)?/g, M1 = new RegExp(j1.source, "g");
function N1(e) {
	return function() {
		return e;
	};
}
function P1(e) {
	return function(t) {
		return e(t) + "";
	};
}
function F1(e, t) {
	var n = j1.lastIndex = M1.lastIndex = 0, r, i, a, o = -1, s = [], c = [];
	for (e += "", t += ""; (r = j1.exec(e)) && (i = M1.exec(t));) (a = i.index) > n && (a = t.slice(n, a), s[o] ? s[o] += a : s[++o] = a), (r = r[0]) === (i = i[0]) ? s[o] ? s[o] += i : s[++o] = i : (s[++o] = null, c.push({
		i: o,
		x: k1(r, i)
	})), n = M1.lastIndex;
	return n < t.length && (a = t.slice(n), s[o] ? s[o] += a : s[++o] = a), s.length < 2 ? c[0] ? P1(c[0].x) : N1(t) : (t = c.length, function(e) {
		for (var n = 0, r; n < t; ++n) s[(r = c[n]).i] = r.x(e);
		return s.join("");
	});
}
function I1(e, t) {
	var n = typeof t, r;
	return t == null || n === "boolean" ? v1(t) : (n === "number" ? k1 : n === "string" ? (r = x_(t)) ? (t = r, w1) : F1 : t instanceof x_ ? w1 : t instanceof Date ? O1 : E1(t) ? T1 : Array.isArray(t) ? D1 : typeof t.valueOf != "function" && typeof t.toString != "function" || isNaN(t) ? A1 : k1)(e, t);
}
function L1(e, t) {
	return e = +e, t = +t, function(n) {
		return Math.round(e * (1 - n) + t * n);
	};
}
var R1 = 1e-12;
function z1(e) {
	return ((e = Math.exp(e)) + 1 / e) / 2;
}
function B1(e) {
	return ((e = Math.exp(e)) - 1 / e) / 2;
}
function V1(e) {
	return ((e = Math.exp(2 * e)) - 1) / (e + 1);
}
(function e(t, n, r) {
	function i(e, i) {
		var a = e[0], o = e[1], s = e[2], c = i[0], l = i[1], u = i[2], d = c - a, f = l - o, p = d * d + f * f, m, h;
		if (p < R1) h = Math.log(u / s) / t, m = function(e) {
			return [
				a + e * d,
				o + e * f,
				s * Math.exp(t * e * h)
			];
		};
		else {
			var g = Math.sqrt(p), _ = (u * u - s * s + r * p) / (2 * s * n * g), v = (u * u - s * s - r * p) / (2 * u * n * g), y = Math.log(Math.sqrt(_ * _ + 1) - _);
			h = (Math.log(Math.sqrt(v * v + 1) - v) - y) / t, m = function(e) {
				var r = e * h, i = z1(y), c = s / (n * g) * (i * V1(t * r + y) - B1(y));
				return [
					a + c * d,
					o + c * f,
					s * i / z1(t * r + y)
				];
			};
		}
		return m.duration = Math.abs(h) * 1e3 * t / Math.SQRT2, m;
	}
	return i.rho = function(t) {
		var n = Math.max(.001, +t), r = n * n;
		return e(n, r, r * r);
	}, i;
})(Math.SQRT2, 2, 4);
function H1(e) {
	return (function t(n) {
		n = +n;
		function r(t, r) {
			var i = e((t = g1(t)).h, (r = g1(r)).h), a = C1(t.s, r.s), o = C1(t.l, r.l), s = C1(t.opacity, r.opacity);
			return function(e) {
				return t.h = i(e), t.s = a(e), t.l = o(e ** +n), t.opacity = s(e), t + "";
			};
		}
		return r.gamma = t, r;
	})(1);
}
H1(x1), H1(C1);
function U1(e, t) {
	t === void 0 && (t = e, e = I1);
	for (var n = 0, r = t.length - 1, i = t[0], a = Array(r < 0 ? 0 : r); n < r;) a[n] = e(i, i = t[++n]);
	return function(e) {
		var t = Math.max(0, Math.min(r - 1, Math.floor(e *= r)));
		return a[t](e - t);
	};
}
// node_modules/d3-format/dist/d3-format.mjs
function W1(e) {
	return Math.abs(e = Math.round(e)) >= 1e21 ? e.toLocaleString("en").replace(/,/g, "") : e.toString(10);
}
function G1(e, t) {
	if (!isFinite(e) || e === 0) return null;
	var n = (e = t ? e.toExponential(t - 1) : e.toExponential()).indexOf("e"), r = e.slice(0, n);
	return [r.length > 1 ? r[0] + r.slice(2) : r, +e.slice(n + 1)];
}
function K1(e) {
	return e = G1(Math.abs(e)), e ? e[1] : NaN;
}
function q1(e, t) {
	return function(n, r) {
		for (var i = n.length, a = [], o = 0, s = e[0], c = 0; i > 0 && s > 0 && (c + s + 1 > r && (s = Math.max(1, r - c)), a.push(n.substring(i -= s, i + s)), !((c += s + 1) > r));) s = e[o = (o + 1) % e.length];
		return a.reverse().join(t);
	};
}
function J1(e) {
	return function(t) {
		return t.replace(/[0-9]/g, function(t) {
			return e[+t];
		});
	};
}
var Y1 = /^(?:(.)?([<>=^]))?([+\-( ])?([$#])?(0)?(\d+)?(,)?(\.\d+)?(~)?([a-z%])?$/i;
function X1(e) {
	if (!(t = Y1.exec(e))) throw Error("invalid format: " + e);
	var t;
	return new Z1({
		fill: t[1],
		align: t[2],
		sign: t[3],
		symbol: t[4],
		zero: t[5],
		width: t[6],
		comma: t[7],
		precision: t[8] && t[8].slice(1),
		trim: t[9],
		type: t[10]
	});
}
X1.prototype = Z1.prototype;
function Z1(e) {
	this.fill = e.fill === void 0 ? " " : e.fill + "", this.align = e.align === void 0 ? ">" : e.align + "", this.sign = e.sign === void 0 ? "-" : e.sign + "", this.symbol = e.symbol === void 0 ? "" : e.symbol + "", this.zero = !!e.zero, this.width = e.width === void 0 ? void 0 : +e.width, this.comma = !!e.comma, this.precision = e.precision === void 0 ? void 0 : +e.precision, this.trim = !!e.trim, this.type = e.type === void 0 ? "" : e.type + "";
}
Z1.prototype.toString = function() {
	return this.fill + this.align + this.sign + this.symbol + (this.zero ? "0" : "") + (this.width === void 0 ? "" : Math.max(1, this.width | 0)) + (this.comma ? "," : "") + (this.precision === void 0 ? "" : "." + Math.max(0, this.precision | 0)) + (this.trim ? "~" : "") + this.type;
};
function Q1(e) {
	e: for (var t = e.length, n = 1, r = -1, i; n < t; ++n) switch (e[n]) {
		case ".":
			r = i = n;
			break;
		case "0":
			r === 0 && (r = n), i = n;
			break;
		default:
			if (!+e[n]) break e;
			r > 0 && (r = 0);
	}
	return r > 0 ? e.slice(0, r) + e.slice(i + 1) : e;
}
var $1;
function e0(e, t) {
	var n = G1(e, t);
	if (!n) return $1 = void 0, e.toPrecision(t);
	var r = n[0], i = n[1], a = i - ($1 = Math.max(-8, Math.min(8, Math.floor(i / 3))) * 3) + 1, o = r.length;
	return a === o ? r : a > o ? r + Array(a - o + 1).join("0") : a > 0 ? r.slice(0, a) + "." + r.slice(a) : "0." + Array(1 - a).join("0") + G1(e, Math.max(0, t + a - 1))[0];
}
function t0(e, t) {
	var n = G1(e, t);
	if (!n) return e + "";
	var r = n[0], i = n[1];
	return i < 0 ? "0." + Array(-i).join("0") + r : r.length > i + 1 ? r.slice(0, i + 1) + "." + r.slice(i + 1) : r + Array(i - r.length + 2).join("0");
}
var n0 = {
	"%": (e, t) => (e * 100).toFixed(t),
	b: (e) => Math.round(e).toString(2),
	c: (e) => e + "",
	d: W1,
	e: (e, t) => e.toExponential(t),
	f: (e, t) => e.toFixed(t),
	g: (e, t) => e.toPrecision(t),
	o: (e) => Math.round(e).toString(8),
	p: (e, t) => t0(e * 100, t),
	r: t0,
	s: e0,
	X: (e) => Math.round(e).toString(16).toUpperCase(),
	x: (e) => Math.round(e).toString(16)
};
function r0(e) {
	return e;
}
var i0 = Array.prototype.map, a0 = [
	"y",
	"z",
	"a",
	"f",
	"p",
	"n",
	"µ",
	"m",
	"",
	"k",
	"M",
	"G",
	"T",
	"P",
	"E",
	"Z",
	"Y"
];
function o0(e) {
	var t = e.grouping === void 0 || e.thousands === void 0 ? r0 : q1(i0.call(e.grouping, Number), e.thousands + ""), n = e.currency === void 0 ? "" : e.currency[0] + "", r = e.currency === void 0 ? "" : e.currency[1] + "", i = e.decimal === void 0 ? "." : e.decimal + "", a = e.numerals === void 0 ? r0 : J1(i0.call(e.numerals, String)), o = e.percent === void 0 ? "%" : e.percent + "", s = e.minus === void 0 ? "−" : e.minus + "", c = e.nan === void 0 ? "NaN" : e.nan + "";
	function l(e, l) {
		e = X1(e);
		var u = e.fill, d = e.align, f = e.sign, p = e.symbol, m = e.zero, h = e.width, g = e.comma, _ = e.precision, v = e.trim, y = e.type;
		y === "n" ? (g = !0, y = "g") : n0[y] || (_ === void 0 && (_ = 12), v = !0, y = "g"), (m || u === "0" && d === "=") && (m = !0, u = "0", d = "=");
		var b = (l && l.prefix !== void 0 ? l.prefix : "") + (p === "$" ? n : p === "#" && /[boxX]/.test(y) ? "0" + y.toLowerCase() : ""), x = (p === "$" ? r : /[%p]/.test(y) ? o : "") + (l && l.suffix !== void 0 ? l.suffix : ""), S = n0[y], C = /[defgprs%]/.test(y);
		_ = _ === void 0 ? 6 : /[gprs]/.test(y) ? Math.max(1, Math.min(21, _)) : Math.max(0, Math.min(20, _));
		function w(e) {
			var n = b, r = x, o, l, p;
			if (y === "c") r = S(e) + r, e = "";
			else {
				e = +e;
				var w = e < 0 || 1 / e < 0;
				if (e = isNaN(e) ? c : S(Math.abs(e), _), v && (e = Q1(e)), w && +e == 0 && f !== "+" && (w = !1), n = (w ? f === "(" ? f : s : f === "-" || f === "(" ? "" : f) + n, r = (y === "s" && !isNaN(e) && $1 !== void 0 ? a0[8 + $1 / 3] : "") + r + (w && f === "(" ? ")" : ""), C) {
					for (o = -1, l = e.length; ++o < l;) if (p = e.charCodeAt(o), 48 > p || p > 57) {
						r = (p === 46 ? i + e.slice(o + 1) : e.slice(o)) + r, e = e.slice(0, o);
						break;
					}
				}
			}
			g && !m && (e = t(e, 1e400));
			var T = n.length + e.length + r.length, E = T < h ? Array(h - T + 1).join(u) : "";
			switch (g && m && (e = t(E + e, E.length ? h - r.length : 1e400), E = ""), d) {
				case "<":
					e = n + e + r + E;
					break;
				case "=":
					e = n + E + e + r;
					break;
				case "^":
					e = E.slice(0, T = E.length >> 1) + n + e + r + E.slice(T);
					break;
				default: e = E + n + e + r;
			}
			return a(e);
		}
		return w.toString = function() {
			return e + "";
		}, w;
	}
	function u(e, t) {
		var n = Math.max(-8, Math.min(8, Math.floor(K1(t) / 3))) * 3, r = 10 ** -n, i = l((e = X1(e), e.type = "f", e), { suffix: a0[8 + n / 3] });
		return function(e) {
			return i(r * e);
		};
	}
	return {
		format: l,
		formatPrefix: u
	};
}
var s0, c0, l0;
u0({
	thousands: ",",
	grouping: [3],
	currency: ["$", ""]
});
function u0(e) {
	return s0 = o0(e), c0 = s0.format, l0 = s0.formatPrefix, s0;
}
function d0(e) {
	return Math.max(0, -K1(Math.abs(e)));
}
function f0(e, t) {
	return Math.max(0, Math.max(-8, Math.min(8, Math.floor(K1(t) / 3))) * 3 - K1(Math.abs(e)));
}
function p0(e, t) {
	return e = Math.abs(e), t = Math.abs(t) - e, Math.max(0, K1(t) - K1(e)) + 1;
}
// node_modules/d3-time/dist/d3-time.mjs
var m0 = /* @__PURE__ */ new Date(), h0 = /* @__PURE__ */ new Date();
function g0(e, t, n, r) {
	function i(t) {
		return e(t = arguments.length === 0 ? /* @__PURE__ */ new Date() : /* @__PURE__ */ new Date(+t)), t;
	}
	return i.floor = (t) => (e(t = /* @__PURE__ */ new Date(+t)), t), i.ceil = (n) => (e(n = /* @__PURE__ */ new Date(n - 1)), t(n, 1), e(n), n), i.round = (e) => {
		let t = i(e), n = i.ceil(e);
		return e - t < n - e ? t : n;
	}, i.offset = (e, n) => (t(e = /* @__PURE__ */ new Date(+e), n == null ? 1 : Math.floor(n)), e), i.range = (n, r, a) => {
		let o = [];
		if (n = i.ceil(n), a = a == null ? 1 : Math.floor(a), !(n < r) || !(a > 0)) return o;
		let s;
		do
			o.push(s = /* @__PURE__ */ new Date(+n)), t(n, a), e(n);
		while (s < n && n < r);
		return o;
	}, i.filter = (n) => g0((t) => {
		if (t >= t) for (; e(t), !n(t);) t.setTime(t - 1);
	}, (e, r) => {
		if (e >= e) {
			if (r < 0) for (; ++r <= 0;) for (; t(e, -1), !n(e););
			else for (; --r >= 0;) for (; t(e, 1), !n(e););
		}
	}), n && (i.count = (t, r) => (m0.setTime(+t), h0.setTime(+r), e(m0), e(h0), Math.floor(n(m0, h0))), i.every = (e) => (e = Math.floor(e), !isFinite(e) || !(e > 0) ? null : e > 1 ? i.filter(r ? (t) => r(t) % e === 0 : (t) => i.count(0, t) % e === 0) : i)), i;
}
var _0 = g0(() => {}, (e, t) => {
	e.setTime(+e + t);
}, (e, t) => t - e);
_0.every = (e) => (e = Math.floor(e), !isFinite(e) || !(e > 0) ? null : e > 1 ? g0((t) => {
	t.setTime(Math.floor(t / e) * e);
}, (t, n) => {
	t.setTime(+t + n * e);
}, (t, n) => (n - t) / e) : _0), _0.range;
var v0 = 1e3, y0 = v0 * 60, b0 = y0 * 60, x0 = b0 * 24, S0 = x0 * 7, C0 = x0 * 30, w0 = x0 * 365, T0 = g0((e) => {
	e.setTime(e - e.getMilliseconds());
}, (e, t) => {
	e.setTime(+e + t * v0);
}, (e, t) => (t - e) / v0, (e) => e.getUTCSeconds());
T0.range;
var E0 = g0((e) => {
	e.setTime(e - e.getMilliseconds() - e.getSeconds() * v0);
}, (e, t) => {
	e.setTime(+e + t * y0);
}, (e, t) => (t - e) / y0, (e) => e.getMinutes());
E0.range;
var D0 = g0((e) => {
	e.setUTCSeconds(0, 0);
}, (e, t) => {
	e.setTime(+e + t * y0);
}, (e, t) => (t - e) / y0, (e) => e.getUTCMinutes());
D0.range;
var O0 = g0((e) => {
	e.setTime(e - e.getMilliseconds() - e.getSeconds() * v0 - e.getMinutes() * y0);
}, (e, t) => {
	e.setTime(+e + t * b0);
}, (e, t) => (t - e) / b0, (e) => e.getHours());
O0.range;
var k0 = g0((e) => {
	e.setUTCMinutes(0, 0, 0);
}, (e, t) => {
	e.setTime(+e + t * b0);
}, (e, t) => (t - e) / b0, (e) => e.getUTCHours());
k0.range;
var A0 = g0((e) => e.setHours(0, 0, 0, 0), (e, t) => e.setDate(e.getDate() + t), (e, t) => (t - e - (t.getTimezoneOffset() - e.getTimezoneOffset()) * y0) / x0, (e) => e.getDate() - 1);
A0.range;
var j0 = g0((e) => {
	e.setUTCHours(0, 0, 0, 0);
}, (e, t) => {
	e.setUTCDate(e.getUTCDate() + t);
}, (e, t) => (t - e) / x0, (e) => e.getUTCDate() - 1);
j0.range;
var M0 = g0((e) => {
	e.setUTCHours(0, 0, 0, 0);
}, (e, t) => {
	e.setUTCDate(e.getUTCDate() + t);
}, (e, t) => (t - e) / x0, (e) => Math.floor(e / x0));
M0.range;
function N0(e) {
	return g0((t) => {
		t.setDate(t.getDate() - (t.getDay() + 7 - e) % 7), t.setHours(0, 0, 0, 0);
	}, (e, t) => {
		e.setDate(e.getDate() + t * 7);
	}, (e, t) => (t - e - (t.getTimezoneOffset() - e.getTimezoneOffset()) * y0) / S0);
}
var P0 = N0(0), F0 = N0(1), I0 = N0(2), L0 = N0(3), R0 = N0(4), z0 = N0(5), B0 = N0(6);
P0.range, F0.range, I0.range, L0.range, R0.range, z0.range, B0.range;
function V0(e) {
	return g0((t) => {
		t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 7 - e) % 7), t.setUTCHours(0, 0, 0, 0);
	}, (e, t) => {
		e.setUTCDate(e.getUTCDate() + t * 7);
	}, (e, t) => (t - e) / S0);
}
var H0 = V0(0), U0 = V0(1), W0 = V0(2), G0 = V0(3), K0 = V0(4), q0 = V0(5), J0 = V0(6);
H0.range, U0.range, W0.range, G0.range, K0.range, q0.range, J0.range;
var Y0 = g0((e) => {
	e.setDate(1), e.setHours(0, 0, 0, 0);
}, (e, t) => {
	e.setMonth(e.getMonth() + t);
}, (e, t) => t.getMonth() - e.getMonth() + (t.getFullYear() - e.getFullYear()) * 12, (e) => e.getMonth());
Y0.range;
var X0 = g0((e) => {
	e.setUTCDate(1), e.setUTCHours(0, 0, 0, 0);
}, (e, t) => {
	e.setUTCMonth(e.getUTCMonth() + t);
}, (e, t) => t.getUTCMonth() - e.getUTCMonth() + (t.getUTCFullYear() - e.getUTCFullYear()) * 12, (e) => e.getUTCMonth());
X0.range;
var Z0 = g0((e) => {
	e.setMonth(0, 1), e.setHours(0, 0, 0, 0);
}, (e, t) => {
	e.setFullYear(e.getFullYear() + t);
}, (e, t) => t.getFullYear() - e.getFullYear(), (e) => e.getFullYear());
Z0.every = (e) => !isFinite(e = Math.floor(e)) || !(e > 0) ? null : g0((t) => {
	t.setFullYear(Math.floor(t.getFullYear() / e) * e), t.setMonth(0, 1), t.setHours(0, 0, 0, 0);
}, (t, n) => {
	t.setFullYear(t.getFullYear() + n * e);
}), Z0.range;
var Q0 = g0((e) => {
	e.setUTCMonth(0, 1), e.setUTCHours(0, 0, 0, 0);
}, (e, t) => {
	e.setUTCFullYear(e.getUTCFullYear() + t);
}, (e, t) => t.getUTCFullYear() - e.getUTCFullYear(), (e) => e.getUTCFullYear());
Q0.every = (e) => !isFinite(e = Math.floor(e)) || !(e > 0) ? null : g0((t) => {
	t.setUTCFullYear(Math.floor(t.getUTCFullYear() / e) * e), t.setUTCMonth(0, 1), t.setUTCHours(0, 0, 0, 0);
}, (t, n) => {
	t.setUTCFullYear(t.getUTCFullYear() + n * e);
}), Q0.range;
function $0(e, t, n, r, i, a) {
	let o = [
		[
			T0,
			1,
			v0
		],
		[
			T0,
			5,
			5 * v0
		],
		[
			T0,
			15,
			15 * v0
		],
		[
			T0,
			30,
			30 * v0
		],
		[
			a,
			1,
			y0
		],
		[
			a,
			5,
			5 * y0
		],
		[
			a,
			15,
			15 * y0
		],
		[
			a,
			30,
			30 * y0
		],
		[
			i,
			1,
			b0
		],
		[
			i,
			3,
			3 * b0
		],
		[
			i,
			6,
			6 * b0
		],
		[
			i,
			12,
			12 * b0
		],
		[
			r,
			1,
			x0
		],
		[
			r,
			2,
			2 * x0
		],
		[
			n,
			1,
			S0
		],
		[
			t,
			1,
			C0
		],
		[
			t,
			3,
			3 * C0
		],
		[
			e,
			1,
			w0
		]
	];
	function s(e, t, n) {
		let r = t < e;
		r && ([e, t] = [t, e]);
		let i = n && typeof n.range == "function" ? n : c(e, t, n), a = i ? i.range(e, +t + 1) : [];
		return r ? a.reverse() : a;
	}
	function c(t, n, r) {
		let i = Math.abs(n - t) / r, a = Og(([, , e]) => e).right(o, i);
		if (a === o.length) return e.every(qg(t / w0, n / w0, r));
		if (a === 0) return _0.every(Math.max(qg(t, n, r), 1));
		let [s, c] = o[i / o[a - 1][2] < o[a][2] / i ? a - 1 : a];
		return s.every(c);
	}
	return [s, c];
}
var [ev, tv] = $0(Q0, X0, H0, M0, k0, D0), [nv, rv] = $0(Z0, Y0, P0, A0, O0, E0);
// node_modules/d3-time-format/dist/d3-time-format.mjs
function iv(e) {
	if (0 <= e.y && e.y < 100) {
		var t = new Date(-1, e.m, e.d, e.H, e.M, e.S, e.L);
		return t.setFullYear(e.y), t;
	}
	return new Date(e.y, e.m, e.d, e.H, e.M, e.S, e.L);
}
function av(e) {
	if (0 <= e.y && e.y < 100) {
		var t = new Date(Date.UTC(-1, e.m, e.d, e.H, e.M, e.S, e.L));
		return t.setUTCFullYear(e.y), t;
	}
	return new Date(Date.UTC(e.y, e.m, e.d, e.H, e.M, e.S, e.L));
}
function ov(e, t, n) {
	return {
		y: e,
		m: t,
		d: n,
		H: 0,
		M: 0,
		S: 0,
		L: 0
	};
}
function sv(e) {
	var t = e.dateTime, n = e.date, r = e.time, i = e.periods, a = e.days, o = e.shortDays, s = e.months, c = e.shortMonths, l = mv(i), u = hv(i), d = mv(a), f = hv(a), p = mv(o), m = hv(o), h = mv(s), g = hv(s), _ = mv(c), v = hv(c), y = {
		a: N,
		A: ee,
		b: P,
		B: te,
		c: null,
		d: Iv,
		e: Iv,
		f: Vv,
		g: Qv,
		G: ey,
		H: Lv,
		I: Rv,
		j: zv,
		L: Bv,
		m: Hv,
		M: Uv,
		p: ne,
		q: re,
		Q: Cy,
		s: wy,
		S: Wv,
		u: Gv,
		U: Kv,
		V: Jv,
		w: Yv,
		W: Xv,
		x: null,
		X: null,
		y: Zv,
		Y: $v,
		Z: ty,
		"%": Sy
	}, b = {
		a: ie,
		A: ae,
		b: oe,
		B: se,
		c: null,
		d: ny,
		e: ny,
		f: sy,
		g: vy,
		G: by,
		H: ry,
		I: iy,
		j: ay,
		L: oy,
		m: cy,
		M: ly,
		p: ce,
		q: le,
		Q: Cy,
		s: wy,
		S: uy,
		u: dy,
		U: fy,
		V: my,
		w: hy,
		W: gy,
		x: null,
		X: null,
		y: _y,
		Y: yy,
		Z: xy,
		"%": Sy
	}, x = {
		a: E,
		A: D,
		b: O,
		B: k,
		c: A,
		d: Ev,
		e: Ev,
		f: Mv,
		g: Sv,
		G: xv,
		H: Ov,
		I: Ov,
		j: Dv,
		L: jv,
		m: Tv,
		M: kv,
		p: T,
		q: wv,
		Q: Pv,
		s: Fv,
		S: Av,
		u: _v,
		U: vv,
		V: yv,
		w: gv,
		W: bv,
		x: j,
		X: M,
		y: Sv,
		Y: xv,
		Z: Cv,
		"%": Nv
	};
	y.x = S(n, y), y.X = S(r, y), y.c = S(t, y), b.x = S(n, b), b.X = S(r, b), b.c = S(t, b);
	function S(e, t) {
		return function(n) {
			var r = [], i = -1, a = 0, o = e.length, s, c, l;
			for (n instanceof Date || (n = /* @__PURE__ */ new Date(+n)); ++i < o;) e.charCodeAt(i) === 37 && (r.push(e.slice(a, i)), (c = cv[s = e.charAt(++i)]) == null ? c = s === "e" ? " " : "0" : s = e.charAt(++i), (l = t[s]) && (s = l(n, c)), r.push(s), a = i + 1);
			return r.push(e.slice(a, i)), r.join("");
		};
	}
	function C(e, t) {
		return function(n) {
			var r = ov(1900, void 0, 1), i = w(r, e, n += "", 0), a, o;
			if (i != n.length) return null;
			if ("Q" in r) return new Date(r.Q);
			if ("s" in r) return new Date(r.s * 1e3 + ("L" in r ? r.L : 0));
			if (t && !("Z" in r) && (r.Z = 0), "p" in r && (r.H = r.H % 12 + r.p * 12), r.m === void 0 && (r.m = "q" in r ? r.q : 0), "V" in r) {
				if (r.V < 1 || r.V > 53) return null;
				"w" in r || (r.w = 1), "Z" in r ? (a = av(ov(r.y, 0, 1)), o = a.getUTCDay(), a = o > 4 || o === 0 ? U0.ceil(a) : U0(a), a = j0.offset(a, (r.V - 1) * 7), r.y = a.getUTCFullYear(), r.m = a.getUTCMonth(), r.d = a.getUTCDate() + (r.w + 6) % 7) : (a = iv(ov(r.y, 0, 1)), o = a.getDay(), a = o > 4 || o === 0 ? F0.ceil(a) : F0(a), a = A0.offset(a, (r.V - 1) * 7), r.y = a.getFullYear(), r.m = a.getMonth(), r.d = a.getDate() + (r.w + 6) % 7);
			} else ("W" in r || "U" in r) && ("w" in r || (r.w = "u" in r ? r.u % 7 : +("W" in r)), o = "Z" in r ? av(ov(r.y, 0, 1)).getUTCDay() : iv(ov(r.y, 0, 1)).getDay(), r.m = 0, r.d = "W" in r ? (r.w + 6) % 7 + r.W * 7 - (o + 5) % 7 : r.w + r.U * 7 - (o + 6) % 7);
			return "Z" in r ? (r.H += r.Z / 100 | 0, r.M += r.Z % 100, av(r)) : iv(r);
		};
	}
	function w(e, t, n, r) {
		for (var i = 0, a = t.length, o = n.length, s, c; i < a;) {
			if (r >= o) return -1;
			if (s = t.charCodeAt(i++), s === 37) {
				if (s = t.charAt(i++), c = x[s in cv ? t.charAt(i++) : s], !c || (r = c(e, n, r)) < 0) return -1;
			} else if (s != n.charCodeAt(r++)) return -1;
		}
		return r;
	}
	function T(e, t, n) {
		var r = l.exec(t.slice(n));
		return r ? (e.p = u.get(r[0].toLowerCase()), n + r[0].length) : -1;
	}
	function E(e, t, n) {
		var r = p.exec(t.slice(n));
		return r ? (e.w = m.get(r[0].toLowerCase()), n + r[0].length) : -1;
	}
	function D(e, t, n) {
		var r = d.exec(t.slice(n));
		return r ? (e.w = f.get(r[0].toLowerCase()), n + r[0].length) : -1;
	}
	function O(e, t, n) {
		var r = _.exec(t.slice(n));
		return r ? (e.m = v.get(r[0].toLowerCase()), n + r[0].length) : -1;
	}
	function k(e, t, n) {
		var r = h.exec(t.slice(n));
		return r ? (e.m = g.get(r[0].toLowerCase()), n + r[0].length) : -1;
	}
	function A(e, n, r) {
		return w(e, t, n, r);
	}
	function j(e, t, r) {
		return w(e, n, t, r);
	}
	function M(e, t, n) {
		return w(e, r, t, n);
	}
	function N(e) {
		return o[e.getDay()];
	}
	function ee(e) {
		return a[e.getDay()];
	}
	function P(e) {
		return c[e.getMonth()];
	}
	function te(e) {
		return s[e.getMonth()];
	}
	function ne(e) {
		return i[+(e.getHours() >= 12)];
	}
	function re(e) {
		return 1 + ~~(e.getMonth() / 3);
	}
	function ie(e) {
		return o[e.getUTCDay()];
	}
	function ae(e) {
		return a[e.getUTCDay()];
	}
	function oe(e) {
		return c[e.getUTCMonth()];
	}
	function se(e) {
		return s[e.getUTCMonth()];
	}
	function ce(e) {
		return i[+(e.getUTCHours() >= 12)];
	}
	function le(e) {
		return 1 + ~~(e.getUTCMonth() / 3);
	}
	return {
		format: function(e) {
			var t = S(e += "", y);
			return t.toString = function() {
				return e;
			}, t;
		},
		parse: function(e) {
			var t = C(e += "", !1);
			return t.toString = function() {
				return e;
			}, t;
		},
		utcFormat: function(e) {
			var t = S(e += "", b);
			return t.toString = function() {
				return e;
			}, t;
		},
		utcParse: function(e) {
			var t = C(e += "", !0);
			return t.toString = function() {
				return e;
			}, t;
		}
	};
}
var cv = {
	"-": "",
	_: " ",
	0: "0"
}, lv = /^\s*\d+/, uv = /^%/, dv = /[\\^$*+?|[\]().{}]/g;
function fv(e, t, n) {
	var r = e < 0 ? "-" : "", i = (r ? -e : e) + "", a = i.length;
	return r + (a < n ? Array(n - a + 1).join(t) + i : i);
}
function pv(e) {
	return e.replace(dv, "\\$&");
}
function mv(e) {
	return RegExp("^(?:" + e.map(pv).join("|") + ")", "i");
}
function hv(e) {
	return new Map(e.map((e, t) => [e.toLowerCase(), t]));
}
function gv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 1));
	return r ? (e.w = +r[0], n + r[0].length) : -1;
}
function _v(e, t, n) {
	var r = lv.exec(t.slice(n, n + 1));
	return r ? (e.u = +r[0], n + r[0].length) : -1;
}
function vv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.U = +r[0], n + r[0].length) : -1;
}
function yv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.V = +r[0], n + r[0].length) : -1;
}
function bv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.W = +r[0], n + r[0].length) : -1;
}
function xv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 4));
	return r ? (e.y = +r[0], n + r[0].length) : -1;
}
function Sv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.y = +r[0] + (+r[0] > 68 ? 1900 : 2e3), n + r[0].length) : -1;
}
function Cv(e, t, n) {
	var r = /^(Z)|([+-]\d\d)(?::?(\d\d))?/.exec(t.slice(n, n + 6));
	return r ? (e.Z = r[1] ? 0 : -(r[2] + (r[3] || "00")), n + r[0].length) : -1;
}
function wv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 1));
	return r ? (e.q = r[0] * 3 - 3, n + r[0].length) : -1;
}
function Tv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.m = r[0] - 1, n + r[0].length) : -1;
}
function Ev(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.d = +r[0], n + r[0].length) : -1;
}
function Dv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 3));
	return r ? (e.m = 0, e.d = +r[0], n + r[0].length) : -1;
}
function Ov(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.H = +r[0], n + r[0].length) : -1;
}
function kv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.M = +r[0], n + r[0].length) : -1;
}
function Av(e, t, n) {
	var r = lv.exec(t.slice(n, n + 2));
	return r ? (e.S = +r[0], n + r[0].length) : -1;
}
function jv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 3));
	return r ? (e.L = +r[0], n + r[0].length) : -1;
}
function Mv(e, t, n) {
	var r = lv.exec(t.slice(n, n + 6));
	return r ? (e.L = Math.floor(r[0] / 1e3), n + r[0].length) : -1;
}
function Nv(e, t, n) {
	var r = uv.exec(t.slice(n, n + 1));
	return r ? n + r[0].length : -1;
}
function Pv(e, t, n) {
	var r = lv.exec(t.slice(n));
	return r ? (e.Q = +r[0], n + r[0].length) : -1;
}
function Fv(e, t, n) {
	var r = lv.exec(t.slice(n));
	return r ? (e.s = +r[0], n + r[0].length) : -1;
}
function Iv(e, t) {
	return fv(e.getDate(), t, 2);
}
function Lv(e, t) {
	return fv(e.getHours(), t, 2);
}
function Rv(e, t) {
	return fv(e.getHours() % 12 || 12, t, 2);
}
function zv(e, t) {
	return fv(1 + A0.count(Z0(e), e), t, 3);
}
function Bv(e, t) {
	return fv(e.getMilliseconds(), t, 3);
}
function Vv(e, t) {
	return Bv(e, t) + "000";
}
function Hv(e, t) {
	return fv(e.getMonth() + 1, t, 2);
}
function Uv(e, t) {
	return fv(e.getMinutes(), t, 2);
}
function Wv(e, t) {
	return fv(e.getSeconds(), t, 2);
}
function Gv(e) {
	var t = e.getDay();
	return t === 0 ? 7 : t;
}
function Kv(e, t) {
	return fv(P0.count(Z0(e) - 1, e), t, 2);
}
function qv(e) {
	var t = e.getDay();
	return t >= 4 || t === 0 ? R0(e) : R0.ceil(e);
}
function Jv(e, t) {
	return e = qv(e), fv(R0.count(Z0(e), e) + (Z0(e).getDay() === 4), t, 2);
}
function Yv(e) {
	return e.getDay();
}
function Xv(e, t) {
	return fv(F0.count(Z0(e) - 1, e), t, 2);
}
function Zv(e, t) {
	return fv(e.getFullYear() % 100, t, 2);
}
function Qv(e, t) {
	return e = qv(e), fv(e.getFullYear() % 100, t, 2);
}
function $v(e, t) {
	return fv(e.getFullYear() % 1e4, t, 4);
}
function ey(e, t) {
	var n = e.getDay();
	return e = n >= 4 || n === 0 ? R0(e) : R0.ceil(e), fv(e.getFullYear() % 1e4, t, 4);
}
function ty(e) {
	var t = e.getTimezoneOffset();
	return (t > 0 ? "-" : (t *= -1, "+")) + fv(t / 60 | 0, "0", 2) + fv(t % 60, "0", 2);
}
function ny(e, t) {
	return fv(e.getUTCDate(), t, 2);
}
function ry(e, t) {
	return fv(e.getUTCHours(), t, 2);
}
function iy(e, t) {
	return fv(e.getUTCHours() % 12 || 12, t, 2);
}
function ay(e, t) {
	return fv(1 + j0.count(Q0(e), e), t, 3);
}
function oy(e, t) {
	return fv(e.getUTCMilliseconds(), t, 3);
}
function sy(e, t) {
	return oy(e, t) + "000";
}
function cy(e, t) {
	return fv(e.getUTCMonth() + 1, t, 2);
}
function ly(e, t) {
	return fv(e.getUTCMinutes(), t, 2);
}
function uy(e, t) {
	return fv(e.getUTCSeconds(), t, 2);
}
function dy(e) {
	var t = e.getUTCDay();
	return t === 0 ? 7 : t;
}
function fy(e, t) {
	return fv(H0.count(Q0(e) - 1, e), t, 2);
}
function py(e) {
	var t = e.getUTCDay();
	return t >= 4 || t === 0 ? K0(e) : K0.ceil(e);
}
function my(e, t) {
	return e = py(e), fv(K0.count(Q0(e), e) + (Q0(e).getUTCDay() === 4), t, 2);
}
function hy(e) {
	return e.getUTCDay();
}
function gy(e, t) {
	return fv(U0.count(Q0(e) - 1, e), t, 2);
}
function _y(e, t) {
	return fv(e.getUTCFullYear() % 100, t, 2);
}
function vy(e, t) {
	return e = py(e), fv(e.getUTCFullYear() % 100, t, 2);
}
function yy(e, t) {
	return fv(e.getUTCFullYear() % 1e4, t, 4);
}
function by(e, t) {
	var n = e.getUTCDay();
	return e = n >= 4 || n === 0 ? K0(e) : K0.ceil(e), fv(e.getUTCFullYear() % 1e4, t, 4);
}
function xy() {
	return "+0000";
}
function Sy() {
	return "%";
}
function Cy(e) {
	return +e;
}
function wy(e) {
	return Math.floor(e / 1e3);
}
var Ty, Ey, Dy, Oy;
ky({
	dateTime: "%x, %X",
	date: "%-m/%-d/%Y",
	time: "%-I:%M:%S %p",
	periods: ["AM", "PM"],
	days: [
		"Sunday",
		"Monday",
		"Tuesday",
		"Wednesday",
		"Thursday",
		"Friday",
		"Saturday"
	],
	shortDays: [
		"Sun",
		"Mon",
		"Tue",
		"Wed",
		"Thu",
		"Fri",
		"Sat"
	],
	months: [
		"January",
		"February",
		"March",
		"April",
		"May",
		"June",
		"July",
		"August",
		"September",
		"October",
		"November",
		"December"
	],
	shortMonths: [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec"
	]
});
function ky(e) {
	return Ty = sv(e), Ey = Ty.format, Ty.parse, Dy = Ty.utcFormat, Oy = Ty.utcParse, Ty;
}
var Ay = "%Y-%m-%dT%H:%M:%S.%LZ";
Date.prototype.toISOString || Dy(Ay), +/* @__PURE__ */ new Date("2000-01-01T00:00:00.000Z") || Oy(Ay);
// node_modules/d3-scale/dist/d3-scale.mjs
function jy(e, t) {
	switch (arguments.length) {
		case 0: break;
		case 1:
			this.range(e);
			break;
		default: this.range(t).domain(e);
	}
	return this;
}
function My(e, t) {
	switch (arguments.length) {
		case 0: break;
		case 1:
			typeof e == "function" ? this.interpolator(e) : this.range(e);
			break;
		default: this.domain(e), typeof t == "function" ? this.interpolator(t) : this.range(t);
	}
	return this;
}
var Ny = Symbol("implicit");
function Py() {
	var e = new Pg(), t = [], n = [], r = Ny;
	function i(i) {
		let a = e.get(i);
		if (a === void 0) {
			if (r !== Ny) return r;
			e.set(i, a = t.push(i) - 1);
		}
		return n[a % n.length];
	}
	return i.domain = function(n) {
		if (!arguments.length) return t.slice();
		t = [], e = new Pg();
		for (let r of n) e.has(r) || e.set(r, t.push(r) - 1);
		return i;
	}, i.range = function(e) {
		return arguments.length ? (n = Array.from(e), i) : n.slice();
	}, i.unknown = function(e) {
		return arguments.length ? (r = e, i) : r;
	}, i.copy = function() {
		return Py(t, n).unknown(r);
	}, jy.apply(i, arguments), i;
}
function Fy() {
	var e = Py().unknown(void 0), t = e.domain, n = e.range, r = 0, i = 1, a, o, s = !1, c = 0, l = 0, u = .5;
	delete e.unknown;
	function d() {
		var e = t().length, d = i < r, f = d ? i : r, p = d ? r : i;
		a = (p - f) / Math.max(1, e - c + l * 2), s && (a = Math.floor(a)), f += (p - f - a * (e - c)) * u, o = a * (1 - c), s && (f = Math.round(f), o = Math.round(o));
		var m = e_(e).map(function(e) {
			return f + a * e;
		});
		return n(d ? m.reverse() : m);
	}
	return e.domain = function(e) {
		return arguments.length ? (t(e), d()) : t();
	}, e.range = function(e) {
		return arguments.length ? ([r, i] = e, r = +r, i = +i, d()) : [r, i];
	}, e.rangeRound = function(e) {
		return [r, i] = e, r = +r, i = +i, s = !0, d();
	}, e.bandwidth = function() {
		return o;
	}, e.step = function() {
		return a;
	}, e.round = function(e) {
		return arguments.length ? (s = !!e, d()) : s;
	}, e.padding = function(e) {
		return arguments.length ? (c = Math.min(1, l = +e), d()) : c;
	}, e.paddingInner = function(e) {
		return arguments.length ? (c = Math.min(1, e), d()) : c;
	}, e.paddingOuter = function(e) {
		return arguments.length ? (l = +e, d()) : l;
	}, e.align = function(e) {
		return arguments.length ? (u = Math.max(0, Math.min(1, e)), d()) : u;
	}, e.copy = function() {
		return Fy(t(), [r, i]).round(s).paddingInner(c).paddingOuter(l).align(u);
	}, jy.apply(d(), arguments);
}
function Iy(e) {
	var t = e.copy;
	return e.padding = e.paddingOuter, delete e.paddingInner, delete e.paddingOuter, e.copy = function() {
		return Iy(t());
	}, e;
}
function Ly() {
	return Iy(Fy.apply(null, arguments).paddingInner(1));
}
function Ry(e) {
	return function() {
		return e;
	};
}
function zy(e) {
	return +e;
}
var By = [0, 1];
function Vy(e) {
	return e;
}
function Hy(e, t) {
	return (t -= e = +e) ? function(n) {
		return (n - e) / t;
	} : Ry(isNaN(t) ? NaN : .5);
}
function Uy(e, t) {
	var n;
	return e > t && (n = e, e = t, t = n), function(n) {
		return Math.max(e, Math.min(t, n));
	};
}
function Wy(e, t, n) {
	var r = e[0], i = e[1], a = t[0], o = t[1];
	return i < r ? (r = Hy(i, r), a = n(o, a)) : (r = Hy(r, i), a = n(a, o)), function(e) {
		return a(r(e));
	};
}
function Gy(e, t, n) {
	var r = Math.min(e.length, t.length) - 1, i = Array(r), a = Array(r), o = -1;
	for (e[r] < e[0] && (e = e.slice().reverse(), t = t.slice().reverse()); ++o < r;) i[o] = Hy(e[o], e[o + 1]), a[o] = n(t[o], t[o + 1]);
	return function(t) {
		var n = Ng(e, t, 1, r) - 1;
		return a[n](i[n](t));
	};
}
function Ky(e, t) {
	return t.domain(e.domain()).range(e.range()).interpolate(e.interpolate()).clamp(e.clamp()).unknown(e.unknown());
}
function qy() {
	var e = By, t = By, n = I1, r, i, a, o = Vy, s, c, l;
	function u() {
		var n = Math.min(e.length, t.length);
		return o !== Vy && (o = Uy(e[0], e[n - 1])), s = n > 2 ? Gy : Wy, c = l = null, d;
	}
	function d(i) {
		return i == null || isNaN(i = +i) ? a : (c ||= s(e.map(r), t, n))(r(o(i)));
	}
	return d.invert = function(n) {
		return o(i((l ||= s(t, e.map(r), k1))(n)));
	}, d.domain = function(t) {
		return arguments.length ? (e = Array.from(t, zy), u()) : e.slice();
	}, d.range = function(e) {
		return arguments.length ? (t = Array.from(e), u()) : t.slice();
	}, d.rangeRound = function(e) {
		return t = Array.from(e), n = L1, u();
	}, d.clamp = function(e) {
		return arguments.length ? (o = e ? !0 : Vy, u()) : o !== Vy;
	}, d.interpolate = function(e) {
		return arguments.length ? (n = e, u()) : n;
	}, d.unknown = function(e) {
		return arguments.length ? (a = e, d) : a;
	}, function(e, t) {
		return r = e, i = t, u();
	};
}
function Jy() {
	return qy()(Vy, Vy);
}
function Yy(e, t, n, r) {
	var i = qg(e, t, n), a;
	switch (r = X1(r ?? ",f"), r.type) {
		case "s":
			var o = Math.max(Math.abs(e), Math.abs(t));
			return r.precision == null && !isNaN(a = f0(i, o)) && (r.precision = a), l0(r, o);
		case "":
		case "e":
		case "g":
		case "p":
		case "r":
			r.precision == null && !isNaN(a = p0(i, Math.max(Math.abs(e), Math.abs(t)))) && (r.precision = a - (r.type === "e"));
			break;
		case "f":
		case "%": r.precision == null && !isNaN(a = d0(i)) && (r.precision = a - (r.type === "%") * 2);
	}
	return c0(r);
}
function Xy(e) {
	var t = e.domain;
	return e.ticks = function(e) {
		var n = t();
		return Gg(n[0], n[n.length - 1], e ?? 10);
	}, e.tickFormat = function(e, n) {
		var r = t();
		return Yy(r[0], r[r.length - 1], e ?? 10, n);
	}, e.nice = function(n) {
		n ??= 10;
		var r = t(), i = 0, a = r.length - 1, o = r[i], s = r[a], c, l, u = 10;
		for (s < o && (l = o, o = s, s = l, l = i, i = a, a = l); u-- > 0;) {
			if (l = Kg(o, s, n), l === c) return r[i] = o, r[a] = s, t(r);
			if (l > 0) o = Math.floor(o / l) * l, s = Math.ceil(s / l) * l;
			else if (l < 0) o = Math.ceil(o * l) / l, s = Math.floor(s * l) / l;
			else break;
			c = l;
		}
		return e;
	}, e;
}
function Zy() {
	var e = Jy();
	return e.copy = function() {
		return Ky(e, Zy());
	}, jy.apply(e, arguments), Xy(e);
}
function Qy(e) {
	var t;
	function n(e) {
		return e == null || isNaN(e = +e) ? t : e;
	}
	return n.invert = n, n.domain = n.range = function(t) {
		return arguments.length ? (e = Array.from(t, zy), n) : e.slice();
	}, n.unknown = function(e) {
		return arguments.length ? (t = e, n) : t;
	}, n.copy = function() {
		return Qy(e).unknown(t);
	}, e = arguments.length ? Array.from(e, zy) : [0, 1], Xy(n);
}
function $y(e, t) {
	e = e.slice();
	var n = 0, r = e.length - 1, i = e[n], a = e[r], o;
	return a < i && (o = n, n = r, r = o, o = i, i = a, a = o), e[n] = t.floor(i), e[r] = t.ceil(a), e;
}
function e2(e) {
	return Math.log(e);
}
function t2(e) {
	return Math.exp(e);
}
function n2(e) {
	return -Math.log(-e);
}
function r2(e) {
	return -Math.exp(-e);
}
function i2(e) {
	return isFinite(e) ? +("1e" + e) : e < 0 ? 0 : e;
}
function a2(e) {
	return e === 10 ? i2 : e === Math.E ? Math.exp : (t) => e ** +t;
}
function o2(e) {
	return e === Math.E ? Math.log : e === 10 && Math.log10 || e === 2 && Math.log2 || (e = Math.log(e), (t) => Math.log(t) / e);
}
function s2(e) {
	return (t, n) => -e(-t, n);
}
function c2(e) {
	let t = e(e2, t2), n = t.domain, r = 10, i, a;
	function o() {
		return i = o2(r), a = a2(r), n()[0] < 0 ? (i = s2(i), a = s2(a), e(n2, r2)) : e(e2, t2), t;
	}
	return t.base = function(e) {
		return arguments.length ? (r = +e, o()) : r;
	}, t.domain = function(e) {
		return arguments.length ? (n(e), o()) : n();
	}, t.ticks = (e) => {
		let t = n(), o = t[0], s = t[t.length - 1], c = s < o;
		c && ([o, s] = [s, o]);
		let l = i(o), u = i(s), d, f, p = e == null ? 10 : +e, m = [];
		if (!(r % 1) && u - l < p) {
			if (l = Math.floor(l), u = Math.ceil(u), o > 0) {
				for (; l <= u; ++l) for (d = 1; d < r; ++d) if (f = l < 0 ? d / a(-l) : d * a(l), !(f < o)) {
					if (f > s) break;
					m.push(f);
				}
			} else for (; l <= u; ++l) for (d = r - 1; d >= 1; --d) if (f = l > 0 ? d / a(-l) : d * a(l), !(f < o)) {
				if (f > s) break;
				m.push(f);
			}
			m.length * 2 < p && (m = Gg(o, s, p));
		} else m = Gg(l, u, Math.min(u - l, p)).map(a);
		return c ? m.reverse() : m;
	}, t.tickFormat = (e, n) => {
		if (e ??= 10, n ??= r === 10 ? "s" : ",", typeof n != "function" && (!(r % 1) && (n = X1(n)).precision == null && (n.trim = !0), n = c0(n)), e === 1e400) return n;
		let o = Math.max(1, r * e / t.ticks().length);
		return (e) => {
			let t = e / a(Math.round(i(e)));
			return t * r < r - .5 && (t *= r), t <= o ? n(e) : "";
		};
	}, t.nice = () => n($y(n(), {
		floor: (e) => a(Math.floor(i(e))),
		ceil: (e) => a(Math.ceil(i(e)))
	})), t;
}
function l2() {
	let e = c2(qy()).domain([1, 10]);
	return e.copy = () => Ky(e, l2()).base(e.base()), jy.apply(e, arguments), e;
}
function u2(e) {
	return function(t) {
		return Math.sign(t) * Math.log1p(Math.abs(t / e));
	};
}
function d2(e) {
	return function(t) {
		return Math.sign(t) * Math.expm1(Math.abs(t)) * e;
	};
}
function f2(e) {
	var t = 1, n = e(u2(t), d2(t));
	return n.constant = function(n) {
		return arguments.length ? e(u2(t = +n), d2(t)) : t;
	}, Xy(n);
}
function p2() {
	var e = f2(qy());
	return e.copy = function() {
		return Ky(e, p2()).constant(e.constant());
	}, jy.apply(e, arguments);
}
function m2(e) {
	return function(t) {
		return t < 0 ? -((-t) ** +e) : t ** +e;
	};
}
function h2(e) {
	return e < 0 ? -Math.sqrt(-e) : Math.sqrt(e);
}
function g2(e) {
	return e < 0 ? -e * e : e * e;
}
function _2(e) {
	var t = e(Vy, Vy), n = 1;
	function r() {
		return n === 1 ? e(Vy, Vy) : n === .5 ? e(h2, g2) : e(m2(n), m2(1 / n));
	}
	return t.exponent = function(e) {
		return arguments.length ? (n = +e, r()) : n;
	}, Xy(t);
}
function v2() {
	var e = _2(qy());
	return e.copy = function() {
		return Ky(e, v2()).exponent(e.exponent());
	}, jy.apply(e, arguments), e;
}
function y2() {
	return v2.apply(null, arguments).exponent(.5);
}
function b2(e) {
	return Math.sign(e) * e * e;
}
function x2(e) {
	return Math.sign(e) * Math.sqrt(Math.abs(e));
}
function S2() {
	var e = Jy(), t = [0, 1], n = !1, r;
	function i(t) {
		var i = x2(e(t));
		return isNaN(i) ? r : n ? Math.round(i) : i;
	}
	return i.invert = function(t) {
		return e.invert(b2(t));
	}, i.domain = function(t) {
		return arguments.length ? (e.domain(t), i) : e.domain();
	}, i.range = function(n) {
		return arguments.length ? (e.range((t = Array.from(n, zy)).map(b2)), i) : t.slice();
	}, i.rangeRound = function(e) {
		return i.range(e).round(!0);
	}, i.round = function(e) {
		return arguments.length ? (n = !!e, i) : n;
	}, i.clamp = function(t) {
		return arguments.length ? (e.clamp(t), i) : e.clamp();
	}, i.unknown = function(e) {
		return arguments.length ? (r = e, i) : r;
	}, i.copy = function() {
		return S2(e.domain(), t).round(n).clamp(e.clamp()).unknown(r);
	}, jy.apply(i, arguments), Xy(i);
}
function C2() {
	var e = [], t = [], n = [], r;
	function i() {
		var r = 0, i = Math.max(1, t.length);
		for (n = Array(i - 1); ++r < i;) n[r - 1] = $g(e, r / i);
		return a;
	}
	function a(e) {
		return e == null || isNaN(e = +e) ? r : t[Ng(n, e)];
	}
	return a.invertExtent = function(r) {
		var i = t.indexOf(r);
		return i < 0 ? [NaN, NaN] : [i > 0 ? n[i - 1] : e[0], i < n.length ? n[i] : e[e.length - 1]];
	}, a.domain = function(t) {
		if (!arguments.length) return e.slice();
		e = [];
		for (let n of t) n != null && !isNaN(n = +n) && e.push(n);
		return e.sort(Eg), i();
	}, a.range = function(e) {
		return arguments.length ? (t = Array.from(e), i()) : t.slice();
	}, a.unknown = function(e) {
		return arguments.length ? (r = e, a) : r;
	}, a.quantiles = function() {
		return n.slice();
	}, a.copy = function() {
		return C2().domain(e).range(t).unknown(r);
	}, jy.apply(a, arguments);
}
function w2() {
	var e = 0, t = 1, n = 1, r = [.5], i = [0, 1], a;
	function o(e) {
		return e != null && e <= e ? i[Ng(r, e, 0, n)] : a;
	}
	function s() {
		var i = -1;
		for (r = Array(n); ++i < n;) r[i] = ((i + 1) * t - (i - n) * e) / (n + 1);
		return o;
	}
	return o.domain = function(n) {
		return arguments.length ? ([e, t] = n, e = +e, t = +t, s()) : [e, t];
	}, o.range = function(e) {
		return arguments.length ? (n = (i = Array.from(e)).length - 1, s()) : i.slice();
	}, o.invertExtent = function(a) {
		var o = i.indexOf(a);
		return o < 0 ? [NaN, NaN] : o < 1 ? [e, r[0]] : o >= n ? [r[n - 1], t] : [r[o - 1], r[o]];
	}, o.unknown = function(e) {
		return arguments.length && (a = e), o;
	}, o.thresholds = function() {
		return r.slice();
	}, o.copy = function() {
		return w2().domain([e, t]).range(i).unknown(a);
	}, jy.apply(Xy(o), arguments);
}
function T2() {
	var e = [.5], t = [0, 1], n, r = 1;
	function i(i) {
		return i != null && i <= i ? t[Ng(e, i, 0, r)] : n;
	}
	return i.domain = function(n) {
		return arguments.length ? (e = Array.from(n), r = Math.min(e.length, t.length - 1), i) : e.slice();
	}, i.range = function(n) {
		return arguments.length ? (t = Array.from(n), r = Math.min(e.length, t.length - 1), i) : t.slice();
	}, i.invertExtent = function(n) {
		var r = t.indexOf(n);
		return [e[r - 1], e[r]];
	}, i.unknown = function(e) {
		return arguments.length ? (n = e, i) : n;
	}, i.copy = function() {
		return T2().domain(e).range(t).unknown(n);
	}, jy.apply(i, arguments);
}
function E2(e) {
	return new Date(e);
}
function D2(e) {
	return e instanceof Date ? +e : Math.round(e);
}
function O2(e, t, n, r, i, a, o, s, c, l) {
	var u = Jy(), d = u.invert, f = u.domain, p = l(".%L"), m = l(":%S"), h = l("%I:%M"), g = l("%I %p"), _ = l("%a %d"), v = l("%b %d"), y = l("%B"), b = l("%Y");
	function x(e) {
		return (c(e) < e ? p : s(e) < e ? m : o(e) < e ? h : a(e) < e ? g : r(e) < e ? i(e) < e ? _ : v : n(e) < e ? y : b)(e);
	}
	return u.invert = function(e) {
		return new Date(Math.round(d(e)));
	}, u.domain = function(e) {
		return arguments.length ? f(Array.from(e, D2)) : f().map(E2);
	}, u.ticks = function(t) {
		var n = f();
		return e(n[0], n[n.length - 1], t ?? 10);
	}, u.tickFormat = function(e, t) {
		return t == null ? x : l(t);
	}, u.nice = function(e) {
		var n = f();
		return e && typeof e.range == "function" || (e = t(n[0], n[n.length - 1], e ?? 10)), e ? f($y(n, e)) : u;
	}, u.copy = function() {
		return Ky(u, O2(e, t, n, r, i, a, o, s, c, l));
	}, u;
}
function k2() {
	return jy.apply(O2(nv, rv, Z0, Y0, P0, A0, O0, E0, T0, Ey).domain([new Date(2e3, 0, 1), new Date(2e3, 0, 2)]), arguments);
}
function A2() {
	return jy.apply(O2(ev, tv, Q0, X0, H0, j0, k0, D0, T0, Dy).domain([Date.UTC(2e3, 0, 1), Date.UTC(2e3, 0, 2)]), arguments);
}
function j2() {
	var e = 0, t = 1, n, r, i, a, o = Vy, s = !1, c;
	function l(e) {
		return e == null || isNaN(e = +e) ? c : o(i === 0 ? .5 : (e = (a(e) - n) * i, s ? Math.max(0, Math.min(1, e)) : e));
	}
	l.domain = function(o) {
		return arguments.length ? ([e, t] = o, n = a(e = +e), r = a(t = +t), i = n === r ? 0 : 1 / (r - n), l) : [e, t];
	}, l.clamp = function(e) {
		return arguments.length ? (s = !!e, l) : s;
	}, l.interpolator = function(e) {
		return arguments.length ? (o = e, l) : o;
	};
	function u(e) {
		return function(t) {
			var n, r;
			return arguments.length ? ([n, r] = t, o = e(n, r), l) : [o(0), o(1)];
		};
	}
	return l.range = u(I1), l.rangeRound = u(L1), l.unknown = function(e) {
		return arguments.length ? (c = e, l) : c;
	}, function(o) {
		return a = o, n = o(e), r = o(t), i = n === r ? 0 : 1 / (r - n), l;
	};
}
function M2(e, t) {
	return t.domain(e.domain()).interpolator(e.interpolator()).clamp(e.clamp()).unknown(e.unknown());
}
function N2() {
	var e = Xy(j2()(Vy));
	return e.copy = function() {
		return M2(e, N2());
	}, My.apply(e, arguments);
}
function P2() {
	var e = c2(j2()).domain([1, 10]);
	return e.copy = function() {
		return M2(e, P2()).base(e.base());
	}, My.apply(e, arguments);
}
function F2() {
	var e = f2(j2());
	return e.copy = function() {
		return M2(e, F2()).constant(e.constant());
	}, My.apply(e, arguments);
}
function I2() {
	var e = _2(j2());
	return e.copy = function() {
		return M2(e, I2()).exponent(e.exponent());
	}, My.apply(e, arguments);
}
function L2() {
	return I2.apply(null, arguments).exponent(.5);
}
function R2() {
	var e = [], t = Vy;
	function n(n) {
		if (n != null && !isNaN(n = +n)) return t((Ng(e, n, 1) - 1) / (e.length - 1));
	}
	return n.domain = function(t) {
		if (!arguments.length) return e.slice();
		e = [];
		for (let n of t) n != null && !isNaN(n = +n) && e.push(n);
		return e.sort(Eg), n;
	}, n.interpolator = function(e) {
		return arguments.length ? (t = e, n) : t;
	}, n.range = function() {
		return e.map((n, r) => t(r / (e.length - 1)));
	}, n.quantiles = function(t) {
		return Array.from({ length: t + 1 }, (n, r) => Qg(e, r / t));
	}, n.copy = function() {
		return R2(t).domain(e);
	}, My.apply(n, arguments);
}
function z2() {
	var e = 0, t = .5, n = 1, r = 1, i, a, o, s, c, l = Vy, u, d = !1, f;
	function p(e) {
		return e == null || isNaN(e = +e) ? f : (e = .5 + ((e = +u(e)) - a) * (r * e < r * a ? s : c), l(d ? Math.max(0, Math.min(1, e)) : e));
	}
	p.domain = function(l) {
		return arguments.length ? ([e, t, n] = l, i = u(e = +e), a = u(t = +t), o = u(n = +n), s = i === a ? 0 : .5 / (a - i), c = a === o ? 0 : .5 / (o - a), r = a < i ? -1 : 1, p) : [
			e,
			t,
			n
		];
	}, p.clamp = function(e) {
		return arguments.length ? (d = !!e, p) : d;
	}, p.interpolator = function(e) {
		return arguments.length ? (l = e, p) : l;
	};
	function m(e) {
		return function(t) {
			var n, r, i;
			return arguments.length ? ([n, r, i] = t, l = U1(e, [
				n,
				r,
				i
			]), p) : [
				l(0),
				l(.5),
				l(1)
			];
		};
	}
	return p.range = m(I1), p.rangeRound = m(L1), p.unknown = function(e) {
		return arguments.length ? (f = e, p) : f;
	}, function(l) {
		return u = l, i = l(e), a = l(t), o = l(n), s = i === a ? 0 : .5 / (a - i), c = a === o ? 0 : .5 / (o - a), r = a < i ? -1 : 1, p;
	};
}
function B2() {
	var e = Xy(z2()(Vy));
	return e.copy = function() {
		return M2(e, B2());
	}, My.apply(e, arguments);
}
function V2() {
	var e = c2(z2()).domain([
		.1,
		1,
		10
	]);
	return e.copy = function() {
		return M2(e, V2()).base(e.base());
	}, My.apply(e, arguments);
}
function H2() {
	var e = f2(z2());
	return e.copy = function() {
		return M2(e, H2()).constant(e.constant());
	}, My.apply(e, arguments);
}
function U2() {
	var e = _2(z2());
	return e.copy = function() {
		return M2(e, U2()).exponent(e.exponent());
	}, My.apply(e, arguments);
}
function W2() {
	return U2.apply(null, arguments).exponent(.5);
}
// node_modules/victory-vendor/es/d3-scale.js
var G2 = /* @__PURE__ */ s({
	scaleBand: () => Fy,
	scaleDiverging: () => B2,
	scaleDivergingLog: () => V2,
	scaleDivergingPow: () => U2,
	scaleDivergingSqrt: () => W2,
	scaleDivergingSymlog: () => H2,
	scaleIdentity: () => Qy,
	scaleImplicit: () => Ny,
	scaleLinear: () => Zy,
	scaleLog: () => l2,
	scaleOrdinal: () => Py,
	scalePoint: () => Ly,
	scalePow: () => v2,
	scaleQuantile: () => C2,
	scaleQuantize: () => w2,
	scaleRadial: () => S2,
	scaleSequential: () => N2,
	scaleSequentialLog: () => P2,
	scaleSequentialPow: () => I2,
	scaleSequentialQuantile: () => R2,
	scaleSequentialSqrt: () => L2,
	scaleSequentialSymlog: () => F2,
	scaleSqrt: () => y2,
	scaleSymlog: () => p2,
	scaleThreshold: () => T2,
	scaleTime: () => k2,
	scaleUtc: () => A2,
	tickFormat: () => Yy
});
// node_modules/recharts/es6/state/selectors/combiners/combineConfiguredScale.js
function K2(e) {
	var t = G2;
	if (e in t && typeof t[e] == "function") return t[e]();
	var n = `scale${ke(e)}`;
	if (n in t && typeof t[n] == "function") return t[n]();
}
function q2(e, t, n) {
	if (typeof e == "function") return e.copy().domain(t).range(n);
	if (e != null) {
		var r = K2(e);
		if (r != null) return r.domain(t).range(n), r;
	}
}
function J2(e, t, n, r) {
	if (n != null && r != null) return typeof e.scale == "function" ? q2(e.scale, n, r) : q2(t, n, r);
}
// node_modules/recharts/es6/state/selectors/combiners/combineRealScaleType.js
function Y2(e) {
	return `scale${ke(e)}`;
}
function X2(e) {
	return Y2(e) in G2;
}
var Z2 = (e, t, n) => {
	if (e != null) {
		var r = e.scale, i = e.type;
		if (r === "auto") return i === "category" && n && (n.indexOf("LineChart") >= 0 || n.indexOf("AreaChart") >= 0 || n.indexOf("ComposedChart") >= 0 && !t) ? "point" : i === "category" ? "band" : "linear";
		if (typeof r == "string") return X2(r) ? r : "point";
	}
};
// node_modules/recharts/es6/util/scale/createCategoricalInverse.js
function Q2(e, t) {
	for (var n = 0, r = e.length, i = e[0] < e[e.length - 1]; n < r;) {
		var a = Math.floor((n + r) / 2);
		(i ? e[a] < t : e[a] > t) ? n = a + 1 : r = a;
	}
	return n;
}
function $2(e, t) {
	if (e) {
		var n = t ?? e.domain(), r = (e.bandwidth?.call(e) ?? 0) / 2, i = n.map((t) => (e(t) ?? 0) + r), a = e.range();
		if (!(n.length === 0 || a.length < 2)) return (e) => {
			var t = Q2(i, e);
			if (t <= 0) return n[0];
			if (t >= n.length) return n[n.length - 1];
			var r = i[t - 1] ?? 0, a = i[t] ?? 0;
			return Math.abs(e - r) <= Math.abs(e - a) ? n[t - 1] : n[t];
		};
	}
}
// node_modules/recharts/es6/state/selectors/combiners/combineInverseScaleFunction.js
function e4(e) {
	if (e != null) return "invert" in e && typeof e.invert == "function" ? e.invert.bind(e) : $2(e, void 0);
}
// node_modules/recharts/es6/state/selectors/axisSelectors.js
function t4(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function n4(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? t4(Object(n), !0).forEach(function(t) {
			r4(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : t4(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function r4(e, t, n) {
	return (t = i4(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function i4(e) {
	var t = a4(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function a4(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function o4(e, t) {
	return d4(e) || u4(e, t) || c4(e, t) || s4();
}
function s4() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function c4(e, t) {
	if (e) {
		if (typeof e == "string") return l4(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? l4(e, t) : void 0;
	}
}
function l4(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function u4(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function d4(e) {
	if (Array.isArray(e)) return e;
}
var f4 = [0, "auto"], p4 = {
	allowDataOverflow: !1,
	allowDecimals: !0,
	allowDuplicatedCategory: !0,
	angle: 0,
	dataKey: void 0,
	domain: void 0,
	height: 30,
	hide: !0,
	id: 0,
	includeHidden: !1,
	interval: "preserveEnd",
	minTickGap: 5,
	mirror: !1,
	name: void 0,
	orientation: "bottom",
	padding: {
		left: 0,
		right: 0
	},
	reversed: !1,
	scale: "auto",
	tick: !0,
	tickCount: 5,
	tickFormatter: void 0,
	ticks: void 0,
	type: "category",
	unit: void 0,
	niceTicks: "auto"
}, m4 = (e, t) => e.cartesianAxis.xAxis[t], h4 = (e, t) => m4(e, t) ?? p4, g4 = {
	allowDataOverflow: !1,
	allowDecimals: !0,
	allowDuplicatedCategory: !0,
	angle: 0,
	dataKey: void 0,
	domain: f4,
	hide: !0,
	id: 0,
	includeHidden: !1,
	interval: "preserveEnd",
	minTickGap: 5,
	mirror: !1,
	name: void 0,
	orientation: "left",
	padding: {
		top: 0,
		bottom: 0
	},
	reversed: !1,
	scale: "auto",
	tick: !0,
	tickCount: 5,
	tickFormatter: void 0,
	ticks: void 0,
	type: "number",
	unit: void 0,
	niceTicks: "auto",
	width: 60
}, _4 = (e, t) => e.cartesianAxis.yAxis[t], v4 = (e, t) => _4(e, t) ?? g4, y4 = {
	domain: [0, "auto"],
	includeHidden: !1,
	reversed: !1,
	allowDataOverflow: !1,
	allowDuplicatedCategory: !1,
	dataKey: void 0,
	id: 0,
	name: "",
	range: [64, 64],
	scale: "auto",
	type: "number",
	unit: ""
}, b4 = (e, t) => e.cartesianAxis.zAxis[t] ?? y4, x4 = (e, t, n) => {
	switch (t) {
		case "xAxis": return h4(e, n);
		case "yAxis": return v4(e, n);
		case "zAxis": return b4(e, n);
		case "angleAxis": return xh(e, n);
		case "radiusAxis": return Sh(e, n);
		default: throw Error(`Unexpected axis type: ${t}`);
	}
}, S4 = (e, t, n) => {
	switch (t) {
		case "xAxis": return h4(e, n);
		case "yAxis": return v4(e, n);
		default: throw Error(`Unexpected axis type: ${t}`);
	}
}, C4 = (e, t, n) => {
	switch (t) {
		case "xAxis": return h4(e, n);
		case "yAxis": return v4(e, n);
		case "angleAxis": return xh(e, n);
		case "radiusAxis": return Sh(e, n);
		default: throw Error(`Unexpected axis type: ${t}`);
	}
}, w4 = (e) => e.graphicalItems.cartesianItems.some((e) => e.type === "bar") || e.graphicalItems.polarItems.some((e) => e.type === "radialBar");
function T4(e, t) {
	return (n) => {
		switch (e) {
			case "xAxis": return "xAxisId" in n && n.xAxisId === t;
			case "yAxis": return "yAxisId" in n && n.yAxisId === t;
			case "zAxis": return "zAxisId" in n && n.zAxisId === t;
			case "angleAxis": return "angleAxisId" in n && n.angleAxisId === t;
			case "radiusAxis": return "radiusAxisId" in n && n.radiusAxisId === t;
			default: return !1;
		}
	};
}
var E4 = (e) => e.graphicalItems.cartesianItems, D4 = H([Ah, jh], T4), O4 = (e, t, n) => e.filter(n).filter((e) => t?.includeHidden === !0 || !e.hide), k4 = H([
	E4,
	x4,
	D4
], O4, { memoizeOptions: { resultEqualityCheck: Lh } }), A4 = H([k4], (e) => e.filter(Fh)), j4 = (e) => e.filter((e) => !("stackId" in e) || e.stackId === void 0), M4 = H([k4], j4), N4 = (e) => e.map((e) => e.data).filter(Boolean).flat(1), P4 = H([k4], (e) => e.some((e) => !e.data)), F4 = H([k4], N4, { memoizeOptions: { resultEqualityCheck: Lh } }), I4 = (e, t) => {
	var n = t.chartData, r = n === void 0 ? [] : n, i = t.dataStartIndex, a = t.dataEndIndex;
	return e.length > 0 ? e : r.slice(i, a + 1);
}, L4 = H([F4, xm], I4), R4 = (e, t, n, r, i) => {
	if (rg(r, i) && n.some((e) => e.dataKey != null)) {
		var a = new Set(n.map((e) => e.dataKey ?? t?.dataKey));
		return Array.from(a).flatMap((t) => e.map((e) => ({ value: rl(e, t) })));
	}
	return t?.dataKey == null ? n.length > 0 ? n.map((e) => e.dataKey).flatMap((t) => e.map((e) => ({ value: rl(e, t) }))) : e.map((e) => ({ value: e })) : e.map((e) => ({ value: rl(e, t.dataKey) }));
}, z4 = (e, t, n, r, i, a, o, s) => {
	var c = r.chartData, l = c === void 0 ? [] : c, u = r.dataStartIndex, d = r.dataEndIndex, f = R4(e, t, n, o, s);
	return i && t?.dataKey != null && a.length > 0 ? [...l.slice(u, d + 1).map((e) => ({ value: rl(e, t.dataKey) })).filter((e) => e.value != null), ...f] : f;
}, B4 = H([
	L4,
	x4,
	k4,
	xm,
	P4,
	F4,
	J,
	Ah
], z4);
function V4(e) {
	if (xe(e) || e instanceof Date) {
		var t = Number(e);
		if (K(t)) return t;
	}
}
function H4(e) {
	if (Array.isArray(e)) {
		var t = [V4(e[0]), V4(e[1])];
		return Am(t) ? t : void 0;
	}
	var n = V4(e);
	if (n != null) return [n, n];
}
function U4(e) {
	return e.map(V4).filter(Ae);
}
function W4(e, t) {
	var n = V4(e), r = V4(t);
	return n == null && r == null ? 0 : n == null ? -1 : r == null ? 1 : n - r;
}
var G4 = H([B4], (e) => e?.map((e) => e.value).sort(W4));
function K4(e, t) {
	switch (e) {
		case "xAxis": return t.direction === "x";
		case "yAxis": return t.direction === "y";
		default: return !1;
	}
}
function q4(e, t, n) {
	if (!n || !n.length) return [];
	var r = V4(t);
	if (r == null && Array.isArray(t)) {
		var i = U4(t);
		i.length > 0 && (r = Math.max(...i));
	}
	return r == null ? [] : U4(n.flatMap((t) => {
		var n = rl(e, t.dataKey), i, a;
		if (Array.isArray(n)) {
			var o = o4(n, 2);
			i = o[0], a = o[1];
		} else i = a = n;
		var s = V4(i), c = V4(a);
		if (s != null && c != null) return [r - s, r + c];
	}));
}
var J4 = (e) => C4(e, zh(e), cg(e)), Y4 = H([J4], (e) => e?.dataKey), X4 = H([
	A4,
	xm,
	J4
], Nh), Z4 = (e, t, n, r) => {
	var i = t.reduce((e, t) => {
		if (t.stackId == null) return e;
		var n = e[t.stackId];
		return n ??= [], n.push(t), e[t.stackId] = n, e;
	}, {});
	return Object.fromEntries(Object.entries(i).map((t) => {
		var i = o4(t, 2), a = i[0], o = i[1], s = r ? [...o].reverse() : o;
		return [a, {
			stackedData: ll(e, s.map(Mh), n),
			graphicalItems: s
		}];
	}));
}, Q4 = H([
	X4,
	A4,
	rh,
	ih
], Z4), $4 = (e) => e.errorBars;
function e3(e, t, n, r, i) {
	var a = n.chartData, o = n.dataStartIndex, s = n.dataEndIndex, c = o4(e ?? [1e400, -1e400], 2), l = c[0], u = c[1];
	return Object.values(t ?? {}).forEach((e) => {
		var t = e.stackedData;
		e.graphicalItems.forEach((e, n) => {
			var c, d = r[e.id]?.filter((e) => K4(i, e));
			d != null && d.length && ((c = e.data) != null && c.length ? e.data : a?.slice(o, s + 1))?.forEach((e, r) => {
				q4(e, t[n]?.[r + o]?.[1], d).forEach((e) => {
					l = Math.min(l, e), u = Math.max(u, e);
				});
			});
		});
	}), K(l) && K(u) ? [l, u] : void 0;
}
var t3 = (e, t, n, r, i) => {
	if (r == null && n !== "zAxis") {
		var a = o4(Fm(t), 2);
		return e3(ml(e, a[0], a[1]), e, t, i, n);
	}
}, n3 = H([x4], (e) => e.allowDataOverflow), r3 = (e) => {
	if (e == null || !("domain" in e)) return f4;
	if (e.domain != null) return e.domain;
	if ("ticks" in e && e.ticks != null) {
		if (e.type === "number") {
			var t = U4(e.ticks);
			return [Math.min(...t), Math.max(...t)];
		}
		if (e.type === "category") return e.ticks.map(String);
	}
	return e?.domain ?? f4;
}, i3 = H([x4], r3), a3 = H([i3, n3], Mm), o3 = H([
	Q4,
	ym,
	Ah,
	a3,
	$4
], t3, { memoizeOptions: { resultEqualityCheck: Ih } }), s3 = (e, t, n) => e.flatMap((e) => t[e.id]).filter(Boolean).filter((e) => K4(n, e)), c3 = function() {
	var e = [...arguments].filter(Boolean);
	if (e.length !== 0) {
		var t = e.flat();
		return [Math.min(...t), Math.max(...t)];
	}
}, l3 = (e, t, n, r, i, a, o) => {
	var s, c;
	if (n.length > 0 && n.forEach((e) => {
		var n = e.data ?? a ?? [], l = ig(e.dataKey, t.dataKey, o, i), u = r[e.id]?.filter((e) => K4(i, e));
		n.forEach((e) => {
			var t = rl(e, l), n = q4(e, t, u);
			if (n.length >= 2) {
				var r = Math.min(...n), i = Math.max(...n);
				(s == null || r < s) && (s = r), (c == null || i > c) && (c = i);
			}
			var a = H4(t);
			a != null && (s = s == null ? a[0] : Math.min(s, a[0]), c = c == null ? a[1] : Math.max(c, a[1]));
		});
	}), t?.dataKey != null && n.length === 0 && e.forEach((e) => {
		var n = H4(rl(e, t.dataKey));
		n != null && (s = s == null ? n[0] : Math.min(s, n[0]), c = c == null ? n[1] : Math.max(c, n[1]));
	}), K(s) && K(c)) return [s, c];
}, u3 = H([
	L4,
	x4,
	M4,
	$4,
	Ah,
	Sm,
	J
], l3, { memoizeOptions: { resultEqualityCheck: Ih } });
function d3(e) {
	var t = e.value;
	if (xe(t) || t instanceof Date) return t;
}
var f3 = (e, t, n) => {
	var r = e.map(d3).filter((e) => e != null);
	return n && (t.dataKey == null || t.allowDuplicatedCategory && Te(r)) ? vm(0, e.length) : t.allowDuplicatedCategory ? r : Array.from(new Set(r));
}, p3 = (e) => e.referenceElements.dots, m3 = (e, t, n) => e.filter((e) => e.ifOverflow === "extendDomain").filter((e) => t === "xAxis" ? e.xAxisId === n : e.yAxisId === n), h3 = H([
	p3,
	Ah,
	jh
], m3), g3 = (e) => e.referenceElements.areas, _3 = H([
	g3,
	Ah,
	jh
], m3), v3 = (e) => e.referenceElements.lines, y3 = H([
	v3,
	Ah,
	jh
], m3), b3 = (e, t) => {
	if (e != null) {
		var n = U4(e.map((e) => t === "xAxis" ? e.x : e.y));
		if (n.length !== 0) return [Math.min(...n), Math.max(...n)];
	}
}, x3 = H(h3, Ah, b3), S3 = (e, t) => {
	if (e != null) {
		var n = U4(e.flatMap((e) => [t === "xAxis" ? e.x1 : e.y1, t === "xAxis" ? e.x2 : e.y2]));
		if (n.length !== 0) return [Math.min(...n), Math.max(...n)];
	}
}, C3 = H([_3, Ah], S3);
function w3(e) {
	if (e.x != null) return U4([e.x]);
	var t = e.segment?.map((e) => e.x);
	return t == null || t.length === 0 ? [] : U4(t);
}
function T3(e) {
	if (e.y != null) return U4([e.y]);
	var t = e.segment?.map((e) => e.y);
	return t == null || t.length === 0 ? [] : U4(t);
}
var E3 = (e, t) => {
	if (e != null) {
		var n = e.flatMap((e) => t === "xAxis" ? w3(e) : T3(e));
		if (n.length !== 0) return [Math.min(...n), Math.max(...n)];
	}
}, D3 = H(x3, H([y3, Ah], E3), C3, (e, t, n) => c3(e, n, t)), O3 = (e, t, n, r, i, a, o, s, c) => {
	if (n != null) return n;
	var l = o === "vertical" && s === "xAxis" || o === "horizontal" && s === "yAxis" || o === "radial" && s === "angleAxis" || o === "centric" && s === "radiusAxis" ? c3(r, a, i) : c3(a, i), u = Nm(t, l, e.allowDataOverflow);
	return u == null && e.allowDataOverflow && l == null && c != null ? c : u;
}, k3 = H([
	x4,
	i3,
	a3,
	o3,
	u3,
	D3,
	J,
	Ah,
	H([x4], (e) => {
		if (e != null && e.type === "number" && "ticks" in e && e.ticks != null) {
			var t = U4(e.ticks);
			if (t.length !== 0) return [Math.min(...t), Math.max(...t)];
		}
	}, { memoizeOptions: { resultEqualityCheck: Ih } })
], O3, { memoizeOptions: { resultEqualityCheck: Ih } }), A3 = [0, 1], j3 = (e, t, n, r, i, a, o) => {
	if (e != null && n != null && n.length !== 0 || o !== void 0) {
		var s = e.dataKey, c = e.type, l = al(t, a);
		return l && s == null ? vm(0, n?.length ?? 0) : c === "category" ? f3(r, e, l) : i === "expand" && !l ? A3 : o;
	}
}, M3 = H([
	x4,
	J,
	L4,
	B4,
	H([
		rh,
		E4,
		D4
	], (e, t, n) => t.some((e) => n(e) && Fh(e)) ? e : "none"),
	Ah,
	k3
], j3), N3 = H([
	x4,
	w4,
	ah
], Z2), P3 = (e, t, n) => {
	var r = t.niceTicks;
	if (r !== "none") {
		var i = r3(t), a = Array.isArray(i) && (i[0] === "auto" || i[1] === "auto");
		if ((r === "snap125" || r === "adaptive") && t != null && t.tickCount && Am(e)) {
			if (a) return eh(e, t.tickCount, t.allowDecimals, r);
			if (t.type === "number") return th(e, t.tickCount, t.allowDecimals, r);
		}
		if (r === "auto" && n === "linear" && t != null && t.tickCount) {
			if (a && Am(e)) return eh(e, t.tickCount, t.allowDecimals, "adaptive");
			if (t.type === "number" && Am(e)) return th(e, t.tickCount, t.allowDecimals, "adaptive");
		}
	}
}, F3 = H([
	M3,
	C4,
	N3
], P3), I3 = (e, t, n, r) => {
	if (r !== "angleAxis" && e?.type === "number" && Am(t) && Array.isArray(n) && n.length > 0) {
		var i = t[0], a = n[0] ?? 0, o = t[1], s = n[n.length - 1] ?? 0;
		return [Math.min(i, a), Math.max(o, s)];
	}
	return t;
}, L3 = H([
	x4,
	M3,
	F3,
	Ah
], I3), R3 = H(H(B4, x4, (e, t) => {
	if (t && t.type === "number") {
		var n = 1e400, r = Array.from(U4(e.map((e) => e.value))).sort((e, t) => e - t), i = r[0], a = r[r.length - 1];
		if (i == null || a == null) return 1e400;
		var o = a - i;
		if (o === 0) return 1e400;
		for (var s = 0; s < r.length - 1; s++) {
			var c = r[s], l = r[s + 1];
			if (c != null && l != null) {
				var u = l - c;
				n = Math.min(n, u);
			}
		}
		return n / o;
	}
}), J, nh, q, (e, t, n, r, i) => i, (e, t, n, r, i) => {
	if (!K(e)) return 0;
	var a = t === "vertical" ? r.height : r.width;
	if (i === "gap") return e * a / 2;
	if (i === "no-gap") {
		var o = we(n, e * a), s = e * a / 2;
		return s - o - (s - o) / a * o;
	}
	return 0;
}), z3 = (e, t, n) => {
	var r = h4(e, t);
	return r == null || typeof r.padding != "string" ? 0 : R3(e, "xAxis", t, n, r.padding);
}, B3 = (e, t, n) => {
	var r = v4(e, t);
	return r == null || typeof r.padding != "string" ? 0 : R3(e, "yAxis", t, n, r.padding);
}, V3 = H(h4, z3, (e, t) => {
	if (e == null) return {
		left: 0,
		right: 0
	};
	var n = e.padding;
	return typeof n == "string" ? {
		left: t,
		right: t
	} : {
		left: (n.left ?? 0) + t,
		right: (n.right ?? 0) + t
	};
}), H3 = H(v4, B3, (e, t) => {
	if (e == null) return {
		top: 0,
		bottom: 0
	};
	var n = e.padding;
	return typeof n == "string" ? {
		top: t,
		bottom: t
	} : {
		top: (n.top ?? 0) + t,
		bottom: (n.bottom ?? 0) + t
	};
}), U3 = H([
	q,
	V3,
	Ul,
	Hl,
	(e, t, n) => n
], (e, t, n, r, i) => {
	var a = r.padding;
	return i ? [a.left, n.width - a.right] : [e.left + t.left, e.left + e.width - t.right];
}), W3 = H([
	q,
	J,
	H3,
	Ul,
	Hl,
	(e, t, n) => n
], (e, t, n, r, i, a) => {
	var o = i.padding;
	return a ? [r.height - o.bottom, o.top] : t === "horizontal" ? [e.top + e.height - n.bottom, e.top + n.top] : [e.top + n.top, e.top + e.height - n.bottom];
}), G3 = (e, t, n, r) => {
	switch (t) {
		case "xAxis": return U3(e, n, r);
		case "yAxis": return W3(e, n, r);
		case "zAxis": return b4(e, n)?.range;
		case "angleAxis": return Dh(e);
		case "radiusAxis": return Oh(e, n);
		default: return;
	}
}, K3 = H([x4, G3], fh), q3 = H([N3, L3], Tg), J3 = (e, t) => t === "xAxis" ? e.zoom.x : t === "yAxis" ? e.zoom.y : gg, Y3 = H([
	x4,
	N3,
	q3,
	H([
		K3,
		J3,
		(e, t, n, r) => r
	], (e, t, n) => e == null || n || xg(t) ? e : wg(e, t))
], J2), X3 = (e, t, n, r) => {
	if (n != null && n.dataKey != null) {
		var i = n.type, a = n.scale;
		if (al(e, r) && (i === "number" || a !== "auto")) return t.map((e) => e.value);
	}
}, Z3 = H([
	J,
	B4,
	C4,
	Ah
], X3), Q3 = H([Y3], lg);
H([Y3], e4), H([Y3, G4], $2), H([
	k4,
	$4,
	Ah
], s3);
function $3(e, t) {
	return e.id < t.id ? -1 : +(e.id > t.id);
}
var e6 = (e, t) => t, t6 = (e, t, n) => n, n6 = H(Tl, e6, t6, (e, t, n) => e.filter((e) => e.orientation === t).filter((e) => e.mirror === n).sort($3)), r6 = H(El, e6, t6, (e, t, n) => e.filter((e) => e.orientation === t).filter((e) => e.mirror === n).sort($3)), i6 = (e, t) => {
	var n = typeof t.height == "number" ? t.height : 30;
	return {
		width: e.width,
		height: n
	};
}, a6 = (e, t) => ({
	width: typeof t.width == "number" ? t.width : 60,
	height: e.height
}), o6 = H(q, h4, i6), s6 = (e, t, n) => {
	switch (t) {
		case "top": return e.top;
		case "bottom": return n - e.bottom;
		default: return 0;
	}
}, c6 = (e, t, n) => {
	switch (t) {
		case "left": return e.left;
		case "right": return n - e.right;
		default: return 0;
	}
}, l6 = H(Cl, q, n6, e6, t6, (e, t, n, r, i) => {
	var a = {}, o;
	return n.forEach((n) => {
		var s = i6(t, n);
		o ??= s6(t, r, e);
		var c = r === "top" && !i || r === "bottom" && i;
		a[n.id] = o - Number(c) * s.height, o += (c ? -1 : 1) * s.height;
	}), a;
}), u6 = H(Sl, q, r6, e6, t6, (e, t, n, r, i) => {
	var a = {}, o;
	return n.forEach((n) => {
		var s = a6(t, n);
		o ??= c6(t, r, e);
		var c = r === "left" && !i || r === "right" && i;
		a[n.id] = o - Number(c) * s.width, o += (c ? -1 : 1) * s.width;
	}), a;
}), d6 = H([
	q,
	h4,
	(e, t) => {
		var n = h4(e, t);
		if (n != null) return l6(e, n.orientation, n.mirror);
	},
	(e, t) => t
], (e, t, n, r) => {
	if (t != null) {
		var i = n?.[r];
		return i == null ? {
			x: e.left,
			y: 0
		} : {
			x: e.left,
			y: i
		};
	}
}), f6 = H([
	q,
	v4,
	(e, t) => {
		var n = v4(e, t);
		if (n != null) return u6(e, n.orientation, n.mirror);
	},
	(e, t) => t
], (e, t, n, r) => {
	if (t != null) {
		var i = n?.[r];
		return i == null ? {
			x: 0,
			y: e.top
		} : {
			x: i,
			y: e.top
		};
	}
}), p6 = H(q, v4, (e, t) => ({
	width: typeof t.width == "number" ? t.width : 60,
	height: e.height
})), m6 = (e, t, n, r) => {
	if (n != null) {
		var i = n.allowDuplicatedCategory, a = n.type, o = n.dataKey, s = al(e, r), c = t.map((e) => e.value), l = c.filter((e) => e != null);
		if (o && s && a === "category" && i && Te(l)) return c;
	}
}, h6 = H([
	J,
	B4,
	x4,
	Ah
], m6), g6 = H([
	J,
	S4,
	N3,
	Q3,
	h6,
	Z3,
	G3,
	F3,
	Ah
], (e, t, n, r, i, a, o, s, c) => {
	if (t != null) {
		var l = al(e, c);
		return {
			angle: t.angle,
			interval: t.interval,
			minTickGap: t.minTickGap,
			orientation: t.orientation,
			tick: t.tick,
			tickCount: t.tickCount,
			tickFormatter: t.tickFormatter,
			ticks: t.ticks,
			type: t.type,
			unit: t.unit,
			axisType: c,
			categoricalDomain: a,
			duplicateDomain: i,
			isCategorical: l,
			niceTicks: s,
			range: o,
			realScaleType: n,
			scale: r
		};
	}
}), _6 = H([
	H([
		J,
		C4,
		N3,
		Q3,
		F3,
		G3,
		h6,
		Z3,
		Ah
	], (e, t, n, r, i, a, o, s, c) => {
		if (t != null && r != null) {
			var l = al(e, c), u = t.type, d = t.ticks, f = t.tickCount, p = n === "scaleBand" && typeof r.bandwidth == "function" ? r.bandwidth() / 2 : 2, m = u === "category" && r.bandwidth ? r.bandwidth() / p : 0;
			c === "angleAxis" && a != null && a.length >= 2 && (m = a[0] > a[1] ? 2 * m : 0);
			var h = d || i;
			return h ? h.map((e, t) => {
				var n = o ? o.indexOf(e) : e, i = r.map(n);
				return K(i) ? {
					index: t,
					coordinate: i + m,
					value: e,
					offset: m
				} : null;
			}).filter(Ae) : l && s ? s.map((e, t) => {
				var n = r.map(e);
				return K(n) ? {
					coordinate: n + m,
					value: e,
					index: t,
					offset: m
				} : null;
			}).filter(Ae) : r.ticks ? r.ticks(f).map((e, t) => {
				var n = r.map(e);
				return K(n) ? {
					coordinate: n + m,
					value: e,
					index: t,
					offset: m
				} : null;
			}).filter(Ae) : r.domain().map((e, t) => {
				var n = r.map(e);
				return K(n) ? {
					coordinate: n + m,
					value: o ? o[e] : e,
					index: t,
					offset: m
				} : null;
			}).filter(Ae);
		}
	}),
	G3,
	J3
], (e, t, n) => {
	if (e == null || t == null || xg(n)) return e;
	var r = Math.min(t[0], t[1]) - .5, i = Math.max(t[0], t[1]) + .5;
	return e.filter((e) => e.coordinate >= r && e.coordinate <= i);
}), v6 = H([
	J,
	C4,
	Q3,
	G3,
	h6,
	Z3,
	Ah
], (e, t, n, r, i, a, o) => {
	if (t != null && n != null && r != null && r[0] !== r[1]) {
		var s = al(e, o), c = t.tickCount, l = 0;
		return l = o === "angleAxis" && r?.length >= 2 ? ve(r[0] - r[1]) * 2 * l : l, s && a ? a.map((e, t) => {
			var r = n.map(e);
			return K(r) ? {
				coordinate: r + l,
				value: e,
				index: t,
				offset: l
			} : null;
		}).filter(Ae) : n.ticks ? n.ticks(c).map((e, t) => {
			var r = n.map(e);
			return K(r) ? {
				coordinate: r + l,
				value: e,
				index: t,
				offset: l
			} : null;
		}).filter(Ae) : n.domain().map((e, t) => {
			var r = n.map(e);
			return K(r) ? {
				coordinate: r + l,
				value: i ? i[e] : e,
				index: t,
				offset: l
			} : null;
		}).filter(Ae);
	}
}), y6 = H(x4, Q3, (e, t) => {
	if (e != null && t != null) return n4(n4({}, e), {}, { scale: t });
});
H((e, t, n) => b4(e, n), H([H([
	x4,
	N3,
	M3,
	K3
], J2)], lg), (e, t) => {
	if (e != null && t != null) return n4(n4({}, e), {}, { scale: t });
});
var b6 = H([
	J,
	Tl,
	El
], (e, t, n) => {
	switch (e) {
		case "horizontal": return t.some((e) => e.reversed) ? "right-to-left" : "left-to-right";
		case "vertical": return n.some((e) => e.reversed) ? "bottom-to-top" : "top-to-bottom";
		case "centric":
		case "radial": return "left-to-right";
		default: return;
	}
});
H([(e, t, n) => e.renderedTicks[t]?.[n]], (e) => {
	if (e && e.length !== 0) return (t) => {
		var n = 1e400, r = e[0];
		for (var i of e) {
			var a = Math.abs(i.coordinate - t);
			a < n && (n = a, r = i);
		}
		return r?.value;
	};
});
// node_modules/recharts/es6/state/selectors/selectTooltipEventType.js
var x6 = (e) => e.options.defaultTooltipEventType, S6 = (e) => e.options.validateTooltipEventTypes;
function C6(e, t, n) {
	if (e == null) return t;
	var r = e ? "axis" : "item";
	return n == null ? t : n.includes(r) ? r : t;
}
function w6(e, t) {
	return C6(t, x6(e), S6(e));
}
function T6(e) {
	return B((t) => w6(t, e));
}
// node_modules/recharts/es6/state/selectors/combiners/combineActiveLabel.js
var E6 = (e, t) => {
	var n, r = Number(t);
	if (!(ye(r) || t == null)) return r >= 0 ? e == null || (n = e[r]) == null ? void 0 : n.value : void 0;
}, D6 = (e) => e.tooltip.settings, O6 = {
	active: !1,
	index: null,
	dataKey: void 0,
	graphicalItemId: void 0,
	coordinate: void 0
}, k6 = Ks({
	name: "tooltip",
	initialState: {
		itemInteraction: {
			click: O6,
			hover: O6
		},
		axisInteraction: {
			click: O6,
			hover: O6
		},
		keyboardInteraction: O6,
		syncInteraction: {
			active: !1,
			index: null,
			dataKey: void 0,
			label: void 0,
			coordinate: void 0,
			sourceViewBox: void 0,
			graphicalItemId: void 0
		},
		tooltipItemPayloads: [],
		settings: {
			shared: void 0,
			trigger: "hover",
			axisId: 0,
			active: !1,
			defaultIndex: void 0
		}
	},
	reducers: {
		addTooltipEntrySettings: {
			reducer(e, t) {
				e.tooltipItemPayloads.push(G(t.payload));
			},
			prepare: js()
		},
		replaceTooltipEntrySettings: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next, a = _s(e).tooltipItemPayloads.indexOf(G(r));
				a > -1 && (e.tooltipItemPayloads[a] = G(i));
			},
			prepare: js()
		},
		removeTooltipEntrySettings: {
			reducer(e, t) {
				var n = _s(e).tooltipItemPayloads.indexOf(G(t.payload));
				n > -1 && e.tooltipItemPayloads.splice(n, 1);
			},
			prepare: js()
		},
		setTooltipSettingsState(e, t) {
			e.settings = t.payload;
		},
		setActiveMouseOverItemIndex(e, t) {
			e.syncInteraction.active = !1, e.syncInteraction.sourceViewBox = void 0, e.keyboardInteraction.active = !1, e.itemInteraction.hover.active = !0, e.itemInteraction.hover.index = t.payload.activeIndex, e.itemInteraction.hover.dataKey = t.payload.activeDataKey, e.itemInteraction.hover.graphicalItemId = t.payload.activeGraphicalItemId, e.itemInteraction.hover.coordinate = t.payload.activeCoordinate;
		},
		mouseLeaveChart(e) {
			e.itemInteraction.hover.active = !1, e.axisInteraction.hover.active = !1;
		},
		mouseLeaveItem(e) {
			e.itemInteraction.hover.active = !1;
		},
		setActiveClickItemIndex(e, t) {
			e.syncInteraction.active = !1, e.syncInteraction.sourceViewBox = void 0, e.itemInteraction.click.active = !0, e.keyboardInteraction.active = !1, e.itemInteraction.click.index = t.payload.activeIndex, e.itemInteraction.click.dataKey = t.payload.activeDataKey, e.itemInteraction.click.graphicalItemId = t.payload.activeGraphicalItemId, e.itemInteraction.click.coordinate = t.payload.activeCoordinate;
		},
		setMouseOverAxisIndex(e, t) {
			e.syncInteraction.active = !1, e.syncInteraction.sourceViewBox = void 0, e.axisInteraction.hover.active = !0, e.keyboardInteraction.active = !1, e.axisInteraction.hover.index = t.payload.activeIndex, e.axisInteraction.hover.dataKey = t.payload.activeDataKey, e.axisInteraction.hover.coordinate = t.payload.activeCoordinate;
		},
		setMouseClickAxisIndex(e, t) {
			e.syncInteraction.active = !1, e.syncInteraction.sourceViewBox = void 0, e.keyboardInteraction.active = !1, e.axisInteraction.click.active = !0, e.axisInteraction.click.index = t.payload.activeIndex, e.axisInteraction.click.dataKey = t.payload.activeDataKey, e.axisInteraction.click.coordinate = t.payload.activeCoordinate;
		},
		setSyncInteraction(e, t) {
			e.syncInteraction = t.payload;
		},
		setKeyboardInteraction(e, t) {
			e.keyboardInteraction.active = t.payload.active, e.keyboardInteraction.index = t.payload.activeIndex, e.keyboardInteraction.coordinate = t.payload.activeCoordinate;
		}
	}
}), A6 = k6.actions, j6 = A6.addTooltipEntrySettings, M6 = A6.replaceTooltipEntrySettings, N6 = A6.removeTooltipEntrySettings, P6 = A6.setTooltipSettingsState, F6 = A6.setActiveMouseOverItemIndex;
A6.mouseLeaveItem;
var I6 = A6.mouseLeaveChart;
A6.setActiveClickItemIndex;
var L6 = A6.setMouseOverAxisIndex, R6 = A6.setMouseClickAxisIndex, z6 = A6.setSyncInteraction, B6 = A6.setKeyboardInteraction, V6 = k6.reducer;
// node_modules/recharts/es6/state/selectors/combiners/combineTooltipInteractionState.js
function H6(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function U6(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? H6(Object(n), !0).forEach(function(t) {
			W6(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : H6(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function W6(e, t, n) {
	return (t = G6(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function G6(e) {
	var t = K6(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function K6(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function q6(e, t, n) {
	return t === "axis" ? n === "click" ? e.axisInteraction.click : e.axisInteraction.hover : n === "click" ? e.itemInteraction.click : e.itemInteraction.hover;
}
function J6(e) {
	return e.index != null;
}
var Y6 = (e, t, n, r) => {
	if (t == null) return O6;
	var i = q6(e, t, n);
	if (i == null) return O6;
	if (i.active) return i;
	if (e.keyboardInteraction.active) return e.keyboardInteraction;
	if (e.syncInteraction.active && e.syncInteraction.index != null) return e.syncInteraction;
	var a = e.settings.active === !0;
	if (J6(i)) {
		if (a) return U6(U6({}, i), {}, { active: !0 });
	} else if (r != null) return {
		active: !0,
		coordinate: void 0,
		dataKey: void 0,
		index: r,
		graphicalItemId: void 0
	};
	return U6(U6({}, O6), {}, { coordinate: i.coordinate });
};
// node_modules/recharts/es6/state/selectors/combiners/combineActiveTooltipIndex.js
function X6(e) {
	if (typeof e == "number") return Number.isFinite(e) ? e : void 0;
	if (e instanceof Date) {
		var t = e.valueOf();
		return Number.isFinite(t) ? t : void 0;
	}
	var n = Number(e);
	return Number.isFinite(n) ? n : void 0;
}
function Z6(e, t) {
	var n = X6(e), r = t[0], i = t[1];
	return n !== void 0 && n >= Math.min(r, i) && n <= Math.max(r, i);
}
function Q6(e, t, n) {
	if (n == null || t == null) return !0;
	var r = rl(e, t);
	return r == null || !Am(n) || Z6(r, n);
}
var $6 = (e, t, n, r) => {
	var i = e?.index;
	if (i == null) return null;
	var a = Number(i);
	if (!K(a)) return i;
	var o = 0, s = 1e400;
	t.length > 0 && (s = t.length - 1);
	var c = Math.max(o, Math.min(a, s)), l = t[c];
	return l == null || Q6(l, n, r) ? String(c) : null;
};
// node_modules/recharts/es6/state/selectors/combiners/combineCoordinateForDefaultIndex.js
function eb(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function tb(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? eb(Object(n), !0).forEach(function(t) {
			nb(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : eb(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function nb(e, t, n) {
	return (t = rb(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function rb(e) {
	var t = ib(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function ib(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var ab = (e, t, n, r, i, a, o, s) => {
	if (a != null) {
		var c = o[0]?.getPosition(a);
		if (c != null) return c;
		var l = i?.[Number(a)];
		if (l) switch (n) {
			case "horizontal": return {
				x: l.coordinate,
				y: (r.top + t) / 2
			};
			case "radial":
				if (s) {
					var u = s.cx, d = s.cy, f = s.innerRadius, p = s.outerRadius, m = s.startAngle, h = s.endAngle, g = l.coordinate, _ = (m + h) / 2;
					return tb(tb({}, Gp(u, d, p, _)), {}, {
						cx: u,
						cy: d,
						radius: g,
						angle: _,
						startAngle: m,
						endAngle: h,
						innerRadius: f,
						outerRadius: p,
						clockWise: !1
					});
				}
				return {
					x: (r.left + e) / 2,
					y: l.coordinate
				};
			case "centric":
				if (s == null) return;
				var v = s.cx, y = s.cy, b = s.outerRadius, x = l.coordinate;
				return tb(tb(tb({}, s), Gp(v, y, b, x)), {}, {
					angle: x,
					radius: b
				});
			default: return {
				x: (r.left + e) / 2,
				y: l.coordinate
			};
		}
	}
}, ob = (e) => !xg(e.zoom.x) || !xg(e.zoom.y), sb = (e, t, n, r) => {
	if (t === "axis") return e.tooltipItemPayloads;
	if (e.tooltipItemPayloads.length === 0) return [];
	var i = n === "hover" ? e.itemInteraction.hover.graphicalItemId : e.itemInteraction.click.graphicalItemId;
	if (e.syncInteraction.active && i == null) return e.tooltipItemPayloads;
	if (i == null && (r != null || e.keyboardInteraction.active)) {
		var a = e.tooltipItemPayloads[0];
		return a == null ? [] : [a];
	}
	return e.tooltipItemPayloads.filter((e) => e.settings?.graphicalItemId === i);
}, cb = (e) => e.options.tooltipPayloadSearcher, lb = (e) => e.tooltip;
// node_modules/recharts/es6/state/selectors/combiners/combineTooltipPayload.js
function ub(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function db(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? ub(Object(n), !0).forEach(function(t) {
			fb(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : ub(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function fb(e, t, n) {
	return (t = pb(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function pb(e) {
	var t = mb(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function mb(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function hb(e, t) {
	return bb(e) || yb(e, t) || _b(e, t) || gb();
}
function gb() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _b(e, t) {
	if (e) {
		if (typeof e == "string") return vb(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? vb(e, t) : void 0;
	}
}
function vb(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function yb(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function bb(e) {
	if (Array.isArray(e)) return e;
}
function xb(e) {
	if (typeof e == "string" || typeof e == "number") return e;
}
function Sb(e) {
	if (typeof e == "string" || typeof e == "number" || typeof e == "boolean") return e;
}
function Cb(e) {
	if (typeof e == "string" || typeof e == "number") return e;
	if (typeof e == "function") return (t) => e(t);
}
function wb(e) {
	if (typeof e == "string") return e;
}
function Tb(e) {
	if (typeof e == "object" && e) return {
		name: "name" in e ? xb(e.name) : void 0,
		unit: "unit" in e ? Sb(e.unit) : void 0,
		dataKey: "dataKey" in e ? Cb(e.dataKey) : void 0,
		payload: "payload" in e ? e.payload : void 0,
		color: "color" in e ? wb(e.color) : void 0,
		fill: Yn(e).color,
		stroke: "stroke" in e ? wb(e.stroke) : void 0
	};
}
function Eb(e, t) {
	return e ?? t;
}
var Db = (e, t, n, r, i, a, o) => {
	if (t != null && a != null) {
		var s = n.chartData, c = n.computedData, l = hb(Fm(n), 2), u = l[0], d = l[1], f = s == null ? void 0 : Vc(s, u, d);
		return e.reduce((e, n) => {
			var s = n.dataDefinedOnItem, l = n.settings, u = n.getEntryColor, d = Eb(s, f), p = l?.dataKey ?? r, m = l?.nameKey, h = r && Array.isArray(d) && !Array.isArray(d[0]) && o === "axis" ? De([a(d, t, c, m)], r, i) ?? De(d, r, i) : a(d, t, c, m);
			if (Array.isArray(h)) h.forEach((t) => {
				var n = Tb(t), r = n?.name, i = n?.dataKey, a = n?.payload, o = db(db({}, l), {}, {
					name: r,
					unit: n?.unit,
					color: n?.color ?? l.color,
					fill: n?.fill ?? l.fill,
					stroke: n?.stroke ?? l.stroke
				});
				e.push(vl({
					tooltipEntrySettings: o,
					dataKey: i,
					payload: a,
					value: rl(a, i),
					name: r == null ? void 0 : String(r)
				}));
			});
			else {
				var g = l.ignoreDataEntryColors ? void 0 : Tb(h), _ = u == null ? g?.color ?? g?.fill ?? g?.stroke : u(h), v = db(db({}, l), {}, {
					color: _ ?? l.color,
					fill: g?.fill ?? l.fill,
					stroke: g?.stroke ?? l.stroke
				});
				e.push(vl({
					tooltipEntrySettings: v,
					dataKey: p,
					payload: h,
					value: rl(h, p),
					name: rl(h, m) ?? l?.name
				}));
			}
			return e;
		}, []);
	}
}, Ob = {
	FunnelChart: "independent",
	PieChart: "uniform",
	RadarChart: "uniform",
	RadialBarChart: "uniform",
	Sankey: "independent",
	Sunburst: "uniform",
	Treemap: "independent"
};
function kb(e) {
	return (e.startRatio + e.endRatio) / 2;
}
function Ab(e, t) {
	var n = Math.max(Math.min(t, 1), 0);
	if (!Number.isFinite(n) || n <= 0) return Cg(e);
	var r = kb(e);
	return Cg({
		startRatio: r - n / 2,
		endRatio: r + n / 2
	});
}
function jb(e) {
	var t = bg(e.x), n = bg(e.y), r = Math.min(t, n);
	return !Number.isFinite(r) || r >= 1 ? {
		x: gg,
		y: gg
	} : {
		x: Ab(e.x, r),
		y: Ab(e.y, r)
	};
}
function Mb(e, t) {
	var n = e == null ? void 0 : Ob[e];
	if (n != null) return n === "uniform" ? jb(t) : t;
}
function Nb(e, t) {
	if (e.width <= 0 || e.height <= 0 || xg(t.x) && xg(t.y)) return null;
	var n = 1 / bg(t.x), r = 1 / bg(t.y), i = -e.x - t.x.startRatio * e.width, a = -e.y - t.y.startRatio * e.height;
	return `translate(${e.x} ${e.y}) scale(${n} ${r}) translate(${i} ${a})`;
}
function Pb(e, t, n) {
	if (e != null) {
		if (Nb(t, n) == null) return e;
		var r = 1 / bg(n.x), i = 1 / bg(n.y);
		return {
			x: t.x + (e.x - t.x - n.x.startRatio * t.width) * r,
			y: t.y + (e.y - t.y - n.y.startRatio * t.height) * i
		};
	}
}
function Fb(e, t, n, r) {
	var i = Mb(n, r);
	return i == null ? e : Pb(e, t, i);
}
// node_modules/recharts/es6/state/selectors/tooltipSelectors.js
var Ib = H([
	J4,
	w4,
	ah
], Z2), Lb = H([
	ng,
	J4,
	H([zh, cg], T4)
], O4, { memoizeOptions: { resultEqualityCheck: Lh } }), Rb = H([Lb], (e) => e.filter(Fh)), zb = H([Lb], N4, { memoizeOptions: { resultEqualityCheck: Lh } }), Bb = H([Lb], (e) => e.some((e) => !e.data)), Vb = H([zb, ym], I4), Hb = H([
	Rb,
	ym,
	J4
], Nh), Ub = H([
	Vb,
	J4,
	Lb,
	ym,
	Bb,
	zb,
	J,
	zh
], z4), Wb = H([J4], r3), Gb = H([Wb, H([J4], (e) => e.allowDataOverflow)], Mm), Kb = H([
	H([
		Hb,
		H([Lb], (e) => e.filter(Fh)),
		rh,
		ih
	], Z4),
	ym,
	zh,
	Gb,
	$4
], t3), qb = H([
	Vb,
	J4,
	H([Lb], j4),
	$4,
	zh,
	Cm,
	J
], l3, { memoizeOptions: { resultEqualityCheck: Ih } }), Jb = H([H([
	p3,
	zh,
	cg
], m3), zh], b3), Yb = H([H([
	g3,
	zh,
	cg
], m3), zh], S3), Xb = H([
	J4,
	J,
	Vb,
	Ub,
	rh,
	zh,
	H([
		J4,
		Wb,
		Gb,
		Kb,
		qb,
		H([
			Jb,
			H([H([
				v3,
				zh,
				cg
			], m3), zh], E3),
			Yb
		], c3),
		J,
		zh
	], O3)
], j3), Zb = H([
	J4,
	Xb,
	H([
		Xb,
		J4,
		Ib
	], P3),
	zh
], I3), Qb = H([J4, (e) => G3(e, zh(e), cg(e), !1)], fh), $b = H([H([
	J4,
	Ib,
	Zb,
	H([
		Qb,
		zh,
		(e) => e.zoom
	], (e, t, n) => {
		if (e == null) return e;
		var r = gg;
		return t === "xAxis" ? r = n.x : t === "yAxis" && (r = n.y), xg(r) ? e : wg(e, r);
	})
], J2)], lg), e8 = H([
	J,
	J4,
	Ib,
	$b,
	Qb,
	H([
		J,
		Ub,
		J4,
		zh
	], m6),
	H([
		J,
		Ub,
		J4,
		zh
	], X3),
	zh
], (e, t, n, r, i, a, o, s) => {
	if (t) {
		var c = t.type, l = al(e, s);
		if (r) {
			var u = n === "scaleBand" && r.bandwidth ? r.bandwidth() / 2 : 2, d = c === "category" && r.bandwidth ? r.bandwidth() / u : 0;
			return s === "angleAxis" && i != null && i?.length >= 2 && (d = i[0] > i[1] ? 2 * d : 0), l && o ? o.map((e, t) => {
				var n = r.map(e);
				return K(n) ? {
					coordinate: n + d,
					value: e,
					index: t,
					offset: d
				} : null;
			}).filter(Ae) : r.domain().map((e, t) => {
				var n = r.map(e);
				return K(n) ? {
					coordinate: n + d,
					value: a ? a[e] : e,
					index: t,
					offset: d
				} : null;
			}).filter(Ae);
		}
	}
}), t8 = H([
	x6,
	S6,
	D6
], (e, t, n) => C6(n.shared, e, t)), n8 = (e) => e.tooltip.settings.trigger, r8 = (e) => e.tooltip.settings.defaultIndex, i8 = H([
	lb,
	t8,
	n8,
	r8
], Y6), a8 = H([
	i8,
	Vb,
	Y4,
	Xb
], $6), o8 = H([e8, a8], E6), s8 = H([i8], (e) => {
	if (e) return e.dataKey;
}), c8 = H([i8], (e) => {
	if (e) return e.graphicalItemId;
}), l8 = H([
	lb,
	t8,
	n8,
	r8
], sb), u8 = H([
	H([
		i8,
		H([
			Sl,
			Cl,
			J,
			q,
			e8,
			r8,
			l8,
			kh
		], ab),
		H([
			Sl,
			Cl,
			J,
			q,
			e8,
			a8,
			l8,
			kh
		], (e, t, n, r, i, a, o, s) => ab(e, t, n, r, i, a ?? void 0, o, s)),
		J,
		ob
	], (e, t, n, r, i) => {
		var a = e?.coordinate;
		return i && n != null ? a != null && (r === "horizontal" || r === "vertical") ? r === "horizontal" ? {
			x: n.x,
			y: a.y
		} : {
			x: a.x,
			y: n.y
		} : n : a || t;
	}),
	ah,
	q,
	(e) => e.zoom
], (e, t, n, r) => e == null || n == null ? e : Fb(e, {
	x: n.left,
	y: n.top,
	width: n.width,
	height: n.height
}, t, r)), d8 = H([i8], (e) => e?.active ?? !1), f8 = H([H([
	l8,
	a8,
	ym,
	Y4,
	o8,
	cb,
	t8
], Db)], (e) => {
	if (e != null) {
		var t = e.map((e) => e.payload).filter((e) => e != null);
		return Array.from(new Set(t));
	}
});
// node_modules/recharts/es6/context/useTooltipAxis.js
function p8(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function m8(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? p8(Object(n), !0).forEach(function(t) {
			h8(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : p8(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function h8(e, t, n) {
	return (t = g8(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function g8(e) {
	var t = _8(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function _8(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var v8 = () => B(J4), y8 = () => {
	var e = v8(), t = B(e8), n = B($b);
	return _l(!e || !n ? void 0 : m8(m8({}, e), {}, { scale: n }), t);
};
// node_modules/recharts/es6/util/getActiveCoordinate.js
function b8(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function x8(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? b8(Object(n), !0).forEach(function(t) {
			S8(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : b8(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function S8(e, t, n) {
	return (t = C8(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function C8(e) {
	var t = w8(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function w8(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var T8 = (e, t, n, r) => {
	var i = t.find((e) => e && e.index === n);
	if (i) {
		if (e === "horizontal") return {
			x: i.coordinate,
			y: r.relativeY
		};
		if (e === "vertical") return {
			x: r.relativeX,
			y: i.coordinate
		};
	}
	return {
		x: 0,
		y: 0
	};
}, E8 = (e, t, n, r) => {
	var i = t.find((e) => e && e.index === n);
	if (i) {
		if (e === "centric") {
			var a = i.coordinate, o = r.radius;
			return x8(x8(x8({}, r), Gp(r.cx, r.cy, o, a)), {}, {
				angle: a,
				radius: o
			});
		}
		var s = i.coordinate, c = r.angle;
		return x8(x8(x8({}, r), Gp(r.cx, r.cy, s, c)), {}, {
			angle: c,
			radius: s
		});
	}
	return {
		angle: 0,
		clockWise: !1,
		cx: 0,
		cy: 0,
		endAngle: 0,
		innerRadius: 0,
		outerRadius: 0,
		radius: 0,
		startAngle: 0,
		x: 0,
		y: 0
	};
};
function D8(e, t) {
	var n = e.relativeX, r = e.relativeY;
	return n >= t.left && n <= t.left + t.width && r >= t.top && r <= t.top + t.height;
}
var O8 = (e, t, n, r, i) => {
	var a = t?.length ?? 0;
	if (a <= 1 || e == null) return 0;
	if (r === "angleAxis" && i != null && Math.abs(Math.abs(i[1] - i[0]) - 360) <= 1e-6) for (var o = i[1] - i[0], s = (t, n, r) => [
		e,
		e + o,
		e - o
	].some((e) => (r ? e >= t : e > t) && e <= n), c = 0; c < a; c++) {
		var l = c > 0 ? n[c - 1]?.coordinate : n[a - 1]?.coordinate, u = n[c]?.coordinate, d = c >= a - 1 ? n[0]?.coordinate : n[c + 1]?.coordinate, f = void 0;
		if (l != null && u != null && d != null) {
			if (ve(u - l) !== ve(d - u)) {
				var p = [];
				if (ve(d - u) === ve(i[1] - i[0])) {
					f = d;
					var m = u + i[1] - i[0];
					p[0] = Math.min(m, (m + l) / 2), p[1] = Math.max(m, (m + l) / 2);
				} else {
					f = l;
					var h = d + i[1] - i[0];
					p[0] = Math.min(u, (h + u) / 2), p[1] = Math.max(u, (h + u) / 2);
				}
				var g = [Math.min(u, (f + u) / 2), Math.max(u, (f + u) / 2)];
				if (s(g[0], g[1], !1) || s(p[0], p[1], !0)) return n[c]?.index;
			} else {
				var _ = Math.min(l, d), v = Math.max(l, d);
				if (s((_ + u) / 2, (v + u) / 2, !1)) return n[c]?.index;
			}
		}
	}
	else if (t) for (var y = 0; y < a; y++) {
		var b = t[y];
		if (b != null) {
			var x = t[y + 1], S = t[y - 1];
			if (y === 0 && x != null && e <= (b.coordinate + x.coordinate) / 2 || y === a - 1 && S != null && e > (b.coordinate + S.coordinate) / 2 || y > 0 && y < a - 1 && S != null && x != null && e > (b.coordinate + S.coordinate) / 2 && e <= (b.coordinate + x.coordinate) / 2) return b.index;
		}
	}
	return -1;
}, k8 = () => B(ah), A8 = (e, t) => t, j8 = (e, t, n) => n, M8 = (e, t, n, r) => r, N8 = H(e8, (e) => _a(e, (e) => e.coordinate)), P8 = H([
	lb,
	A8,
	j8,
	M8
], Y6), F8 = H([
	P8,
	Vb,
	Y4,
	Xb
], $6), I8 = (e, t, n) => {
	if (t != null) {
		var r = lb(e);
		return t === "axis" ? n === "hover" ? r.axisInteraction.hover.dataKey : r.axisInteraction.click.dataKey : n === "hover" ? r.itemInteraction.hover.dataKey : r.itemInteraction.click.dataKey;
	}
}, L8 = H([
	lb,
	A8,
	j8,
	M8
], sb), R8 = H([
	Sl,
	Cl,
	J,
	q,
	e8,
	M8,
	L8,
	kh
], ab), z8 = H([P8, R8], (e, t) => e.coordinate ?? t), B8 = H([e8, F8], E6), V8 = H([
	L8,
	F8,
	ym,
	Y4,
	B8,
	cb,
	A8
], Db), H8 = H([P8, F8], (e, t) => ({
	isActive: e.active && t != null,
	activeIndex: t
})), U8 = (e, t, n, r, i, a, o) => {
	if (e && n && r && i && D8(e, o)) {
		var s = O8(bl(e, t), a, i, n, r), c = T8(t, i, s, e);
		return {
			activeIndex: String(s),
			activeCoordinate: c
		};
	}
}, W8 = (e, t, n, r, i, a, o) => {
	if (e && r && i && a && n) {
		var s = Zp(e, n);
		if (s) {
			var c = O8(xl(s, t), o, a, r, i), l = E8(t, a, c, s);
			return {
				activeIndex: String(c),
				activeCoordinate: l
			};
		}
	}
}, G8 = (e, t, n, r, i, a, o, s) => {
	if (e && t && r && i && a) return t === "horizontal" || t === "vertical" ? U8(e, t, r, i, a, o, s) : W8(e, t, n, r, i, a, o);
}, K8 = H([
	H([q], (e) => ({
		top: e.top,
		bottom: e.bottom,
		left: e.left,
		right: e.right
	})),
	Sl,
	Cl
], (e, t, n) => {
	if (e && t != null && n != null) return {
		x: e.left,
		y: e.top,
		width: Math.max(0, t - e.left - e.right),
		height: Math.max(0, n - e.top - e.bottom)
	};
}), q8 = () => B(K8), J8 = () => B(f8);
// node_modules/recharts/es6/container/ClipPathProvider.js
function Y8(e, t) {
	return ex(e) || $8(e, t) || Z8(e, t) || X8();
}
function X8() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Z8(e, t) {
	if (e) {
		if (typeof e == "string") return Q8(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Q8(e, t) : void 0;
	}
}
function Q8(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function $8(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function ex(e) {
	if (Array.isArray(e)) return e;
}
var tx = /*#__PURE__*/ (0, S.createContext)(void 0), nx = (e) => {
	var t = e.children, n = Y8((0, S.useState)(`${Ce("recharts")}-clip`), 1)[0], r = q8();
	if (r == null) return null;
	var i = r.x, a = r.y, o = r.width, s = r.height;
	return /*#__PURE__*/ S.createElement(tx.Provider, { value: n }, /*#__PURE__*/ S.createElement("defs", null, /*#__PURE__*/ S.createElement("clipPath", { id: n }, /*#__PURE__*/ S.createElement("rect", {
		x: i,
		y: a,
		height: s,
		width: o
	}))), t);
}, rx = () => (0, S.useContext)(tx), ix = H((e) => e.zIndex.zIndexMap, (e, t) => t, (e, t, n) => n, (e, t, n) => {
	if (t != null) {
		var r = e[t];
		if (r != null) return n ? r.panoramaElement : r.element;
	}
}), ax = H((e) => e.zIndex.zIndexMap, (e) => {
	var t = Object.keys(e).map((e) => parseInt(e, 10)).concat(Object.values(lh));
	return Array.from(new Set(t)).sort((e, t) => e - t);
}, { memoizeOptions: { resultEqualityCheck: Rh } });
// node_modules/recharts/es6/state/zIndexSlice.js
function ox(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function sx(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? ox(Object(n), !0).forEach(function(t) {
			cx(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : ox(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function cx(e, t, n) {
	return (t = lx(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function lx(e) {
	var t = ux(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function ux(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var dx = { zIndexMap: Object.values(lh).reduce((e, t) => sx(sx({}, e), {}, { [t]: {
	element: void 0,
	panoramaElement: void 0,
	consumers: 0
} }), {}) }, fx = new Set(Object.values(lh));
function px(e) {
	return fx.has(e);
}
var mx = Ks({
	name: "zIndex",
	initialState: dx,
	reducers: {
		registerZIndexPortal: {
			reducer: (e, t) => {
				var n = t.payload.zIndex;
				e.zIndexMap[n] ? e.zIndexMap[n].consumers += 1 : e.zIndexMap[n] = {
					consumers: 1,
					element: void 0,
					panoramaElement: void 0
				};
			},
			prepare: js()
		},
		unregisterZIndexPortal: {
			reducer: (e, t) => {
				var n = t.payload.zIndex;
				e.zIndexMap[n] && (--e.zIndexMap[n].consumers, e.zIndexMap[n].consumers <= 0 && !px(n) && delete e.zIndexMap[n]);
			},
			prepare: js()
		},
		registerZIndexPortalElement: {
			reducer: (e, t) => {
				var n = t.payload, r = n.zIndex, i = n.element, a = n.isPanorama;
				e.zIndexMap[r] ? a ? e.zIndexMap[r].panoramaElement = G(i) : e.zIndexMap[r].element = G(i) : e.zIndexMap[r] = {
					consumers: 0,
					element: a ? void 0 : G(i),
					panoramaElement: a ? G(i) : void 0
				};
			},
			prepare: js()
		},
		unregisterZIndexPortalElement: {
			reducer: (e, t) => {
				var n = t.payload.zIndex;
				e.zIndexMap[n] && (t.payload.isPanorama ? e.zIndexMap[n].panoramaElement = void 0 : e.zIndexMap[n].element = void 0);
			},
			prepare: js()
		}
	}
}), hx = mx.actions, gx = hx.registerZIndexPortal, _x = hx.unregisterZIndexPortal, vx = hx.registerZIndexPortalElement, yx = hx.unregisterZIndexPortalElement, bx = mx.reducer, xx = h();
function Sx(e) {
	var t = e.zIndex, n = e.children, r = Ou() && t !== void 0 && t !== 0, i = Vl(), a = (0, S.useRef)(void 0), o = (0, S.useRef)(/* @__PURE__ */ new Set()), s = Ki(), c = B((e) => ix(e, t, i));
	if ((0, S.useLayoutEffect)(() => {
		if (!r) {
			var e = o.current;
			e.forEach((e) => {
				s(_x({ zIndex: e }));
			}), e.clear(), a.current = void 0;
		} else if (o.current.has(t) || (s(gx({ zIndex: t })), o.current.add(t)), c) {
			a.current = c;
			var n = o.current;
			n.forEach((e) => {
				e !== t && (s(_x({ zIndex: e })), n.delete(e));
			});
		}
	}, [
		s,
		t,
		r,
		c
	]), (0, S.useLayoutEffect)(() => {
		var e = o.current;
		return () => {
			e.forEach((e) => {
				s(_x({ zIndex: e }));
			}), e.clear();
		};
	}, [s]), !r) return n;
	var l = c ?? a.current;
	return l ? /*#__PURE__*/ (0, xx.createPortal)(n, l) : null;
}
// node_modules/recharts/es6/component/Cursor.js
function Cx() {
	return Cx = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, Cx.apply(null, arguments);
}
function wx(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Tx(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? wx(Object(n), !0).forEach(function(t) {
			Ex(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : wx(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Ex(e, t, n) {
	return (t = Dx(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Dx(e) {
	var t = Ox(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Ox(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var kx = {
	stroke: "#ccc",
	fill: "#ccc"
};
function Ax(e) {
	var t = e.cursor, n = e.cursorComp, r = e.cursorProps;
	return /*#__PURE__*/ (0, S.isValidElement)(t) ? /*#__PURE__*/ (0, S.cloneElement)(t, r) : /*#__PURE__*/ (0, S.createElement)(n, r);
}
function jx(e) {
	var t = e.coordinate, n = e.payload, r = e.index, i = e.offset, a = e.tooltipAxisBandSize, o = e.layout, s = e.cursor, c = e.tooltipEventType, l = e.chartName, u = D(s) ?? {}, d = Nn(), f = Or((e) => {
		if (!/*#__PURE__*/ (0, S.isValidElement)(s)) return l === "ScatterChart" ? Hn(e.cursor) : e.cursor;
	}, u, kx), p = d == null ? f : {}, m = d?.cursor != null && !/*#__PURE__*/ (0, S.isValidElement)(s) ? f : {}, h = rx(), g = B(ob) ?? !1, _ = t, v = n, b = r;
	if (!s || !_ || l !== "ScatterChart" && c !== "axis") return null;
	var x, C, w;
	if (l === "ScatterChart") x = _, C = wf, w = lh.cursorLine;
	else if (l === "BarChart") x = Tf(o, _, i, a), C = Lp, w = lh.cursorRectangle;
	else if (o === "radial" && _r(_)) {
		var T = Qp(_), E = T.cx, O = T.cy, k = T.radius;
		x = {
			cx: E,
			cy: O,
			startAngle: T.startAngle,
			endAngle: T.endAngle,
			innerRadius: k,
			outerRadius: k
		}, C = mm, w = lh.cursorLine;
	} else x = { points: hm(o, _, i) }, C = pf, w = lh.cursorLine;
	var A = typeof s == "object" && "className" in s ? s.className : void 0, j = Tx(Tx(Tx(Tx(Tx(Tx({}, p), {}, { pointerEvents: "none" }, i), x), u), m), {}, {
		payload: v,
		payloadIndex: b,
		className: y("recharts-tooltip-cursor", A)
	}), M = /*#__PURE__*/ S.createElement(Ax, {
		cursor: s,
		cursorComp: C,
		cursorProps: j
	});
	return /*#__PURE__*/ S.createElement(Sx, { zIndex: e.zIndex ?? w }, g && h ? /*#__PURE__*/ S.createElement("g", { clipPath: `url(#${h})` }, M) : M);
}
function Mx(e) {
	var t = y8(), n = Su(), r = Tu(), i = k8();
	return t == null || n == null || r == null || i == null ? null : /*#__PURE__*/ S.createElement(jx, Cx({}, e, {
		offset: n,
		layout: r,
		tooltipAxisBandSize: t,
		chartName: i
	}));
}
// node_modules/recharts/es6/context/tooltipPortalContext.js
var Nx = /*#__PURE__*/ (0, S.createContext)(null), Px = () => (0, S.useContext)(Nx), Fx = new (/* @__PURE__ */ l((/* @__PURE__ */ o(((e, t) => {
	var n = Object.prototype.hasOwnProperty, r = "~";
	function i() {}
	Object.create && (i.prototype = Object.create(null), new i().__proto__ || (r = !1));
	function a(e, t, n) {
		this.fn = e, this.context = t, this.once = n || !1;
	}
	function o(e, t, n, i, o) {
		if (typeof n != "function") throw TypeError("The listener must be a function");
		var s = new a(n, i || e, o), c = r ? r + t : t;
		return e._events[c] ? e._events[c].fn ? e._events[c] = [e._events[c], s] : e._events[c].push(s) : (e._events[c] = s, e._eventsCount++), e;
	}
	function s(e, t) {
		--e._eventsCount === 0 ? e._events = new i() : delete e._events[t];
	}
	function c() {
		this._events = new i(), this._eventsCount = 0;
	}
	c.prototype.eventNames = function() {
		var e = [], t, i;
		if (this._eventsCount === 0) return e;
		for (i in t = this._events) n.call(t, i) && e.push(r ? i.slice(1) : i);
		return Object.getOwnPropertySymbols ? e.concat(Object.getOwnPropertySymbols(t)) : e;
	}, c.prototype.listeners = function(e) {
		var t = r ? r + e : e, n = this._events[t];
		if (!n) return [];
		if (n.fn) return [n.fn];
		for (var i = 0, a = n.length, o = Array(a); i < a; i++) o[i] = n[i].fn;
		return o;
	}, c.prototype.listenerCount = function(e) {
		var t = r ? r + e : e, n = this._events[t];
		return n ? n.fn ? 1 : n.length : 0;
	}, c.prototype.emit = function(e, t, n, i, a, o) {
		var s = r ? r + e : e;
		if (!this._events[s]) return !1;
		var c = this._events[s], l = arguments.length, u, d;
		if (c.fn) {
			switch (c.once && this.removeListener(e, c.fn, void 0, !0), l) {
				case 1: return c.fn.call(c.context), !0;
				case 2: return c.fn.call(c.context, t), !0;
				case 3: return c.fn.call(c.context, t, n), !0;
				case 4: return c.fn.call(c.context, t, n, i), !0;
				case 5: return c.fn.call(c.context, t, n, i, a), !0;
				case 6: return c.fn.call(c.context, t, n, i, a, o), !0;
			}
			for (d = 1, u = Array(l - 1); d < l; d++) u[d - 1] = arguments[d];
			c.fn.apply(c.context, u);
		} else {
			var f = c.length, p;
			for (d = 0; d < f; d++) switch (c[d].once && this.removeListener(e, c[d].fn, void 0, !0), l) {
				case 1:
					c[d].fn.call(c[d].context);
					break;
				case 2:
					c[d].fn.call(c[d].context, t);
					break;
				case 3:
					c[d].fn.call(c[d].context, t, n);
					break;
				case 4:
					c[d].fn.call(c[d].context, t, n, i);
					break;
				default:
					if (!u) for (p = 1, u = Array(l - 1); p < l; p++) u[p - 1] = arguments[p];
					c[d].fn.apply(c[d].context, u);
			}
		}
		return !0;
	}, c.prototype.on = function(e, t, n) {
		return o(this, e, t, n, !1);
	}, c.prototype.once = function(e, t, n) {
		return o(this, e, t, n, !0);
	}, c.prototype.removeListener = function(e, t, n, i) {
		var a = r ? r + e : e;
		if (!this._events[a]) return this;
		if (!t) return s(this, a), this;
		var o = this._events[a];
		if (o.fn) o.fn !== t || i && !o.once || n && o.context !== n || s(this, a);
		else {
			for (var c = 0, l = [], u = o.length; c < u; c++) (o[c].fn !== t || i && !o[c].once || n && o[c].context !== n) && l.push(o[c]);
			l.length ? this._events[a] = l.length === 1 ? l[0] : l : s(this, a);
		}
		return this;
	}, c.prototype.removeAllListeners = function(e) {
		var t;
		return e ? (t = r ? r + e : e, this._events[t] && s(this, t)) : (this._events = new i(), this._eventsCount = 0), this;
	}, c.prototype.off = c.prototype.removeListener, c.prototype.addListener = c.prototype.on, c.prefixed = r, c.EventEmitter = c, t !== void 0 && (t.exports = c);
})))(), 1)).default(), Ix = "recharts.syncEvent.tooltip", Lx = "recharts.syncEvent.brush", Rx = (e, t) => {
	if (t && Array.isArray(e)) {
		var n = Number.parseInt(t, 10);
		if (!ye(n)) return e[n];
	}
}, zx = Ks({
	name: "options",
	initialState: {
		chartName: "",
		tooltipPayloadSearcher: () => void 0,
		eventEmitter: void 0,
		defaultTooltipEventType: "axis"
	},
	reducers: { createEventEmitter: (e) => {
		e.eventEmitter ??= Symbol("rechartsEventEmitter");
	} }
}), Bx = zx.reducer, Vx = zx.actions.createEventEmitter;
// node_modules/recharts/es6/synchronisation/syncSelectors.js
function Hx(e) {
	return e.tooltip.syncInteraction;
}
// node_modules/recharts/es6/synchronisation/useChartSynchronisation.js
var Ux = ["x", "y"];
function Wx(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Gx(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Wx(Object(n), !0).forEach(function(t) {
			Kx(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Wx(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Kx(e, t, n) {
	return (t = qx(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function qx(e) {
	var t = Jx(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Jx(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function Yx(e, t) {
	if (e == null) return {};
	var n, r, i = Xx(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Xx(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function Zx() {
	var e = B(oh), t = B(ch), n = Ki(), r = B(sh), i = B(e8), a = Tu(), o = bu(), s = B((e) => e.rootProps.className);
	(0, S.useEffect)(() => {
		if (e == null) return je;
		var s = (s, c, l) => {
			if (t !== l && e === s) {
				if (c.payload.active === !1) n(z6({
					active: !1,
					coordinate: void 0,
					dataKey: void 0,
					index: null,
					label: void 0,
					sourceViewBox: void 0,
					graphicalItemId: void 0
				}));
				else if (r === "index") {
					var u;
					if (o && c != null && (u = c.payload) != null && u.coordinate && c.payload.sourceViewBox) {
						var d = c.payload.coordinate, f = d.x, p = d.y, m = Yx(d, Ux), h = c.payload.sourceViewBox, g = h.x, _ = h.y, v = h.width, y = h.height, b = Gx(Gx({}, m), {}, {
							x: o.x + (v ? (f - g) / v : 0) * o.width,
							y: o.y + (y ? (p - _) / y : 0) * o.height
						}), x = i?.find((e) => String(e.index) === String(c.payload.index));
						x != null && (a === "horizontal" ? b.x = x.coordinate : a === "vertical" && (b.y = x.coordinate)), n(Gx(Gx({}, c), {}, { payload: Gx(Gx({}, c.payload), {}, { coordinate: b }) }));
					} else n(c);
				} else if (i != null) {
					var S;
					typeof r == "function" ? S = i[r(i, {
						activeTooltipIndex: c.payload.index == null ? void 0 : Number(c.payload.index),
						isTooltipActive: c.payload.active,
						activeIndex: c.payload.index == null ? void 0 : Number(c.payload.index),
						activeLabel: c.payload.label,
						activeDataKey: c.payload.dataKey,
						activeCoordinate: c.payload.coordinate
					})] : r === "value" && (S = i.find((e) => String(e.value) === c.payload.label));
					var C = c.payload.coordinate;
					if (C == null || o == null) n(z6({
						active: !1,
						coordinate: void 0,
						dataKey: void 0,
						index: null,
						label: void 0,
						sourceViewBox: void 0,
						graphicalItemId: void 0
					}));
					else if (S == null) n(z6({
						active: !1,
						coordinate: void 0,
						dataKey: void 0,
						index: null,
						label: void 0,
						sourceViewBox: c.payload.sourceViewBox,
						graphicalItemId: void 0
					}));
					else {
						var w = C.x, T = C.y, E = Math.min(w, o.x + o.width), D = Math.min(T, o.y + o.height), O = {
							x: a === "horizontal" ? S.coordinate : E,
							y: a === "horizontal" ? D : S.coordinate
						};
						n(z6({
							active: c.payload.active,
							coordinate: O,
							dataKey: c.payload.dataKey,
							index: String(S.index),
							label: c.payload.label,
							sourceViewBox: c.payload.sourceViewBox,
							graphicalItemId: c.payload.graphicalItemId
						}));
					}
				}
			}
		};
		return Fx.on(Ix, s), () => {
			Fx.off(Ix, s);
		};
	}, [
		s,
		n,
		t,
		e,
		r,
		i,
		a,
		o
	]);
}
function Qx() {
	var e = B(oh), t = B(ch), n = Ki();
	(0, S.useEffect)(() => {
		if (e == null) return je;
		var r = (r, i, a) => {
			t !== a && e === r && n(zm(i));
		};
		return Fx.on(Lx, r), () => {
			Fx.off(Lx, r);
		};
	}, [
		n,
		t,
		e
	]);
}
function $x() {
	var e = Ki();
	(0, S.useEffect)(() => {
		e(Vx());
	}, [e]), Zx(), Qx();
}
function e5(e, t, n, r, i, a) {
	var o = B((n) => I8(n, e, t)), s = B(c8), c = B(ch), l = B(oh), u = B(sh), d = B(Hx)?.sourceViewBox != null, f = bu(), p = (0, S.useRef)(!1);
	(0, S.useEffect)(() => l == null || c == null ? je : () => {
		p.current && (p.current = !1, Fx.emit(Ix, l, z6({
			active: !1,
			coordinate: void 0,
			dataKey: void 0,
			index: null,
			label: void 0,
			sourceViewBox: void 0,
			graphicalItemId: void 0
		}), c));
	}, [l, c]), (0, S.useEffect)(() => {
		if (d) p.current = !1;
		else if (l != null && c != null) {
			var e = z6({
				active: a,
				coordinate: n,
				dataKey: o,
				index: i,
				label: typeof r == "number" ? String(r) : r,
				sourceViewBox: f,
				graphicalItemId: s
			});
			p.current = a, Fx.emit(Ix, l, e, c);
		}
	}, [
		d,
		n,
		o,
		s,
		i,
		r,
		c,
		l,
		u,
		a,
		f
	]);
}
// node_modules/recharts/es6/component/Tooltip.js
function t5(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function n5(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? t5(Object(n), !0).forEach(function(t) {
			r5(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : t5(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function r5(e, t, n) {
	return (t = i5(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function i5(e) {
	var t = a5(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function a5(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function o5(e, t) {
	return d5(e) || u5(e, t) || c5(e, t) || s5();
}
function s5() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function c5(e, t) {
	if (e) {
		if (typeof e == "string") return l5(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? l5(e, t) : void 0;
	}
}
function l5(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function u5(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function d5(e) {
	if (Array.isArray(e)) return e;
}
function f5(e) {
	return e.dataKey;
}
function p5(e, t) {
	return /*#__PURE__*/ S.isValidElement(e) ? /*#__PURE__*/ S.cloneElement(e, t) : typeof e == "function" ? /*#__PURE__*/ S.createElement(e, t) : /*#__PURE__*/ S.createElement(yd, t);
}
var m5 = [], h5 = {
	allowEscapeViewBox: {
		x: !1,
		y: !1
	},
	animationDuration: 400,
	animationEasing: "ease",
	axisId: 0,
	contentStyle: {},
	cursor: !0,
	filterNull: !0,
	includeHidden: !1,
	isAnimationActive: "auto",
	itemSorter: "name",
	itemStyle: {},
	labelStyle: {},
	offset: 10,
	reverseDirection: {
		x: !1,
		y: !1
	},
	separator: " : ",
	trigger: "hover",
	useTranslate3d: !1,
	wrapperStyle: {}
};
function g5(e) {
	var t = Er(e, h5), n = t.active, r = t.allowEscapeViewBox, i = t.animationDuration, a = t.animationEasing, o = t.content, s = t.filterNull, c = t.isAnimationActive, l = t.offset, u = t.payloadUniqBy, d = t.position, f = t.reverseDirection, p = t.useTranslate3d, m = t.wrapperStyle, h = t.cursor, g = t.shared, _ = t.trigger, v = t.defaultIndex, y = t.portal, b = t.axisId, x = Ki(), C = typeof v == "number" ? String(v) : v;
	(0, S.useEffect)(() => {
		x(P6({
			shared: g,
			trigger: _,
			axisId: b,
			active: n,
			defaultIndex: C
		}));
	}, [
		x,
		g,
		_,
		b,
		n,
		C
	]);
	var w = bu(), T = Xd(), E = T6(g), D = B((e) => H8(e, E, _, C)) ?? {}, O = D.activeIndex, k = D.isActive, A = B((e) => V8(e, E, _, C)), j = B((e) => B8(e, E, _, C)), M = B((e) => z8(e, E, _, C)), N = A, ee = Px(), P = n ?? k ?? !1, te = o5(Na({
		box: "border-box",
		initialSize: {
			width: 0,
			height: 0
		},
		observe: !0,
		threshold: 1,
		extraDependencies: [N, P]
	}), 2), ne = te[0], re = te[1], ie = E === "axis" ? j : void 0;
	e5(E, _, M, ie, O, P);
	var ae = y ?? ee;
	if (ae == null || w == null || E == null) return null;
	var oe = N ?? m5;
	P || (oe = m5), s && oe.length && (oe = Ri(oe.filter((e) => e.value != null && (e.hide !== !0 || t.includeHidden)), u, f5));
	var se = oe.length > 0, ce = n5(n5({}, t), {}, {
		payload: oe,
		label: ie,
		active: P,
		activeIndex: O,
		coordinate: M,
		accessibilityLayer: T
	}), le = /*#__PURE__*/ S.createElement(Yd, {
		allowEscapeViewBox: r,
		animationDuration: i,
		animationEasing: a,
		isAnimationActive: c,
		active: P,
		coordinate: M,
		hasPayload: se,
		offset: l,
		position: d,
		reverseDirection: f,
		useTranslate3d: p,
		viewBox: w,
		wrapperStyle: m,
		lastBoundingBox: ne,
		innerRef: re,
		hasPortalFromProps: !!y
	}, p5(o, ce));
	return /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ (0, xx.createPortal)(le, ae), P && /*#__PURE__*/ S.createElement(Mx, {
		cursor: h,
		tooltipEventType: E,
		coordinate: M,
		payload: oe,
		index: O
	}));
}
// node_modules/recharts/es6/util/LRUCache.js
function _5(e, t, n) {
	return (t = v5(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function v5(e) {
	var t = y5(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function y5(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var b5 = class {
	constructor(e) {
		_5(this, "cache", /* @__PURE__ */ new Map()), this.maxSize = e;
	}
	get(e) {
		if (this.cache.has(e)) {
			var t = this.cache.get(e);
			return this.cache.delete(e), this.cache.set(e, t), t;
		}
	}
	set(e, t) {
		if (this.cache.has(e)) this.cache.delete(e);
		else if (this.cache.size >= this.maxSize) {
			var n = this.cache.keys().next();
			n.done || this.cache.delete(n.value);
		}
		this.cache.set(e, t);
	}
	clear() {
		this.cache.clear();
	}
	size() {
		return this.cache.size;
	}
};
// node_modules/recharts/es6/util/DOMUtils.js
function x5(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function S5(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? x5(Object(n), !0).forEach(function(t) {
			C5(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : x5(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function C5(e, t, n) {
	return (t = w5(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function w5(e) {
	var t = T5(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function T5(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var E5 = S5({}, {
	cacheSize: 2e3,
	enableCache: !0
}), D5 = new b5(E5.cacheSize), O5 = {
	position: "absolute",
	top: "-20000px",
	left: 0,
	padding: 0,
	margin: 0,
	border: "none",
	whiteSpace: "pre"
}, k5 = "recharts_measurement_span";
function A5(e, t) {
	return `${e}|${t.fontSize || ""}|${t.fontFamily || ""}|${t.fontWeight || ""}|${t.fontStyle || ""}|${t.letterSpacing || ""}|${t.textTransform || ""}`;
}
var j5 = (e, t) => {
	try {
		var n = document.getElementById(k5);
		n || (n = document.createElement("span"), n.setAttribute("id", k5), n.setAttribute("aria-hidden", "true"), document.body.appendChild(n)), Object.assign(n.style, O5, t), n.textContent = `${e}`;
		var r = n.getBoundingClientRect();
		return {
			width: r.width,
			height: r.height
		};
	} catch {
		return {
			width: 0,
			height: 0
		};
	}
}, M5 = function(e) {
	var t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
	if (e == null || Dd.isSsr) return {
		width: 0,
		height: 0
	};
	if (!E5.enableCache) return j5(e, t);
	var n = A5(e, t), r = D5.get(n);
	if (r) return r;
	var i = j5(e, t);
	return D5.set(n, i), i;
}, N5;
function P5(e, t) {
	return z5(e) || R5(e, t) || I5(e, t) || F5();
}
function F5() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function I5(e, t) {
	if (e) {
		if (typeof e == "string") return L5(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? L5(e, t) : void 0;
	}
}
function L5(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function R5(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function z5(e) {
	if (Array.isArray(e)) return e;
}
function B5(e, t, n) {
	return (t = V5(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function V5(e) {
	var t = H5(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function H5(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var U5 = /(-?(?:\d+(?:\.\d+)?|\.\d+)[a-zA-Z%]*)([*/])(-?(?:\d+(?:\.\d+)?|\.\d+)[a-zA-Z%]*)/, W5 = /(-?(?:\d+(?:\.\d+)?|\.\d+)[a-zA-Z%]*)([+-])(-?(?:\d+(?:\.\d+)?|\.\d+)[a-zA-Z%]*)/, G5 = /^(px|cm|vh|vw|em|rem|%|mm|in|pt|pc|ex|ch|vmin|vmax|Q)$/, K5 = /(-?(?:\d+(?:\.\d+)?|\.\d+))([a-zA-Z%]+)?/, q5 = {
	cm: 96 / 2.54,
	mm: 96 / 25.4,
	pt: 96 / 72,
	pc: 16,
	in: 96,
	Q: 96 / 101.6,
	px: 1
}, J5 = [
	"cm",
	"mm",
	"pt",
	"pc",
	"in",
	"Q",
	"px"
];
function Y5(e) {
	return J5.includes(e);
}
var X5 = "NaN";
function Z5(e, t) {
	return e * q5[t];
}
var Q5 = class e {
	static parse(t) {
		var n = P5(K5.exec(t) ?? [], 3), r = n[1], i = n[2];
		return r == null ? e.NaN : new e(parseFloat(r), i ?? "");
	}
	constructor(e, t) {
		this.num = e, this.unit = t, this.num = e, this.unit = t, ye(e) && (this.unit = ""), t !== "" && !G5.test(t) && (this.num = NaN, this.unit = ""), Y5(t) && (this.num = Z5(e, t), this.unit = "px");
	}
	add(t) {
		return this.unit === t.unit ? new e(this.num + t.num, this.unit) : new e(NaN, "");
	}
	subtract(t) {
		return this.unit === t.unit ? new e(this.num - t.num, this.unit) : new e(NaN, "");
	}
	multiply(t) {
		return this.unit !== "" && t.unit !== "" && this.unit !== t.unit ? new e(NaN, "") : new e(this.num * t.num, this.unit || t.unit);
	}
	divide(t) {
		return this.unit !== "" && t.unit !== "" && this.unit !== t.unit ? new e(NaN, "") : new e(this.num / t.num, this.unit || t.unit);
	}
	toString() {
		return `${this.num}${this.unit}`;
	}
	isNaN() {
		return ye(this.num);
	}
};
N5 = Q5, B5(Q5, "NaN", new N5(NaN, ""));
function $5(e) {
	if (e == null || e.includes(X5)) return X5;
	for (var t = e; t.includes("*") || t.includes("/");) {
		var n = P5(U5.exec(t) ?? [], 4), r = n[1], i = n[2], a = n[3], o = Q5.parse(r ?? ""), s = Q5.parse(a ?? ""), c = i === "*" ? o.multiply(s) : o.divide(s);
		if (c.isNaN()) return X5;
		t = t.replace(U5, c.toString());
	}
	for (; t.includes("+") || /.-\.?\d/.test(t);) {
		var l = P5(W5.exec(t) ?? [], 4), u = l[1], d = l[2], f = l[3], p = Q5.parse(u ?? ""), m = Q5.parse(f ?? ""), h = d === "+" ? p.add(m) : p.subtract(m);
		if (h.isNaN()) return X5;
		t = t.replace(W5, h.toString());
	}
	return t;
}
var e7 = /\(([^()]*)\)/;
function t7(e) {
	for (var t = e, n, r = function() {
		var e = $5(P5(n, 2)[1]);
		t = t.replace(e7, () => e);
	}; (n = e7.exec(t)) != null;) r();
	return t;
}
var n7 = 1e3;
function r7(e) {
	if (e.length > n7) return X5;
	var t = e.replace(/\s+/g, "");
	return t = t7(t), t = $5(t), t;
}
function i7(e) {
	try {
		return r7(e);
	} catch {
		return X5;
	}
}
function a7(e) {
	var t = i7(e.slice(5, -1));
	return t === X5 ? "" : t;
}
// node_modules/recharts/es6/theme/cssStylesToSvgStyles.js
function o7(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function s7(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? o7(Object(n), !0).forEach(function(t) {
			c7(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : o7(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function c7(e, t, n) {
	return (t = l7(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function l7(e) {
	var t = u7(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function u7(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function d7(e) {
	return e.fill != null || e.color == null ? e : s7(s7({}, e), {}, { fill: e.color });
}
// node_modules/recharts/es6/zIndex/labelBackgroundZIndex.js
var f7 = /*#__PURE__*/ (0, S.createContext)(void 0), p7 = f7.Provider;
function m7() {
	return (0, S.useContext)(f7);
}
var h7 = lh.label - lh.labelBackground;
function g7(e, t) {
	var n = typeof t == "object" ? t.zIndex : void 0;
	if (e == null || e === 0) return n;
	var r = n ?? e - h7;
	return r === 0 ? -1 : r;
}
// node_modules/recharts/es6/component/Text.js
var _7 = [
	"x",
	"y",
	"lineHeight",
	"capHeight",
	"scaleToFit",
	"textAnchor",
	"verticalAnchor",
	"style",
	"textPath",
	"background",
	"halo"
], v7 = [
	"angle",
	"dx",
	"dy",
	"className",
	"breakAll"
], y7 = ["startOffset"], b7 = ["padding", "className"], x7 = [
	"fillOpacity",
	"stroke",
	"strokeOpacity",
	"strokeWidth"
];
function S7() {
	return S7 = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, S7.apply(null, arguments);
}
function C7(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function w7(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? C7(Object(n), !0).forEach(function(t) {
			T7(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : C7(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function T7(e, t, n) {
	return (t = E7(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function E7(e) {
	var t = D7(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function D7(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function O7(e, t) {
	if (e == null) return {};
	var n, r, i = k7(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function k7(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function A7(e, t) {
	return F7(e) || P7(e, t) || M7(e, t) || j7();
}
function j7() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function M7(e, t) {
	if (e) {
		if (typeof e == "string") return N7(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? N7(e, t) : void 0;
	}
}
function N7(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function P7(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function F7(e) {
	if (Array.isArray(e)) return e;
}
var I7 = /[ \f\n\r\t\v\u2028\u2029]+/, L7, R7 = () => {
	var e = typeof Intl > "u" ? void 0 : Intl.Segmenter;
	return typeof e == "function" ? (L7 === void 0 && (L7 = new e(void 0, { granularity: "grapheme" })), L7) : null;
}, z7 = (e) => {
	var t = R7();
	return t == null ? Array.from(e) : Array.from(t.segment(e), (e) => e.segment);
}, B7 = (e) => {
	var t = e.children, n = e.breakAll, r = e.style;
	try {
		var i = [];
		return Oe(t) || (i = n ? z7(t.toString()) : t.toString().split(I7)), {
			wordsWithComputedWidth: i.map((e) => ({
				word: e,
				width: M5(e, r).width
			})),
			spaceWidth: n ? 0 : M5("\xA0", r).width
		};
	} catch {
		return null;
	}
};
function V7(e) {
	return e === "start" || e === "middle" || e === "end" || e === "inherit";
}
function H7(e) {
	return Oe(e) || typeof e == "string" || typeof e == "number" || typeof e == "boolean";
}
var U7 = (e, t, n, r) => e.reduce((e, i) => {
	var a = i.word, o = i.width, s = e[e.length - 1];
	if (s && o != null && (t == null || r || s.width + o + n < Number(t))) s.words.push(a), s.width += o + n;
	else {
		var c = {
			words: [a],
			width: o
		};
		e.push(c);
	}
	return e;
}, []), W7 = (e) => e.reduce((e, t) => e.width > t.width ? e : t), G7 = "…", K7 = (e, t, n, r, i, a, o, s) => {
	var c = B7({
		breakAll: n,
		style: r,
		children: e.slice(0, t).join("") + G7
	});
	if (!c) return [!1, []];
	var l = U7(c.wordsWithComputedWidth, a, o, s);
	return [l.length > i || W7(l).width > Number(a), l];
}, q7 = (e, t, n, r, i) => {
	var a = e.maxLines, o = e.children, s = e.style, c = e.breakAll, l = L(a), u = U7(t, r, n, i);
	if (!l || i || u.length === 0 || !(u.length > a || W7(u).width > Number(r))) return u;
	for (var d = z7(String(o)), f = 0, p = d.length - 1, m; f <= p;) {
		var h = Math.floor((f + p) / 2), g = A7(K7(d, h, c, s, a, r, n, i), 2), _ = g[0], v = g[1];
		_ ? p = h - 1 : (m = v, f = h + 1);
	}
	return m || u;
}, J7 = (e) => [{
	words: Oe(e) ? [] : e.toString().split(I7),
	width: void 0
}], Y7 = (e) => {
	var t = e.width, n = e.scaleToFit, r = e.children, i = e.style, a = e.breakAll, o = e.maxLines;
	if ((t || n) && !Dd.isSsr) {
		var s, c, l = B7({
			breakAll: a,
			children: r,
			style: i
		});
		if (l) {
			var u = l.wordsWithComputedWidth, d = l.spaceWidth;
			s = u, c = d;
		} else return J7(r);
		return q7({
			breakAll: a,
			children: r,
			maxLines: o,
			style: i
		}, s, c, t, !!n);
	}
	return J7(r);
}, X7 = { fill: "#808080" }, Z7 = { fill: "#fff" }, Q7 = {
	x: 4,
	y: 2
}, $7 = 4;
function e9(e) {
	var t = Pn(e);
	return typeof t == "string" ? { fill: t } : void 0;
}
var t9 = { stroke: "#fff" }, n9 = 3, r9 = "round";
function i9(e) {
	var t = Pn(e);
	return typeof t == "string" ? { stroke: t } : void 0;
}
function a9(e) {
	return L(e) ? {
		x: e,
		y: e
	} : {
		x: e?.x ?? Q7.x,
		y: e?.y ?? Q7.y
	};
}
function o9(e, t) {
	if (e.width <= 0 || e.height <= 0) return null;
	var n = a9(t), r = n.x, i = n.y;
	return {
		x: e.x - r,
		y: e.y - i,
		width: e.width + 2 * r,
		height: e.height + 2 * i
	};
}
function s9(e, t, n) {
	var r = e.pathLength, i = e.textLength, a = e.textHeight, o = e.startOffset;
	if (r <= 0 || i <= 0 || a <= 0) return null;
	var s = a9(t), c = s.x, l = s.y, u = 0;
	n === "middle" ? u = i / 2 : n === "end" && (u = i);
	var d = o - u - c, f = o - u + i + c, p = Math.max(0, Math.min(r, d)), m = Math.max(0, Math.min(r, f));
	return m <= p ? null : {
		start: p,
		length: m - p,
		strokeWidth: a + 2 * l
	};
}
function c9(e, t) {
	return e != null && e.x === t.x && e.y === t.y && e.width === t.width && e.height === t.height;
}
function l9(e, t) {
	return e != null && e.pathLength === t.pathLength && e.textLength === t.textLength && e.textHeight === t.textHeight && e.startOffset === t.startOffset;
}
function u9(e, t, n) {
	var r = e.startOffset?.baseVal.value;
	if (K(r)) return r;
	if (L(t)) return t;
	if (typeof t == "string") {
		var i = Number.parseFloat(t);
		if (Number.isFinite(i)) return t.trim().endsWith("%") ? i / 100 * n : i;
	}
	return 0;
}
function d9(e, t) {
	var n = Number.parseFloat(window.getComputedStyle(e).fontSize);
	return Number.isFinite(n) && n > 0 ? n : t.getBBox().height;
}
function f9(e) {
	if (e == null) return 1;
	var t = L(e) ? e : Number.parseFloat(e);
	return Number.isFinite(t) ? Math.max(0, t) : 1;
}
function p9(e) {
	if (e === !0) return {};
	if (e != null && e !== !1) return e;
}
function m9(e) {
	if (e === !0) return {};
	if (e != null && e !== !1) return e;
}
var h9 = {
	angle: 0,
	breakAll: !1,
	capHeight: "0.71em",
	lineHeight: "1em",
	scaleToFit: !1,
	textAnchor: "start",
	verticalAnchor: "end",
	x: 0,
	y: 0
}, g9 = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = Or((e) => e.typography, { fill: e.fill }, X7), r = Er(e, h9), i = An(), a = r.x, o = r.y, s = r.lineHeight, c = r.capHeight, l = r.scaleToFit, u = r.textAnchor, d = r.verticalAnchor, f = r.style, p = r.textPath, m = r.background, h = r.halo, g = O7(r, _7), _ = g.angle, v = g.dx, b = g.dy, x = g.className, C = g.breakAll, w = O7(g, v7), T = w.startOffset, E = O7(w, y7), D = w.width, k = Number(a) + (L(v) ? v : 0), A = Number(o) + (L(b) ? b : 0), j = (0, S.useMemo)(() => d7(w7(w7({}, n), f)), [f, n]), M = (0, S.useMemo)(() => Y7({
		breakAll: g.breakAll,
		children: g.children,
		maxLines: g.maxLines,
		scaleToFit: l,
		style: j,
		width: g.width
	}), [
		g.breakAll,
		g.children,
		g.maxLines,
		l,
		j,
		g.width
	]), N = (0, S.useMemo)(() => {
		var e = [], t = M[0];
		if (l && t != null) {
			var n = t.width;
			e.push(`scale(${L(D) && L(n) ? D / n : 1})`);
		}
		return _ && p == null && e.push(`rotate(${_}, ${k}, ${A})`), e;
	}, [
		l,
		M,
		D,
		_,
		k,
		A,
		p
	]), ee = (0, S.useMemo)(() => {
		var e = _ && p != null ? `rotate(${_}deg)` : void 0;
		return w7(w7({}, e == null ? {} : {
			transform: e,
			transformOrigin: "center",
			transformBox: "fill-box"
		}), j);
	}, [
		j,
		_,
		p
	]), P = m9(h), te = Or(i9, { stroke: P?.stroke }, t9), ne = P == null ? void 0 : {
		stroke: te.stroke,
		strokeWidth: P.strokeWidth ?? n9,
		strokeLinejoin: P.strokeLinejoin ?? r9,
		strokeOpacity: P.strokeOpacity,
		paintOrder: "stroke fill"
	}, re = p9(m), ie = Or(e9, { fill: re?.fill }, Z7), ae = m7(), oe = ae == null ? void 0 : g7(ae, m), se = (0, S.useRef)(null), ce = (0, S.useRef)(null), le = (0, S.useRef)(null), ue = (0, S.useCallback)((e) => {
		se.current = e, typeof t == "function" ? t(e) : t != null && (t.current = e);
	}, [t]), de = A7((0, S.useState)(null), 2), fe = de[0], pe = de[1], me = A7((0, S.useState)(null), 2), he = me[0], F = me[1], I = re != null;
	if ((0, S.useLayoutEffect)(() => {
		var e = se.current;
		if (I && e != null && typeof e.getBBox == "function") try {
			if (p != null) {
				var t = ce.current, n = le.current;
				if (t == null || n == null || typeof t.getComputedTextLength != "function" || typeof n.getTotalLength != "function") return;
				var r = n.getTotalLength(), i = {
					pathLength: r,
					textLength: t.getComputedTextLength(),
					textHeight: d9(t, e),
					startOffset: u9(t, T, r)
				};
				l9(he, i) || F(i);
				return;
			}
			var a = e.getBBox(), o = {
				x: a.x,
				y: a.y,
				width: a.width,
				height: a.height
			};
			c9(fe, o) || pe(o);
		} catch {}
	}), !xe(a) || !xe(o) || M.length === 0 || !K(k) || !K(A)) return null;
	var ge;
	switch (d) {
		case "start":
			ge = a7(`calc(${c})`);
			break;
		case "middle":
			ge = a7(`calc(${(M.length - 1) / 2} * -${s} + (${c} / 2))`);
			break;
		default: ge = a7(`calc(${M.length - 1} * -${s})`);
	}
	var _e = N.length > 0 ? N.join(" ") : void 0, ve = /*#__PURE__*/ S.createElement("text", S7({ transform: _e }, O(E), ne, {
		style: ee,
		ref: ue,
		x: k,
		y: A,
		className: y("recharts-text", x),
		textAnchor: u
	}), p == null ? M.map((e, t) => {
		var n = e.words.join(C ? "" : " ");
		return /*#__PURE__*/ S.createElement("tspan", {
			x: k,
			dy: t === 0 ? ge : s,
			key: `${n}-${t}`
		}, n);
	}) : /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement("defs", null, /*#__PURE__*/ S.createElement("path", {
		ref: le,
		id: i,
		d: p
	})), /*#__PURE__*/ S.createElement("textPath", {
		ref: ce,
		xlinkHref: `#${i}`,
		startOffset: T
	}, g.children)));
	if (re == null) return ve;
	var ye = re.padding, be = re.className, Se = O7(re, b7), Ce = (e) => oe == null ? e : /*#__PURE__*/ S.createElement(Sx, { zIndex: oe }, e);
	if (p != null) {
		var we = Se.fillOpacity, Te = Se.stroke, Ee = Se.strokeOpacity, De = Se.strokeWidth, Oe = O7(Se, x7), ke = he == null ? null : s9(he, ye, u), Ae = f9(De), je = Te != null && Te !== "none" && Ae > 0, Me = ke != null && he != null && /*#__PURE__*/ S.createElement(S.Fragment, null, je && /*#__PURE__*/ S.createElement("path", S7({}, O(Oe), {
			pointerEvents: Oe.pointerEvents ?? ee.pointerEvents ?? g.pointerEvents,
			d: p,
			fill: "none",
			stroke: Te,
			strokeOpacity: Ee,
			strokeWidth: ke.strokeWidth + 2 * Ae,
			strokeLinecap: "round",
			strokeDasharray: `${ke.length}px ${he.pathLength}px`,
			strokeDashoffset: `${-ke.start}px`,
			className: y("recharts-text-background", "recharts-text-path-background-outline", be)
		})), /*#__PURE__*/ S.createElement("path", S7({}, O(Oe), {
			pointerEvents: Oe.pointerEvents ?? ee.pointerEvents ?? g.pointerEvents,
			d: p,
			fill: "none",
			stroke: ie.fill,
			strokeOpacity: we,
			strokeWidth: ke.strokeWidth,
			strokeLinecap: "round",
			strokeDasharray: `${ke.length}px ${he.pathLength}px`,
			strokeDashoffset: `${-ke.start}px`,
			className: y("recharts-text-background", "recharts-text-path-background", be)
		})));
		return /*#__PURE__*/ S.createElement("g", { className: "recharts-text-with-background" }, Ce(Me), ve);
	}
	var Ne = fe == null ? null : o9(fe, ye), Pe = Ne != null && /*#__PURE__*/ S.createElement("rect", S7({ rx: $7 }, O(Se), {
		pointerEvents: Se.pointerEvents ?? ee.pointerEvents ?? g.pointerEvents,
		fill: ie.fill,
		className: y("recharts-text-background", be),
		transform: _e,
		x: Ne.x,
		y: Ne.y,
		width: Ne.width,
		height: Ne.height
	}));
	return /*#__PURE__*/ S.createElement("g", { className: "recharts-text-with-background" }, Ce(Pe), ve);
});
g9.displayName = "Text";
// node_modules/recharts/es6/polar/isOutsidePolarPosition.js
var _9 = [
	"outside",
	"end",
	"center",
	"centerTop",
	"centerBottom"
];
function v9(e) {
	return _9.some((t) => t === e);
}
// node_modules/recharts/es6/theme/labelTheme.js
var y9 = ["fill", "color"];
function b9(e, t) {
	if (e == null) return {};
	var n, r, i = x9(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function x9(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function S9(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function C9(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? S9(Object(n), !0).forEach(function(t) {
			w9(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : S9(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function w9(e, t, n) {
	return (t = T9(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function T9(e) {
	var t = E9(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function E9(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function D9(e, t) {
	if (e === !1) return !1;
	if (e == null) return t;
	var n = typeof t == "object" ? t : void 0;
	return e === !0 ? n ?? !0 : n == null ? e : C9(C9({}, n), e);
}
function O9(e) {
	if (e == null) return {
		fill: void 0,
		style: void 0
	};
	var t = e.fill, n = e.color, r = b9(e, y9), i = t ?? n;
	return {
		fill: typeof i == "string" ? i : void 0,
		style: r
	};
}
function k9(e, t, n) {
	var r = O9(e?.style), i = r.fill, a = r.style;
	return {
		fill: t.fill ?? i ?? n,
		style: a == null ? t.style : C9(C9({}, a), t.style),
		background: D9(t.background, e?.background)
	};
}
function A9(e) {
	return e != null && e !== "none" && e !== "transparent";
}
var j9 = /*#__PURE__*/ (0, S.createContext)(void 0), M9 = j9.Provider;
function N9() {
	return (0, S.useContext)(j9);
}
function P9(e) {
	return (0, S.useMemo)(() => ({
		hasFilledShapes: !1,
		getShapeColors: () => ({ stroke: e })
	}), [e]);
}
function F9(e) {
	var t = e.position, n = e.isPolar, r = e.hasFilledShapes, i = e.shapeColors, a = e.pageBackground, o = e.hasOwnBackground;
	if (!(typeof t == "object" && t)) {
		var s = i.fill, c = i.stroke, l = n ? v9(t) : Be(t);
		return r && A9(s) && !l && !o ? a : A9(s) ? s : A9(c) ? c : void 0;
	}
}
var I9 = /*#__PURE__*/ (0, S.createContext)(!1), L9 = I9.Provider;
function R9() {
	var e = Nn();
	if (!(0, S.useContext)(I9)) return e?.label;
}
var z9 = /*#__PURE__*/ (0, S.createContext)(void 0), B9 = z9.Provider;
function V9() {
	return (0, S.useContext)(z9);
}
function H9(e) {
	var t = Nn(), n = t == null ? void 0 : e(t)?.label;
	return (0, S.useMemo)(() => n == null ? void 0 : () => n, [n]);
}
// node_modules/recharts/es6/component/Label.js
var U9 = ["textAnchor", "startOffset"], W9 = [
	"labelRef",
	"background",
	"halo"
], G9 = ["content"];
function K9(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function q9(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? K9(Object(n), !0).forEach(function(t) {
			J9(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : K9(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function J9(e, t, n) {
	return (t = Y9(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Y9(e) {
	var t = X9(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function X9(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function Z9() {
	return Z9 = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, Z9.apply(null, arguments);
}
function Q9(e, t) {
	if (e == null) return {};
	var n, r, i = $9(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function $9(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var eS = /*#__PURE__*/ (0, S.createContext)(null), tS = (e) => {
	var t = e.x, n = e.y, r = e.upperWidth, i = e.lowerWidth, a = e.width, o = e.height, s = e.children, c = (0, S.useMemo)(() => ({
		x: t,
		y: n,
		upperWidth: r,
		lowerWidth: i,
		width: a,
		height: o
	}), [
		t,
		n,
		r,
		i,
		a,
		o
	]);
	return /*#__PURE__*/ S.createElement(eS.Provider, { value: c }, s);
}, nS = () => {
	var e = (0, S.useContext)(eS), t = bu();
	return e || (t ? Me(t) : void 0);
}, rS = /*#__PURE__*/ (0, S.createContext)(null), iS = () => {
	var e = (0, S.useContext)(rS), t = B(kh);
	return e || t;
}, aS = (e) => {
	var t = e.value, n = e.formatter, r = Oe(e.children) ? t : e.children;
	return typeof n == "function" ? n(r) : r;
}, oS = (e) => e != null && typeof e == "function", sS = (e, t) => ve(t - e) * Math.min(Math.abs(t - e), 360), cS = (e, t, n, r, i, a) => {
	var o = e.offset, s = e.className, c = e.background, l = i.cx, u = i.cy, d = i.innerRadius, f = i.outerRadius, p = i.startAngle, m = i.endAngle, h = i.clockWise, g = (d + f) / 2, _ = sS(p, m), v = _ >= 0 ? 1 : -1, b, x;
	switch (t) {
		case "insideStart":
			b = p + v * o, x = h;
			break;
		case "insideEnd":
			b = m - v * o, x = !h;
			break;
		case "end":
			b = m + v * o, x = h;
			break;
		default: throw Error(`Unsupported position ${t}`);
	}
	x = _ <= 0 ? x : !x;
	var C = c != null && c !== !1 ? a9(typeof c == "object" ? c.padding : void 0).x : 0, w = x ? 1 : -1, T = r.textAnchor, E = r.startOffset, D = Q9(r, U9), O = E == null || L(E) ? C : 0, k = g > 0 ? O / g * (180 / Math.PI) : 0, A = b - w * k, j = Gp(l, u, g, A), M = Gp(l, u, g, A + w * 359), N = `M${j.x},${j.y}
    A${g},${g},0,1,${+!x},
    ${M.x},${M.y}`, ee = L(E) ? E + O : E ?? (O || void 0);
	return /*#__PURE__*/ S.createElement(g9, Z9({}, D, {
		dominantBaseline: "central",
		className: y("recharts-radial-bar-label", s),
		textAnchor: V7(T) ? T : void 0,
		textPath: N,
		startOffset: ee,
		background: c,
		halo: a
	}), n);
}, lS = (e, t, n) => {
	var r = e.cx, i = e.cy, a = e.innerRadius, o = e.outerRadius, s = (e.startAngle + e.endAngle) / 2;
	if (n === "outside") {
		var c = Gp(r, i, o + t, s), l = c.x;
		return {
			x: l,
			y: c.y,
			textAnchor: l >= r ? "start" : "end",
			verticalAnchor: "middle"
		};
	}
	if (n === "center") return {
		x: r,
		y: i,
		textAnchor: "middle",
		verticalAnchor: "middle"
	};
	if (n === "centerTop") return {
		x: r,
		y: i,
		textAnchor: "middle",
		verticalAnchor: "start"
	};
	if (n === "centerBottom") return {
		x: r,
		y: i,
		textAnchor: "middle",
		verticalAnchor: "end"
	};
	var u = Gp(r, i, (a + o) / 2, s);
	return {
		x: u.x,
		y: u.y,
		textAnchor: "middle",
		verticalAnchor: "middle"
	};
}, uS = (e) => e != null && "cx" in e && L(e.cx), dS = {
	angle: 0,
	offset: 5,
	zIndex: lh.label,
	position: "middle",
	textBreakAll: !1
};
function fS(e) {
	if (!uS(e)) return e;
	var t = e.cx, n = e.cy, r = e.outerRadius, i = r * 2;
	return {
		x: t - r,
		y: n - r,
		width: i,
		upperWidth: i,
		lowerWidth: i,
		height: i
	};
}
function pS(e) {
	var t = R9(), n = Er(t == null ? e : q9(q9({}, e), k9(t, e)), dS), r = n.viewBox, i = n.parentViewBox, a = n.position, o = n.value, s = n.children, c = n.content, l = n.className, u = l === void 0 ? "" : l, d = n.textBreakAll, f = n.labelRef, p = iS(), m = (0, S.useContext)(rS), h = nS(), g = m7(), _ = n.zIndex === 0 ? g ?? n.zIndex : n.zIndex, v = g7(_, n.background), b = r == null ? a === "center" ? m ?? h : p ?? h : uS(r) ? r : Me(r), x, C, w = fS(b);
	if (!b || Oe(o) && Oe(s) && !/*#__PURE__*/ (0, S.isValidElement)(c) && typeof c != "function") return null;
	var T = uS(b) && (a === "insideStart" || a === "insideEnd" || a === "end");
	if (uS(b)) T || (C = lS(b, n.offset, n.position));
	else if (w) {
		var E = Re({
			viewBox: w,
			position: a,
			offset: n.offset,
			parentViewBox: uS(i) ? void 0 : i,
			clamp: !0
		});
		C = q9(q9({
			x: E.x,
			y: E.y,
			textAnchor: E.horizontalAnchor,
			verticalAnchor: E.verticalAnchor
		}, E.width === void 0 ? {} : { width: E.width }), E.height === void 0 ? {} : { height: E.height });
	}
	var D = q9(q9(q9(q9({}, C?.x === void 0 ? {} : { x: C.x }), C?.y === void 0 ? {} : { y: C.y }), n), {}, { viewBox: b });
	if (/*#__PURE__*/ (0, S.isValidElement)(c)) {
		D.labelRef, D.background, D.halo;
		var k = Q9(D, W9);
		return /*#__PURE__*/ (0, S.cloneElement)(c, k);
	}
	if (typeof c == "function") {
		D.content;
		var A = Q9(D, G9);
		if (x = /*#__PURE__*/ (0, S.createElement)(c, A), /*#__PURE__*/ (0, S.isValidElement)(x)) return x;
	} else x = aS(n);
	var j = O(n);
	return T && uS(b) ? cS(n, a, x, j, b, n.halo) : C == null ? null : /*#__PURE__*/ S.createElement(S.Fragment, null, n.background && /*#__PURE__*/ S.createElement(Sx, { zIndex: v }), /*#__PURE__*/ S.createElement(Sx, { zIndex: n.zIndex }, /*#__PURE__*/ S.createElement(p7, { value: _ }, /*#__PURE__*/ S.createElement(g9, Z9({
		ref: f,
		className: y("recharts-label", u)
	}, j, C, {
		textAnchor: V7(j.textAnchor) ? j.textAnchor : C.textAnchor,
		breakAll: d,
		background: n.background,
		halo: n.halo
	}), x))));
}
pS.displayName = "Label";
var mS = (e, t, n) => {
	if (!e && e !== 0) return null;
	var r = {
		viewBox: t,
		labelRef: n
	};
	return e === !0 ? /*#__PURE__*/ S.createElement(pS, Z9({ key: "label-implicit" }, r)) : xe(e) ? /*#__PURE__*/ S.createElement(pS, Z9({
		key: "label-implicit",
		value: e
	}, r)) : /*#__PURE__*/ (0, S.isValidElement)(e) ? e.type === pS ? /*#__PURE__*/ (0, S.cloneElement)(e, q9({ key: "label-implicit" }, r)) : /*#__PURE__*/ S.createElement(pS, Z9({
		key: "label-implicit",
		content: e
	}, r)) : oS(e) ? /*#__PURE__*/ S.createElement(pS, Z9({
		key: "label-implicit",
		content: e
	}, r)) : e && typeof e == "object" ? /*#__PURE__*/ S.createElement(pS, Z9({}, e, { key: "label-implicit" }, r)) : null;
};
function hS(e) {
	var t = e.label, n = e.labelRef;
	return mS(t, nS(), n) || null;
}
// node_modules/recharts/es6/cartesian/GraphicalItemClipPath.js
function gS(e, t) {
	var n = B((t) => h4(t, e)), r = B((e) => v4(e, t)), i = B((e) => !xg(e.zoom.x)) ?? !1, a = B((e) => !xg(e.zoom.y)) ?? !1, o = (n?.allowDataOverflow ?? p4.allowDataOverflow) || i, s = (r?.allowDataOverflow ?? g4.allowDataOverflow) || a;
	return {
		needClip: o || s,
		needClipX: o,
		needClipY: s
	};
}
function _S(e, t) {
	var n = q8(), r = gS(e, t), i = r.needClipX, a = r.needClipY, o = r.needClip, s = B((t) => U3(t, e, !1)), c = B((e) => W3(e, t, !1));
	if (o && n) {
		var l = n.x, u = n.y, d = n.width, f = n.height;
		return {
			x: i && s ? Math.min(s[0], s[1]) : l - d / 2,
			y: a && c ? Math.min(c[0], c[1]) : u - f / 2,
			width: i && s ? Math.abs(s[1] - s[0]) : d * 2,
			height: a && c ? Math.abs(c[1] - c[0]) : f * 2,
			isXClipped: i && s != null,
			isYClipped: a && c != null
		};
	}
}
function vS(e) {
	var t = e.xAxisId, n = e.yAxisId, r = e.clipPathId, i = _S(t, n);
	return i == null ? null : /*#__PURE__*/ S.createElement("clipPath", { id: `clipPath-${r}` }, /*#__PURE__*/ S.createElement("rect", {
		x: i.x,
		y: i.y,
		width: i.width,
		height: i.height
	}));
}
// node_modules/recharts/es6/component/LabelList.js
var yS = ["valueAccessor"], bS = [
	"dataKey",
	"clockWise",
	"id",
	"textBreakAll",
	"zIndex"
];
function xS() {
	return xS = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, xS.apply(null, arguments);
}
function SS(e, t) {
	if (e == null) return {};
	var n, r, i = CS(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function CS(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var wS = (e) => {
	var t = Array.isArray(e.value) ? e.value[e.value.length - 1] : e.value;
	if (H7(t)) return t;
}, TS = /*#__PURE__*/ (0, S.createContext)(void 0), ES = TS.Provider, DS = /*#__PURE__*/ (0, S.createContext)(void 0);
DS.Provider;
var OS = /*#__PURE__*/ (0, S.createContext)(void 0);
function kS(e) {
	var t = e.xAxisId, n = e.yAxisId, r = e.children, i = _S(t, n);
	return /*#__PURE__*/ S.createElement(OS.Provider, { value: i }, r);
}
function AS(e, t, n, r) {
	var i = n + r;
	return t === 0 ? e >= n && e <= i : Math.max(e, e + t) > n && Math.min(e, e + t) < i;
}
function jS(e, t) {
	return e == null || t == null ? !1 : t.isXClipped && !AS(e.x, e.width, t.x, t.width) || t.isYClipped && !AS(e.y, e.height, t.y, t.height);
}
function MS() {
	var e = (0, S.useContext)(TS);
	return typeof e == "function" ? e() : e;
}
function NS() {
	return (0, S.useContext)(DS);
}
function PS(e) {
	var t = e.valueAccessor, n = t === void 0 ? wS : t, r = SS(e, yS), i = r.dataKey;
	r.clockWise;
	var a = r.id, o = r.textBreakAll, s = r.zIndex, c = SS(r, bS), l = MS(), u = NS(), d = (0, S.useContext)(OS), f = V9(), p = Nn(), m = N9(), h = p == null ? void 0 : m, g = Pn(p), _ = l || u, v = s ?? lh.label, y = g7(v, c.background);
	return !_ || !_.length ? null : /*#__PURE__*/ S.createElement(S.Fragment, null, c.background && /*#__PURE__*/ S.createElement(Sx, { zIndex: y }), /*#__PURE__*/ S.createElement(Sx, { zIndex: v }, /*#__PURE__*/ S.createElement(L9, { value: !0 }, /*#__PURE__*/ S.createElement(p7, { value: v }, /*#__PURE__*/ S.createElement(ie, { className: "recharts-label-list" }, _.map((e, t) => {
		if (jS(l?.[t], d)) return null;
		var s = e.originalDataIndex ?? t, u = Oe(i) ? n(e, s) : rl(e.payload, i), p = Oe(a) ? {} : { id: `${a}-${s}` }, m = f?.(t), _ = D9(r.background, m?.background), v = k9(m, r, h == null ? e.fill : F9({
			position: c.position,
			isPolar: uS(e.viewBox),
			hasFilledShapes: h.hasFilledShapes,
			shapeColors: h.getShapeColors?.call(h, t) ?? { fill: e.fill },
			pageBackground: g,
			hasOwnBackground: !!_ || !!c.halo
		}));
		return /*#__PURE__*/ S.createElement(pS, xS({ key: `label-${s}` }, O(e), c, p, {
			fill: v.fill,
			style: v.style,
			background: v.background,
			parentViewBox: e.parentViewBox,
			value: u,
			textBreakAll: o,
			viewBox: e.viewBox,
			index: s,
			zIndex: 0
		}));
	}))))));
}
PS.displayName = "LabelList";
function FS(e) {
	return typeof e == "object" && !!e && !/*#__PURE__*/ S.isValidElement(e);
}
function IS(e) {
	var t = e.label, n = e.pointerEvents;
	return t ? t === !0 ? /*#__PURE__*/ S.createElement(PS, {
		key: "labelList-implicit",
		pointerEvents: n
	}) : /*#__PURE__*/ S.isValidElement(t) || oS(t) ? /*#__PURE__*/ S.createElement(PS, {
		key: "labelList-implicit",
		content: t,
		pointerEvents: n
	}) : FS(t) ? /*#__PURE__*/ S.createElement(PS, xS({ key: "labelList-implicit" }, t, {
		type: String(t.type),
		pointerEvents: t.pointerEvents ?? n
	})) : null : null;
}
// node_modules/recharts/es6/shape/Dot.js
function LS() {
	return LS = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, LS.apply(null, arguments);
}
var RS = (e) => {
	var t = e.cx, n = e.cy, r = e.r, i = y("recharts-dot", e.className);
	return L(t) && L(n) && L(r) ? /*#__PURE__*/ S.createElement("circle", LS({}, E(e), vr(e), {
		className: i,
		cx: t,
		cy: n,
		r
	})) : null;
}, zS = (e) => {
	var t = e.fill;
	return typeof t == "object" && t ? /*#__PURE__*/ S.createElement($n, {
		fill: t,
		bounds: Qn(2 * Number(e.r), 2 * Number(e.r))
	}, (t) => /*#__PURE__*/ S.createElement(RS, LS({}, e, { fill: t }))) : /*#__PURE__*/ S.createElement(RS, LS({}, e, { fill: t }));
}, BS = Ks({
	name: "polarAxis",
	initialState: {
		radiusAxis: {},
		angleAxis: {}
	},
	reducers: {
		addRadiusAxis(e, t) {
			e.radiusAxis[t.payload.id] = G(t.payload);
		},
		removeRadiusAxis(e, t) {
			delete e.radiusAxis[t.payload.id];
		},
		addAngleAxis(e, t) {
			e.angleAxis[t.payload.id] = G(t.payload);
		},
		removeAngleAxis(e, t) {
			delete e.angleAxis[t.payload.id];
		}
	}
}), VS = BS.actions;
VS.addRadiusAxis, VS.removeRadiusAxis, VS.addAngleAxis, VS.removeAngleAxis;
var HS = BS.reducer;
// node_modules/recharts/es6/util/getClassNameFromUnknown.js
function US(e) {
	return e && typeof e == "object" && "className" in e && typeof e.className == "string" ? e.className : "";
}
// node_modules/recharts/es6/util/ReactUtils.js
var WS = (e) => e && typeof e == "object" && "clipDot" in e ? !!e.clipDot : !0;
// node_modules/recharts/es6/util/ActiveShapeUtils.js
function GS(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function KS(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? GS(Object(n), !0).forEach(function(t) {
			qS(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : GS(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function qS(e, t, n) {
	return (t = JS(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function JS(e) {
	var t = YS(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function YS(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function XS(e, t) {
	return KS(KS({}, t), e);
}
function ZS(e) {
	return /*#__PURE__*/ (0, S.isValidElement)(e) ? e.props : e;
}
function QS(e, t) {
	return /*#__PURE__*/ (0, S.cloneElement)(e, XS(ZS(e), t));
}
function $S(e) {
	if ("index" in e) {
		var t = e.index;
		return typeof t == "number" || typeof t == "string" ? t : void 0;
	}
}
function eC(e) {
	return "isActive" in e && e.isActive === !0;
}
function tC(e) {
	var t = e.option, n = e.DefaultShape, r = e.shapeProps, i = e.activeClassName, a = i === void 0 ? "recharts-active-shape" : i, o = e.inActiveClassName, s = o === void 0 ? "recharts-shape" : o, c = $S(r), l = /*#__PURE__*/ (0, S.isValidElement)(t) ? QS(t, r) : t === n ? /*#__PURE__*/ S.createElement(n, r) : typeof t == "function" ? t(r, c) : typeof t == "object" ? /*#__PURE__*/ S.createElement(n, XS(t, r)) : /*#__PURE__*/ S.createElement(n, r);
	return eC(r) ? /*#__PURE__*/ S.createElement(ie, { className: a }, l) : /*#__PURE__*/ S.createElement(ie, { className: s }, l);
}
// node_modules/recharts/es6/state/SetTooltipEntrySettings.js
function nC(e) {
	var t = e.tooltipEntrySettings, n = Ki(), r = Vl(), i = (0, S.useRef)(null);
	return (0, S.useLayoutEffect)(() => {
		r || (i.current === null ? n(j6(t)) : i.current !== t && n(M6({
			prev: i.current,
			next: t
		})), i.current = t);
	}, [
		t,
		n,
		r
	]), (0, S.useLayoutEffect)(() => () => {
		i.current &&= (n(N6(i.current)), null);
	}, [n]), null;
}
// node_modules/recharts/es6/state/SetLegendPayload.js
function rC(e) {
	var t = e.legendPayload, n = Ki(), r = Vl(), i = (0, S.useRef)(null);
	return (0, S.useLayoutEffect)(() => {
		r || (i.current === null ? n(Mu(t)) : i.current !== t && n(Nu({
			prev: i.current,
			next: t
		})), i.current = t);
	}, [
		n,
		r,
		t
	]), (0, S.useLayoutEffect)(() => () => {
		i.current &&= (n(Pu(i.current)), null);
	}, [n]), null;
}
// node_modules/recharts/es6/animation/matchBy.js
function iC(e, t) {
	return lC(e) || cC(e, t) || oC(e, t) || aC();
}
function aC() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function oC(e, t) {
	if (e) {
		if (typeof e == "string") return sC(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? sC(e, t) : void 0;
	}
}
function sC(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function cC(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function lC(e) {
	if (Array.isArray(e)) return e;
}
var uC = "index";
function dC(e, t) {
	var n = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : [], r = [];
	for (var i of n) r.push({
		status: "removed",
		prev: i
	});
	for (var a of t.entries()) {
		var o = iC(a, 2), s = o[0], c = o[1], l = e[s];
		l == null ? r.push({
			status: "added",
			next: c
		}) : r.push({
			status: "matched",
			prev: l,
			next: c
		});
	}
	return r;
}
function fC(e, t) {
	var n = e.length / t.length;
	return dC(t.map((t, r) => e[Math.floor(r * n)]), t);
}
function pC(e, t) {
	return dC(t.map((t, n) => e[n]), t);
}
function mC(e, t) {
	for (var n = /* @__PURE__ */ new Map(), r = 0; r < e.length; r++) {
		var i = e[r];
		if (i != null) {
			var a = t(i, r);
			a != null && !n.has(a) && n.set(a, i);
		}
	}
	return n;
}
function hC(e, t, n) {
	var r = mC(e, n), i = /* @__PURE__ */ new Set(), a = t.map((e, t) => {
		var a = n(e, t);
		if (a != null) {
			var o = r.get(a);
			if (o !== void 0) return i.add(a), o;
		}
	}), o = [];
	for (var s of r) {
		var c = iC(s, 2), l = c[0], u = c[1];
		i.has(l) || o.push(u);
	}
	return dC(a, t, o);
}
function gC(e, t, n) {
	return t == null ? null : e == null ? t.map((e) => ({
		status: "added",
		next: e
	})) : n === "index" ? fC(e, t) : n === "append" ? pC(e, t) : hC(e, t, n);
}
// node_modules/recharts/es6/animation/useAnimationStartSnapshot.js
function _C(e, t) {
	var n = (0, S.useRef)(e), r = (0, S.useRef)(t.current), i = (0, S.useRef)(!0);
	n.current !== e && (n.current = e, r.current = t.current, i.current = !1);
	var a = (0, S.useCallback)(function(e, n) {
		var a = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : !0;
		n === 0 ? i.current = !0 : (n === 1 && (r.current = e), n > 0 && i.current && a && (t.current = e));
	}, [t]);
	return {
		startValue: r.current,
		syncStepValue: a
	};
}
// node_modules/recharts/es6/animation/AnimatedItems.js
function vC(e, t) {
	return CC(e) || SC(e, t) || bC(e, t) || yC();
}
function yC() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function bC(e, t) {
	if (e) {
		if (typeof e == "string") return xC(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? xC(e, t) : void 0;
	}
}
function xC(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function SC(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function CC(e) {
	if (Array.isArray(e)) return e;
}
function wC(e, t) {
	var n = vC((0, S.useState)(!1), 2), r = n[0], i = n[1];
	return {
		isAnimating: r,
		handleAnimationStart: (0, S.useCallback)(() => {
			typeof e == "function" && e(), i(!0);
		}, [e]),
		handleAnimationEnd: (0, S.useCallback)(() => {
			typeof t == "function" && t(), i(!1);
		}, [t])
	};
}
function TC(e) {
	var t = e.animationInput, n = e.animationIdPrefix, r = e.items, i = e.previousItemsRef, a = e.isAnimationActive, o = e.animationBegin, s = e.animationDuration, c = e.animationEasing, l = e.onAnimationStart, u = e.onAnimationEnd, d = e.animationInterpolateFn, f = e.animationMatchBy, p = e.shouldUpdatePreviousRef, m = e.children, h = e.layout, g = ip(t, n), _ = _C(g, i), v = _.startValue ?? null, y = gC(v, r, f ?? uC);
	return /*#__PURE__*/ S.createElement(rp, {
		animationId: g,
		begin: o,
		duration: s,
		isActive: a,
		easing: c,
		onAnimationEnd: u,
		onAnimationStart: l,
		key: g
	}, (e) => {
		var t = v == null, n = r == null ? r : d(y, e, h), i = p ? p(e) : e > 0;
		return _.syncStepValue(n, e, i), n == null ? null : m(n, e, t);
	});
}
// node_modules/recharts/es6/context/RegisterGraphicalItemId.js
var EC = /*#__PURE__*/ (0, S.createContext)(void 0), DC = (e) => {
	var t = e.id, n = e.type, r = e.children, i = jn(`recharts-${n}`, t);
	return /*#__PURE__*/ S.createElement(EC.Provider, { value: i }, r(i));
}, OC = Ks({
	name: "graphicalItems",
	initialState: {
		cartesianItems: [],
		polarItems: []
	},
	reducers: {
		addCartesianGraphicalItem: {
			reducer(e, t) {
				e.cartesianItems.push(G(t.payload));
			},
			prepare: js()
		},
		replaceCartesianGraphicalItem: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next, a = _s(e).cartesianItems.indexOf(G(r));
				a > -1 && (e.cartesianItems[a] = G(i));
			},
			prepare: js()
		},
		removeCartesianGraphicalItem: {
			reducer(e, t) {
				var n = _s(e).cartesianItems.indexOf(G(t.payload));
				n > -1 && e.cartesianItems.splice(n, 1);
			},
			prepare: js()
		},
		addPolarGraphicalItem: {
			reducer(e, t) {
				e.polarItems.push(G(t.payload));
			},
			prepare: js()
		},
		removePolarGraphicalItem: {
			reducer(e, t) {
				var n = _s(e).polarItems.indexOf(G(t.payload));
				n > -1 && e.polarItems.splice(n, 1);
			},
			prepare: js()
		},
		replacePolarGraphicalItem: {
			reducer(e, t) {
				var n = t.payload, r = n.prev, i = n.next, a = _s(e).polarItems.indexOf(G(r));
				a > -1 && (e.polarItems[a] = G(i));
			},
			prepare: js()
		}
	}
}), kC = OC.actions, AC = kC.addCartesianGraphicalItem, jC = kC.replaceCartesianGraphicalItem, MC = kC.removeCartesianGraphicalItem;
kC.addPolarGraphicalItem, kC.removePolarGraphicalItem, kC.replacePolarGraphicalItem;
var NC = OC.reducer, PC = /*#__PURE__*/ (0, S.memo)((e) => {
	var t = Ki(), n = (0, S.useRef)(null);
	return (0, S.useLayoutEffect)(() => {
		n.current === null ? t(AC(e)) : n.current !== e && t(jC({
			prev: n.current,
			next: e
		})), n.current = e;
	}, [t, e]), (0, S.useLayoutEffect)(() => () => {
		n.current &&= (t(MC(n.current)), null);
	}, [t]), null;
}), FC = ["fill", "stroke"], IC = [
	"id",
	"ref",
	"key"
], LC = ["fill"];
function RC(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function zC(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? RC(Object(n), !0).forEach(function(t) {
			BC(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : RC(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function BC(e, t, n) {
	return (t = VC(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function VC(e) {
	var t = HC(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function HC(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function UC(e, t) {
	if (e == null) return {};
	var n, r, i = WC(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function WC(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function GC(e) {
	return typeof e != "object" || !e ? !1 : Yn(e).color != null || Reflect.get(e, "stroke") != null;
}
var KC = /* @__PURE__ */ new WeakMap();
function qC(e) {
	if (e != null) {
		var t = KC.get(e);
		if (t != null) return t;
		e.fill, e.stroke;
		var n = UC(e, FC);
		return KC.set(e, n), n;
	}
}
function JC(e) {
	var t = {};
	if (e == null) return t;
	var n = Yn(e).color;
	return n != null && (t.fill = n), e.fillOpacity != null && (t.fillOpacity = e.fillOpacity), e.stroke != null && (t.stroke = e.stroke), e.strokeOpacity != null && (t.strokeOpacity = e.strokeOpacity), e.strokeWidth != null && (t.strokeWidth = e.strokeWidth), e.strokeDasharray != null && (t.strokeDasharray = e.strokeDasharray), t;
}
function YC(e) {
	return {
		fill: e.fill,
		stroke: e.stroke
	};
}
function XC(e) {
	var t = Nn() != null, n = e.fill, r = e.stroke;
	return (0, S.useMemo)(() => t ? YC({
		fill: n,
		stroke: r
	}) : void 0, [
		t,
		n,
		r
	]);
}
function ZC(e, t) {
	if (t != null && GC(e)) return t;
}
function QC(e) {
	var t = D(e) ?? {};
	t.id, t.ref, t.key;
	var n = UC(t, IC);
	if (n.fill != null && typeof n.fill != "string") {
		n.fill;
		var r = UC(n, LC), i = Yn(e).color;
		return i == null ? r : zC(zC({}, r), {}, { fill: i });
	}
	return n;
}
// node_modules/recharts/es6/theme/activeStyles.js
function $C(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function ew(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? $C(Object(n), !0).forEach(function(t) {
			tw(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : $C(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function tw(e, t, n) {
	return (t = nw(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function nw(e) {
	var t = rw(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function rw(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function iw(e, t) {
	if (e == null || typeof t != "object" || !t) return e;
	var n = t.fillOpacity, r = t.strokeOpacity, i = t.strokeWidth, a = t.strokeDasharray, o = GC(t) ? qC(e) : e;
	if (n == null && r == null && i == null && a == null) return Object.keys(o).length > 0 ? o : void 0;
	var s = ew({}, o);
	return n != null && delete s.fillOpacity, r != null && delete s.strokeOpacity, i != null && delete s.strokeWidth, a != null && delete s.strokeDasharray, Object.keys(s).length > 0 ? s : void 0;
}
function aw(e, t) {
	var n = Nn(), r = n == null ? void 0 : e(n)?.active;
	return GC(t) ? qC(r) : r;
}
function ow(e, t, n) {
	var r = GC(n) ? qC(t) : t;
	if (e === !0 || typeof e == "string") return r;
	if (typeof e == "object" && e && !/*#__PURE__*/ (0, S.isValidElement)(e)) return iw(r, e);
}
// node_modules/recharts/es6/shape/DotSymbol.js
var sw = [
	"type",
	"cx",
	"cy",
	"r",
	"className"
];
function cw() {
	return cw = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, cw.apply(null, arguments);
}
function lw(e, t) {
	if (e == null) return {};
	var n, r, i = uw(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function uw(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function dw(e) {
	if (typeof e == "string") return e;
	if (typeof e == "object" && e && !/*#__PURE__*/ (0, S.isValidElement)(e) && typeof e.symbol == "string") return e.symbol;
}
function fw(e, t) {
	if (typeof e == "object" && e && !/*#__PURE__*/ (0, S.isValidElement)(e)) {
		var n = e[t];
		return typeof n == "string" ? n : void 0;
	}
}
function pw(e) {
	return e === !0 || typeof e == "object" && !!e && !/*#__PURE__*/ (0, S.isValidElement)(e) && e.symbol == null;
}
function mw(e, t, n) {
	var r = dw(e) ?? (n && pw(e) ? "circle" : void 0);
	if (r != null && e != null) return {
		symbol: r,
		fill: fw(e, "fill") ?? t.fill,
		stroke: fw(e, "stroke") ?? t.stroke
	};
}
function hw(e, t) {
	return t && !e ? "plainline" : void 0;
}
function gw(e) {
	var t = e.type, n = e.cx, r = e.cy, i = e.r, a = e.className, o = lw(e, sw);
	return /*#__PURE__*/ S.createElement(gr, cw({}, E(o), vr(e), {
		className: y("recharts-dot", a),
		type: t,
		cx: n,
		cy: r,
		size: 2 * Number(i),
		sizeType: "diameter"
	}));
}
// node_modules/recharts/es6/component/Dots.js
var _w = ["points"];
function vw(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function yw(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? vw(Object(n), !0).forEach(function(t) {
			bw(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : vw(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function bw(e, t, n) {
	return (t = xw(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function xw(e) {
	var t = Sw(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Sw(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function Cw() {
	return Cw = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, Cw.apply(null, arguments);
}
function ww(e, t) {
	if (e == null) return {};
	var n, r, i = Tw(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Tw(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function Ew(e) {
	var t = e.option, n = e.dotProps, r = e.className;
	if (/*#__PURE__*/ (0, S.isValidElement)(t)) return /*#__PURE__*/ (0, S.cloneElement)(t, n);
	if (typeof t == "function") return t(n);
	var i = n ?? {};
	i.points;
	var a = ww(i, _w), o = y(r, typeof t == "object" ? t.className : void 0), s = dw(t);
	return s == null ? /*#__PURE__*/ S.createElement(zS, Cw({}, a, { className: o })) : /*#__PURE__*/ S.createElement(gw, Cw({}, a, {
		type: s,
		className: o
	}));
}
function Dw(e, t) {
	return e == null ? !1 : t ? !0 : e.length === 1;
}
function Ow(e) {
	var t = e.points, n = e.dot, r = e.className, i = e.dotClassName, a = e.dataKey, o = e.baseProps, s = e.unthemedColors, c = e.needClip, l = e.clipPathId, u = e.zIndex, d = u === void 0 ? lh.scatter : u;
	if (!Dw(t, n)) return null;
	var f = WS(n), p = k(n), m = t.map((e, r) => {
		var c = QC(e.payload), l = yw(yw(yw(yw(yw({ r: 3 }, o), ZC(e.payload, s)), {}, { fillOpacity: 1 }, p), c), {}, {
			index: r,
			cx: e.x ?? void 0,
			cy: e.y ?? void 0,
			dataKey: a,
			value: e.value,
			payload: e.payload,
			points: t
		}), u = typeof c.className == "string" ? c.className : void 0;
		return /*#__PURE__*/ S.createElement(Ew, {
			key: `dot-${r}`,
			option: n,
			dotProps: l,
			className: y(i, u)
		});
	}), h = {};
	return c && l != null && (h.clipPath = `url(#clipPath-${f ? "" : "dots-"}${l})`), /*#__PURE__*/ S.createElement(Sx, { zIndex: d }, /*#__PURE__*/ S.createElement(ie, Cw({ className: r }, h), m));
}
// node_modules/recharts/es6/component/ActivePoints.js
function kw() {
	return kw = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, kw.apply(null, arguments);
}
function Aw(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function jw(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Aw(Object(n), !0).forEach(function(t) {
			Mw(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Aw(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Mw(e, t, n) {
	return (t = Nw(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function Nw(e) {
	var t = Pw(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Pw(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var Fw = (e) => {
	var t = e.point, n = e.childIndex, r = e.mainColor, i = e.activeDot, a = e.themedActiveStyles, o = e.dataKey, s = e.clipPath;
	if (i === !1 || t.x == null || t.y == null) return null;
	var c = JC(t.payload), l = jw(jw(jw({}, jw(jw({
		index: n,
		dataKey: o,
		cx: t.x,
		cy: t.y,
		r: 4,
		fill: c.fill ?? r ?? "none",
		strokeWidth: 2,
		stroke: "#fff"
	}, ow(i, a, t.payload)), {}, {
		payload: t.payload,
		value: t.value
	})), D(i)), vr(i)), u, d = dw(i);
	return u = /*#__PURE__*/ (0, S.isValidElement)(i) ? /*#__PURE__*/ (0, S.cloneElement)(i, l) : typeof i == "function" ? i(l) : d == null ? /*#__PURE__*/ S.createElement(zS, l) : /*#__PURE__*/ S.createElement(gw, kw({}, l, { type: d })), /*#__PURE__*/ S.createElement(ie, {
		className: "recharts-active-dot",
		clipPath: s
	}, u);
};
function Iw(e) {
	var t = e.points, n = e.mainColor, r = e.activeDot, i = e.themedActiveStyles, a = e.itemDataKey, o = e.clipPath, s = e.zIndex, c = s === void 0 ? lh.activeDot : s, l = B(a8), u = J8();
	if (r === !1 || t == null || u == null || u.length === 0) return null;
	var d = t.find((e) => u.includes(e.payload));
	return Oe(d) ? null : /*#__PURE__*/ S.createElement(Sx, { zIndex: c }, /*#__PURE__*/ S.createElement(Fw, {
		point: d,
		childIndex: Number(l),
		mainColor: n,
		dataKey: a,
		activeDot: r,
		themedActiveStyles: i,
		clipPath: o
	}));
}
// node_modules/recharts/es6/theme/graphicalItemIdentity.js
function Lw(e, t, n) {
	if (n <= 0) return 0;
	var r = [...t, e.dataKey].map(String);
	return Array.from(new Set(r)).sort().indexOf(String(e.dataKey)) % n;
}
// node_modules/recharts/es6/theme/useGraphicalItemIdentity.js
var Rw = [], zw = () => Rw;
function Bw(e) {
	var t = B(Nn() == null ? zw : sg) ?? Rw;
	return (0, S.useCallback)((n) => {
		if (e != null) return n.graphicalItems[Lw({ dataKey: e }, t, n.graphicalItems.length)];
	}, [e, t]);
}
function Vw(e, t) {
	var n = Bw(e), r = GC(t);
	return (0, S.useCallback)((e) => {
		var t = Hn(n(e));
		return r ? qC(t) : t;
	}, [n, r]);
}
// node_modules/recharts/es6/util/useEffectiveDataKey.js
function Hw(e) {
	var t = e.dataKey, n = e.xAxisId, r = e.yAxisId, i = e.angleAxisId, a = e.radiusAxisId;
	return B((e) => og(e, {
		dataKey: t,
		xAxisId: n,
		yAxisId: r,
		angleAxisId: i,
		radiusAxisId: a
	})) ?? t;
}
// node_modules/recharts/es6/context/chartDataContext.js
var Uw = (e) => {
	var t = e.chartData, n = Ki(), r = Vl();
	return (0, S.useEffect)(() => r ? () => {} : (n(Rm(t)), () => {
		n(Rm(void 0));
	}), [
		t,
		n,
		r
	]), null;
}, Ww = {
	x: 0,
	y: 0,
	width: 0,
	height: 0,
	padding: {
		top: 0,
		right: 0,
		bottom: 0,
		left: 0
	}
}, Gw = Ks({
	name: "brush",
	initialState: Ww,
	reducers: { setBrushSettings(e, t) {
		return t.payload == null ? Ww : t.payload;
	} }
});
Gw.actions.setBrushSettings;
var Kw = Gw.reducer;
// node_modules/recharts/es6/util/CartesianUtils.js
function qw(e) {
	return (e % 180 + 180) % 180;
}
var Jw = function(e) {
	var t = e.width, n = e.height, r = qw(arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0) * Math.PI / 180, i = Math.atan(n / t), a = r > i && r < Math.PI - i ? n / Math.sin(r) : t / Math.cos(r);
	return Math.abs(a);
}, Yw = Ks({
	name: "referenceElements",
	initialState: {
		dots: [],
		areas: [],
		lines: []
	},
	reducers: {
		addDot: (e, t) => {
			e.dots.push(t.payload);
		},
		removeDot: (e, t) => {
			var n = _s(e).dots.findIndex((e) => e === t.payload);
			n !== -1 && e.dots.splice(n, 1);
		},
		addArea: (e, t) => {
			e.areas.push(t.payload);
		},
		removeArea: (e, t) => {
			var n = _s(e).areas.findIndex((e) => e === t.payload);
			n !== -1 && e.areas.splice(n, 1);
		},
		addLine: (e, t) => {
			e.lines.push(G(t.payload));
		},
		removeLine: (e, t) => {
			var n = _s(e).lines.findIndex((e) => e === t.payload);
			n !== -1 && e.lines.splice(n, 1);
		}
	}
}), Xw = Yw.actions;
Xw.addDot, Xw.removeDot, Xw.addArea, Xw.removeArea, Xw.addLine, Xw.removeLine;
var Zw = Yw.reducer;
// node_modules/es-toolkit/dist/function/noop.mjs
function Qw() {}
// node_modules/es-toolkit/dist/predicate/isPlainObject.mjs
function $w(e) {
	if (!e || typeof e != "object") return !1;
	let t = Object.getPrototypeOf(e);
	return t !== null && t !== Object.prototype && Object.getPrototypeOf(t) !== null ? !1 : Object.prototype.toString.call(e) === "[object Object]";
}
// node_modules/es-toolkit/dist/compat/_internal/baseIsEqualWith.mjs
function eT(e, t, n) {
	return tT(e, t, void 0, void 0, void 0, void 0, n);
}
function tT(e, t, n, r, i, a, o) {
	let s = o(e, t, n, r, i, a);
	if (s !== void 0) return s;
	if (typeof e == typeof t) switch (typeof e) {
		case "bigint":
		case "string":
		case "boolean":
		case "symbol":
		case "undefined": return e === t;
		case "number": return e === t || Object.is(e, t);
		case "function": return e === t;
		case "object": return nT(e, t, a, o);
	}
	return nT(e, t, a, o);
}
function nT(e, t, n, r) {
	if (Object.is(e, t)) return !0;
	let i = Ir(e), a = Ir(t);
	if (i === "[object Arguments]" && (i = Yr), a === "[object Arguments]" && (a = Yr), i !== a) return !1;
	switch (i) {
		case Rr: return e.toString() === t.toString();
		case zr: return li(e.valueOf(), t.valueOf());
		case Br:
		case Ur:
		case Hr: return Object.is(e.valueOf(), t.valueOf());
		case Lr: return e.source === t.source && e.flags === t.flags;
		case qr: return e === t;
	}
	n ??= /* @__PURE__ */ new Map();
	let o = n.get(e), s = n.get(t);
	if (o != null && s != null) return o === t;
	n.set(e, t), n.set(t, e);
	try {
		switch (i) {
			case Wr:
				if (e.size !== t.size) return !1;
				for (let [i, a] of e.entries()) if (!t.has(i) || !tT(a, t.get(i), i, e, t, n, r)) return !1;
				return !0;
			case Gr: {
				if (e.size !== t.size) return !1;
				let i = Array.from(e.values()), a = Array.from(t.values());
				for (let o = 0; o < i.length; o++) {
					let s = i[o], c = a.findIndex((i) => tT(s, i, void 0, e, t, n, r));
					if (c === -1) return !1;
					a.splice(c, 1);
				}
				return !0;
			}
			case Kr:
			case Qr:
			case $r:
			case ei:
			case ti:
			case ni:
			case ri:
			case ii:
			case ai:
			case oi:
			case si:
			case ci:
				if (bi(e) !== bi(t) || e.length !== t.length) return !1;
				for (let i = 0; i < e.length; i++) if (!tT(e[i], t[i], i, e, t, n, r)) return !1;
				return !0;
			case Jr: return e.byteLength === t.byteLength && nT(new Uint8Array(e), new Uint8Array(t), n, r);
			case Zr: return e.byteLength !== t.byteLength || e.byteOffset !== t.byteOffset ? !1 : nT(new Uint8Array(e), new Uint8Array(t), n, r);
			case Xr: return e.name === t.name && e.message === t.message;
			case Yr: {
				if (!(nT(e.constructor, t.constructor, n, r) || $w(e) && $w(t))) return !1;
				let i = [...Object.keys(e), ...vi(e)], a = [...Object.keys(t), ...vi(t)];
				if (i.length !== a.length) return !1;
				for (let a = 0; a < i.length; a++) {
					let o = i[a], s = e[o];
					if (!se(t, o) || !tT(s, t[o], o, e, t, n, r)) return !1;
				}
				return !0;
			}
			default: return !1;
		}
	} finally {
		n.delete(e), n.delete(t);
	}
}
// node_modules/es-toolkit/dist/compat/predicate/isEqual.mjs
function rT(e, t) {
	return eT(e, t, Qw);
}
// node_modules/recharts/es6/util/getEveryNth.js
function iT(e, t) {
	if (t < 1) return [];
	if (t === 1) return e;
	for (var n = [], r = 0; r < e.length; r += t) {
		var i = e[r];
		i !== void 0 && n.push(i);
	}
	return n;
}
// node_modules/recharts/es6/util/TickUtils.js
function aT(e, t, n) {
	return Jw({
		width: e.width + t.width,
		height: e.height + t.height
	}, n);
}
function oT(e, t, n) {
	var r = n === "width", i = e.x, a = e.y, o = e.width, s = e.height;
	return t === 1 ? {
		start: r ? i : a,
		end: r ? i + o : a + s
	} : {
		start: r ? i + o : a + s,
		end: r ? i : a
	};
}
function sT(e, t, n, r, i) {
	if (e * t < e * r || e * t > e * i) return !1;
	var a = n();
	return e * (t - e * a / 2 - r) >= 0 && e * (t + e * a / 2 - i) <= 0;
}
function cT(e, t) {
	return iT(e, t + 1);
}
// node_modules/recharts/es6/cartesian/getEquidistantTicks.js
function lT(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function uT(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? lT(Object(n), !0).forEach(function(t) {
			dT(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : lT(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function dT(e, t, n) {
	return (t = fT(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function fT(e) {
	var t = pT(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function pT(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function mT(e, t, n, r, i) {
	for (var a = (r || []).slice(), o = t.start, s = t.end, c = 0, l = 1, u = o, d, f = function() {
		var t = r?.[c];
		if (t === void 0) {
			var a = iT(r, l), f = a[0];
			return d == null || f == null ? { v: a } : { v: [uT(uT({}, f), {}, { tickCoord: d }), ...a.slice(1)] };
		}
		var p = c, m, h = () => (m === void 0 && (m = n(t, p)), m), g = t.coordinate;
		if (c === 0) {
			var _ = e * (g - e * h() / 2 - u);
			_ < 0 && (g -= _ * e, d = g);
		}
		var v = c === 0 || sT(e, g, h, u, s);
		v || (c = 0, u = o, l += 1), v && (u = g + e * (h() / 2 + i), c += l);
	}, p; l <= a.length;) if (p = f(), p) return p.v;
	return [];
}
function hT(e, t, n, r, i) {
	var a = (r || []).slice().length;
	if (a === 0) return [];
	for (var o = t.start, s = t.end, c = 1; c <= a; c++) {
		for (var l = (a - 1) % c, u = o, d = !0, f = void 0, p = function() {
			var t = r[h];
			if (t == null) return 0;
			var o = h, c, p = () => (c === void 0 && (c = n(t, o)), c), m = t.coordinate;
			if (h === a - 1) {
				var g = e * (m + e * p() / 2 - s);
				g > 0 && (m -= g * e), f = m;
			}
			var _ = h === l || sT(e, m, p, u, s);
			if (!_) return d = !1, 1;
			_ && (u = m + e * (p() / 2 + i));
		}, m, h = l; h < a && (m = p(), m === 0 || m !== 1); h += c);
		if (d) {
			for (var g = [], _ = l; _ < a; _ += c) {
				var v = r[_];
				v != null && g.push(_ === a - 1 && f != null ? uT(uT({}, v), {}, { tickCoord: f }) : v);
			}
			return g;
		}
	}
	return [];
}
// node_modules/recharts/es6/cartesian/getTicks.js
function gT(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function _T(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? gT(Object(n), !0).forEach(function(t) {
			vT(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : gT(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function vT(e, t, n) {
	return (t = yT(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function yT(e) {
	var t = bT(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function bT(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function xT(e, t, n, r, i) {
	for (var a = (r || []).slice(), o = a.length, s = t.start, c = t.end, l = function(t) {
		var r = a[t];
		if (r == null) return 1;
		var l = r, u, d = () => (u === void 0 && (u = n(r, t)), u);
		if (t === o - 1) {
			var f = e * (l.coordinate + e * d() / 2 - c);
			a[t] = l = _T(_T({}, l), {}, { tickCoord: f > 0 ? l.coordinate - f * e : l.coordinate });
		} else a[t] = l = _T(_T({}, l), {}, { tickCoord: l.coordinate });
		l.tickCoord != null && sT(e, l.tickCoord, d, s, c) && (c = l.tickCoord - e * (d() / 2 + i), a[t] = _T(_T({}, l), {}, { isShow: !0 }));
	}, u = o - 1; u >= 0; u--) if (l(u)) continue;
	return a;
}
function ST(e, t, n, r, i, a) {
	var o = (r || []).slice(), s = o.length, c = t.start, l = t.end;
	if (a) {
		var u = r[s - 1];
		if (u != null) {
			var d = n(u, s - 1), f = e * (u.coordinate + e * d / 2 - l);
			o[s - 1] = u = _T(_T({}, u), {}, { tickCoord: f > 0 ? u.coordinate - f * e : u.coordinate }), u.tickCoord != null && sT(e, u.tickCoord, () => d, c, l) && (l = u.tickCoord - e * (d / 2 + i), o[s - 1] = _T(_T({}, u), {}, { isShow: !0 }));
		}
	}
	for (var p = a ? s - 1 : s, m = function(t) {
		var r = o[t];
		if (r == null) return 1;
		var a = r, s, u = () => (s === void 0 && (s = n(r, t)), s);
		if (t === 0) {
			var d = e * (a.coordinate - e * u() / 2 - c);
			o[t] = a = _T(_T({}, a), {}, { tickCoord: d < 0 ? a.coordinate - d * e : a.coordinate });
		} else o[t] = a = _T(_T({}, a), {}, { tickCoord: a.coordinate });
		a.tickCoord != null && sT(e, a.tickCoord, u, c, l) && (c = a.tickCoord + e * (u() / 2 + i), o[t] = _T(_T({}, a), {}, { isShow: !0 }));
	}, h = 0; h < p; h++) if (m(h)) continue;
	return o;
}
function CT(e, t, n) {
	var r = e.tick, i = e.ticks, a = e.viewBox, o = e.minTickGap, s = e.orientation, c = e.interval, l = e.tickFormatter, u = e.unit, d = e.angle;
	if (!i || !i.length || !r) return [];
	if (L(c) || Dd.isSsr) return cT(i, L(c) ? c : 0) ?? [];
	var f = [], p = s === "top" || s === "bottom" ? "width" : "height", m = u && p === "width" ? M5(u, {
		fontSize: t,
		letterSpacing: n
	}) : {
		width: 0,
		height: 0
	}, h = (e, r) => {
		var i = typeof l == "function" ? l(e.value, r) : e.value;
		return p === "width" ? aT(M5(i, {
			fontSize: t,
			letterSpacing: n
		}), m, d) : M5(i, {
			fontSize: t,
			letterSpacing: n
		})[p];
	}, g = i[0], _ = i[1], v = i.length >= 2 && g != null && _ != null ? ve(_.coordinate - g.coordinate) : 1, y = oT(a, v, p);
	return c === "equidistantPreserveStart" ? mT(v, y, h, i, o) : c === "equidistantPreserveEnd" ? hT(v, y, h, i, o) : (f = c === "preserveStart" || c === "preserveStartEnd" ? ST(v, y, h, i, o, c === "preserveStartEnd") : xT(v, y, h, i, o), f.filter((e) => e.isShow));
}
// node_modules/recharts/es6/util/YAxisUtils.js
var wT = (e) => {
	var t = e.ticks, n = e.label, r = e.labelGapWithTick, i = r === void 0 ? 5 : r, a = e.tickSize, o = a === void 0 ? 0 : a, s = e.tickMargin, c = s === void 0 ? 0 : s, l = 0;
	if (t) {
		Array.from(t).forEach((e) => {
			if (e) {
				var t = e.getBoundingClientRect();
				t.width > l && (l = t.width);
			}
		});
		var u = n ? n.getBoundingClientRect().width : 0, d = o + c, f = l + d + u + (n ? i : 0);
		return Math.round(f);
	}
	return 0;
}, TT = (e) => {
	var t = e.ticks, n = e.label, r = e.labelGapWithTick, i = r === void 0 ? 5 : r, a = e.tickSize, o = a === void 0 ? 0 : a, s = e.tickMargin, c = s === void 0 ? 0 : s, l = 0;
	if (t) {
		Array.from(t).forEach((e) => {
			if (e) {
				var t = e.getBoundingClientRect();
				t.height > l && (l = t.height);
			}
		});
		var u = n ? n.getBoundingClientRect().height : 0, d = o + c, f = l + d + u + (n ? i : 0);
		return Math.round(f);
	}
	return 0;
}, ET = Ks({
	name: "renderedTicks",
	initialState: {
		xAxis: {},
		yAxis: {}
	},
	reducers: {
		setRenderedTicks: (e, t) => {
			var n = t.payload, r = n.axisType, i = n.axisId, a = n.ticks;
			nd(e[r][i], a) || (e[r][i] = G(a));
		},
		removeRenderedTicks: (e, t) => {
			var n = t.payload, r = n.axisType, i = n.axisId;
			delete e[r][i];
		}
	}
}), DT = ET.actions, OT = DT.setRenderedTicks, kT = DT.removeRenderedTicks, AT = ET.reducer, jT = [
	"axisLine",
	"width",
	"height",
	"className",
	"hide",
	"ticks",
	"axisType",
	"axisId"
];
function MT(e, t) {
	return LT(e) || IT(e, t) || PT(e, t) || NT();
}
function NT() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function PT(e, t) {
	if (e) {
		if (typeof e == "string") return FT(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? FT(e, t) : void 0;
	}
}
function FT(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function IT(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function LT(e) {
	if (Array.isArray(e)) return e;
}
function RT(e, t) {
	if (e == null) return {};
	var n, r, i = zT(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function zT(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function BT() {
	return BT = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, BT.apply(null, arguments);
}
function VT(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function HT(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? VT(Object(n), !0).forEach(function(t) {
			UT(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : VT(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function UT(e, t, n) {
	return (t = WT(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function WT(e) {
	var t = GT(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function GT(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var KT = {
	x: 0,
	y: 0,
	width: 0,
	height: 0,
	viewBox: {
		x: 0,
		y: 0,
		width: 0,
		height: 0
	},
	orientation: "bottom",
	ticks: [],
	tickLine: !0,
	axisLine: !0,
	tick: !0,
	mirror: !1,
	minTickGap: 5,
	tickSize: 6,
	tickMargin: 2,
	interval: "preserveEnd",
	zIndex: lh.axis
}, qT = { stroke: "#666" }, JT = {};
function YT(e) {
	var t = e.x, n = e.y, r = e.width, i = e.height, a = e.orientation, o = e.mirror, s = e.axisLine, c = e.otherSvgProps;
	if (!s) return null;
	var l = HT(HT(HT({}, c), E(s)), {}, { fill: "none" });
	if (a === "top" || a === "bottom") {
		var u = +(a === "top" && !o || a === "bottom" && o);
		l = HT(HT({}, l), {}, {
			x1: t,
			y1: n + u * i,
			x2: t + r,
			y2: n + u * i
		});
	} else {
		var d = +(a === "left" && !o || a === "right" && o);
		l = HT(HT({}, l), {}, {
			x1: t + d * r,
			y1: n,
			x2: t + d * r,
			y2: n + i
		});
	}
	return /*#__PURE__*/ S.createElement("line", BT({}, l, { className: y("recharts-cartesian-axis-line", he(s, "className")) }));
}
function XT(e, t, n, r, i, a, o, s, c) {
	var l, u, d, f, p, m, h = s ? -1 : 1, g = e.tickSize || o, _ = L(e.tickCoord) ? e.tickCoord : e.coordinate;
	switch (a) {
		case "top":
			l = u = e.coordinate, f = n + +!s * i, d = f - h * g, m = d - h * c, p = _;
			break;
		case "left":
			d = f = e.coordinate, u = t + +!s * r, l = u - h * g, p = l - h * c, m = _;
			break;
		case "right":
			d = f = e.coordinate, u = t + +s * r, l = u + h * g, p = l + h * c, m = _;
			break;
		default: l = u = e.coordinate, f = n + +s * i, d = f + h * g, m = d + h * c, p = _;
	}
	return {
		line: {
			x1: l,
			y1: d,
			x2: u,
			y2: f
		},
		tick: {
			x: p,
			y: m
		}
	};
}
function ZT(e, t) {
	switch (e) {
		case "left": return t ? "start" : "end";
		case "right": return t ? "end" : "start";
		default: return "middle";
	}
}
function QT(e, t) {
	switch (e) {
		case "left":
		case "right": return "middle";
		case "top": return t ? "start" : "end";
		default: return t ? "end" : "start";
	}
}
function $T(e) {
	var t = e.option, n = e.tickProps, r = e.value, i, a = y(n.className, "recharts-cartesian-axis-tick-value");
	if (/*#__PURE__*/ S.isValidElement(t)) i = /*#__PURE__*/ S.cloneElement(t, HT(HT({}, n), {}, { className: a }));
	else if (typeof t == "function") i = t(HT(HT({}, n), {}, { className: a }));
	else {
		var o = "recharts-cartesian-axis-tick-value";
		typeof t != "boolean" && (o = y(o, US(t))), i = /*#__PURE__*/ S.createElement(g9, BT({}, n, { className: o }), r);
	}
	return i;
}
function eE(e) {
	var t = e.ticks, n = e.axisType, r = e.axisId, i = Ki(), a = (0, S.useRef)(null);
	return (0, S.useEffect)(() => {
		if (r != null && n != null) {
			var e = t.map((e) => ({
				value: e.value,
				coordinate: e.coordinate,
				offset: e.offset,
				index: e.index
			})), o = a.current;
			o != null && o.axisId === r && o.axisType === n && rT(o.ticks, e) || (a.current = {
				ticks: e,
				axisId: r,
				axisType: n
			}, i(OT({
				ticks: e,
				axisId: r,
				axisType: n
			})));
		}
	}, [
		i,
		t,
		r,
		n
	]), (0, S.useEffect)(() => r == null || n == null ? je : () => {
		a.current = null, i(kT({
			axisId: r,
			axisType: n
		}));
	}, [
		i,
		r,
		n
	]), null;
}
var tE = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.axisId, r = e.axisType, i = e.events, a = e.fontSize, o = e.getTicksConfig, s = e.height, c = e.letterSpacing, l = e.mirror, u = e.orientation, d = e.padding, f = e.stroke, p = e.strokeDasharray, m = e.strokeOpacity, h = e.strokeWidth, g = e.style, _ = e.tick, v = e.tickFormatter, b = e.tickLine, x = e.tickMargin, C = e.tickSize, w = e.tickTextProps, T = e.ticks, O = T === void 0 ? [] : T, k = e.unit, A = e.width, j = e.x, M = e.y, N = CT(HT(HT({}, o), {}, { ticks: O }), a, c), ee = E(o), P = D(_), te = V7(ee.textAnchor) ? ee.textAnchor : ZT(u, l), ne = QT(u, l), re = {};
	typeof b == "object" && (re = b);
	var ae = HT(HT({}, ee), {}, {
		stroke: f,
		strokeWidth: h,
		strokeOpacity: m,
		strokeDasharray: p,
		fill: "none"
	}, re), oe = N.map((e) => HT({ entry: e }, XT(e, j, M, A, s, u, C, l, x))), se = oe.map((e) => {
		var t = e.entry, n = e.line;
		return /*#__PURE__*/ S.createElement(ie, {
			className: "recharts-cartesian-axis-tick",
			key: `tick-${t.value}-${t.coordinate}-${t.tickCoord}`
		}, b && /*#__PURE__*/ S.createElement("line", BT({}, ae, n, { className: y("recharts-cartesian-axis-tick-line", he(b, "className")) })));
	}), ce = oe.map((e, t) => {
		var n = e.entry, r = e.tick, a = HT(HT({}, HT(HT(HT(HT({ verticalAnchor: ne }, ee), {}, {
			textAnchor: te,
			stroke: "none",
			fill: f
		}, r), {}, {
			index: t,
			payload: n,
			visibleTicksCount: N.length,
			tickFormatter: v,
			padding: d
		}, w), {}, { angle: w?.angle ?? ee.angle ?? 0 })), P);
		return /*#__PURE__*/ S.createElement(ie, BT({
			className: "recharts-cartesian-axis-tick-label",
			key: `tick-label-${n.value}-${n.coordinate}-${n.tickCoord}`
		}, br(i, n, t)), _ && /*#__PURE__*/ S.createElement($T, {
			option: _,
			tickProps: a,
			value: `${typeof v == "function" ? v(n.value, t) : n.value}${k || ""}`
		}));
	});
	return /*#__PURE__*/ S.createElement("g", { className: `recharts-cartesian-axis-ticks recharts-${r}-ticks` }, /*#__PURE__*/ S.createElement(eE, {
		ticks: N,
		axisId: n,
		axisType: r
	}), ce.length > 0 && /*#__PURE__*/ S.createElement(Sx, { zIndex: lh.label }, /*#__PURE__*/ S.createElement("g", {
		className: `recharts-cartesian-axis-tick-labels recharts-${r}-tick-labels`,
		ref: t,
		style: g
	}, ce)), se.length > 0 && /*#__PURE__*/ S.createElement("g", { className: `recharts-cartesian-axis-tick-lines recharts-${r}-tick-lines` }, se));
}), nE = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.axisLine, r = e.width, i = e.height, a = e.className, o = e.hide, s = e.ticks, c = e.axisType, l = e.axisId, u = RT(e, jT), d = MT((0, S.useState)(""), 2), f = d[0], p = d[1], m = MT((0, S.useState)(""), 2), h = m[0], g = m[1], _ = (0, S.useRef)(null);
	(0, S.useImperativeHandle)(t, () => ({
		getCalculatedWidth: () => wT({
			ticks: _.current,
			label: e.labelRef?.current,
			labelGapWithTick: 5,
			tickSize: e.tickSize,
			tickMargin: e.tickMargin
		}),
		getCalculatedHeight: () => TT({
			ticks: _.current,
			label: e.labelRef?.current,
			labelGapWithTick: 5,
			tickSize: e.tickSize,
			tickMargin: e.tickMargin
		})
	}));
	var v = (0, S.useCallback)((e) => {
		if (e) {
			var t = e.getElementsByClassName("recharts-cartesian-axis-tick-value");
			_.current = t;
			var n = t[0];
			if (n) {
				var r = window.getComputedStyle(n), i = r.fontSize, a = r.letterSpacing;
				(i !== f || a !== h) && (p(i), g(a));
			}
		}
	}, [f, h]), b = Or((e) => e.axis, e, qT), x = Or((e) => e.typography, JT, JT);
	return o || r != null && r <= 0 || i != null && i <= 0 ? null : /*#__PURE__*/ S.createElement(Sx, { zIndex: e.zIndex }, /*#__PURE__*/ S.createElement(ie, { className: y("recharts-cartesian-axis", a) }, /*#__PURE__*/ S.createElement(YT, {
		x: e.x,
		y: e.y,
		width: r,
		height: i,
		orientation: e.orientation,
		mirror: e.mirror,
		axisLine: n,
		otherSvgProps: HT(HT({}, E(e)), {}, {
			stroke: b.stroke,
			strokeWidth: b.strokeWidth,
			strokeOpacity: b.strokeOpacity,
			strokeDasharray: b.strokeDasharray
		})
	}), /*#__PURE__*/ S.createElement(tE, {
		axisId: l,
		axisType: c,
		events: u,
		fontSize: f,
		getTicksConfig: e,
		height: e.height,
		letterSpacing: h,
		mirror: e.mirror,
		orientation: e.orientation,
		padding: e.padding,
		ref: v,
		stroke: b.stroke,
		strokeDasharray: b.strokeDasharray,
		strokeOpacity: b.strokeOpacity,
		strokeWidth: b.strokeWidth,
		style: HT(HT({}, x), e.style),
		tick: e.tick,
		tickFormatter: e.tickFormatter,
		tickLine: e.tickLine,
		tickMargin: e.tickMargin,
		tickSize: e.tickSize,
		tickTextProps: e.tickTextProps,
		ticks: s,
		unit: e.unit,
		width: e.width,
		x: e.x,
		y: e.y
	}), /*#__PURE__*/ S.createElement(tS, {
		x: e.x,
		y: e.y,
		width: e.width,
		height: e.height,
		lowerWidth: e.width,
		upperWidth: e.width
	}, /*#__PURE__*/ S.createElement(hS, {
		label: e.label,
		labelRef: e.labelRef
	}), e.children)));
}), rE = /*#__PURE__*/ S.forwardRef((e, t) => {
	var n = Er(e, KT);
	return /*#__PURE__*/ S.createElement(nE, BT({}, n, { ref: t }));
});
rE.displayName = "CartesianAxis";
// node_modules/recharts/es6/cartesian/CartesianGrid.js
var iE = [
	"x1",
	"y1",
	"x2",
	"y2",
	"key"
], aE = ["offset"], oE = ["xAxisId", "yAxisId"], sE = ["xAxisId", "yAxisId"];
function cE(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function lE(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? cE(Object(n), !0).forEach(function(t) {
			uE(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : cE(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function uE(e, t, n) {
	return (t = dE(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function dE(e) {
	var t = fE(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function fE(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function pE() {
	return pE = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, pE.apply(null, arguments);
}
function mE(e, t) {
	if (e == null) return {};
	var n, r, i = hE(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function hE(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var gE = (e) => {
	var t = e.fill;
	if (!t || t === "none") return null;
	var n = e.fillOpacity, r = e.x, i = e.y, a = e.width, o = e.height, s = e.ry;
	return /*#__PURE__*/ S.createElement("rect", {
		x: r,
		y: i,
		ry: s,
		width: a,
		height: o,
		stroke: "none",
		fill: t,
		fillOpacity: n,
		className: "recharts-cartesian-grid-bg"
	});
};
function _E(e) {
	var t = e.option, n = e.lineItemProps, r;
	if (/*#__PURE__*/ S.isValidElement(t)) r = /*#__PURE__*/ S.cloneElement(t, n);
	else if (typeof t == "function") r = t(n);
	else {
		var i = n.x1, a = n.y1, o = n.x2, s = n.y2, c = n.key, l = E(mE(n, iE)) ?? {};
		l.offset;
		var u = mE(l, aE), d = Array.isArray(u.strokeDasharray) ? u.strokeDasharray.join(",") : u.strokeDasharray;
		r = /*#__PURE__*/ S.createElement("line", pE({}, u, {
			strokeDasharray: d,
			x1: i,
			y1: a,
			x2: o,
			y2: s,
			fill: "none",
			key: c
		}));
	}
	return r;
}
function vE(e) {
	var t = e.x, n = e.width, r = e.horizontal, i = r === void 0 || r, a = e.horizontalPoints;
	if (!i || !a || !a.length) return null;
	e.xAxisId, e.yAxisId;
	var o = mE(e, oE), s = a.map((e, r) => {
		var a = lE(lE({}, o), {}, {
			x1: t,
			y1: e,
			x2: t + n,
			y2: e,
			key: `line-${r}`,
			index: r
		});
		return /*#__PURE__*/ S.createElement(_E, {
			key: `line-${r}`,
			option: i,
			lineItemProps: a
		});
	});
	return /*#__PURE__*/ S.createElement("g", { className: "recharts-cartesian-grid-horizontal" }, s);
}
function yE(e) {
	var t = e.y, n = e.height, r = e.vertical, i = r === void 0 || r, a = e.verticalPoints;
	if (!i || !a || !a.length) return null;
	e.xAxisId, e.yAxisId;
	var o = mE(e, sE), s = a.map((e, r) => {
		var a = lE(lE({}, o), {}, {
			x1: e,
			y1: t,
			x2: e,
			y2: t + n,
			key: `line-${r}`,
			index: r
		});
		return /*#__PURE__*/ S.createElement(_E, {
			option: i,
			lineItemProps: a,
			key: `line-${r}`
		});
	});
	return /*#__PURE__*/ S.createElement("g", { className: "recharts-cartesian-grid-vertical" }, s);
}
function bE(e) {
	var t = e.horizontalFill, n = e.fillOpacity, r = e.x, i = e.y, a = e.width, o = e.height, s = e.horizontalPoints, c = e.horizontal;
	if (!(c === void 0 || c) || !t || !t.length || s == null) return null;
	var l = s.map((e) => Math.round(e + i - i)).sort((e, t) => e - t);
	i !== l[0] && l.unshift(0);
	var u = l.map((e, s) => {
		var c = l[s + 1], u = c == null ? i + o - e : c - e;
		if (u <= 0) return null;
		var d = s % t.length;
		return /*#__PURE__*/ S.createElement("rect", {
			key: `react-${s}`,
			y: e,
			x: r,
			height: u,
			width: a,
			stroke: "none",
			fill: t[d],
			fillOpacity: n,
			className: "recharts-cartesian-grid-bg"
		});
	});
	return /*#__PURE__*/ S.createElement("g", { className: "recharts-cartesian-gridstripes-horizontal" }, u);
}
function xE(e) {
	var t = e.vertical, n = t === void 0 || t, r = e.verticalFill, i = e.fillOpacity, a = e.x, o = e.y, s = e.width, c = e.height, l = e.verticalPoints;
	if (!n || !r || !r.length) return null;
	var u = l.map((e) => Math.round(e + a - a)).sort((e, t) => e - t);
	a !== u[0] && u.unshift(0);
	var d = u.map((e, t) => {
		var n = u[t + 1], l = n == null ? a + s - e : n - e;
		if (l <= 0) return null;
		var d = t % r.length;
		return /*#__PURE__*/ S.createElement("rect", {
			key: `react-${t}`,
			x: e,
			y: o,
			width: l,
			height: c,
			stroke: "none",
			fill: r[d],
			fillOpacity: i,
			className: "recharts-cartesian-grid-bg"
		});
	});
	return /*#__PURE__*/ S.createElement("g", { className: "recharts-cartesian-gridstripes-vertical" }, d);
}
function SE(e) {
	return typeof e != "object" || !e || /*#__PURE__*/ S.isValidElement(e) ? {} : {
		fontSize: "fontSize" in e && e.fontSize != null ? `${e.fontSize}`.replace(/^(\d+(\.\d+)?)$/, "$1px") : void 0,
		letterSpacing: "letterSpacing" in e && e.letterSpacing != null ? String(e.letterSpacing) : void 0
	};
}
var CE = (e, t) => {
	var n = e.xAxis, r = e.width, i = e.height, a = e.offset, o = SE(n?.tick), s = o.fontSize, c = o.letterSpacing;
	return ol(CT(lE(lE(lE({}, KT), n), {}, {
		ticks: sl(n, !0),
		viewBox: {
			x: 0,
			y: 0,
			width: r,
			height: i
		}
	}), s, c), a.left, a.left + a.width, t);
}, wE = (e, t) => {
	var n = e.yAxis, r = e.width, i = e.height, a = e.offset, o = SE(n?.tick), s = o.fontSize, c = o.letterSpacing;
	return ol(CT(lE(lE(lE({}, KT), n), {}, {
		ticks: sl(n, !0),
		viewBox: {
			x: 0,
			y: 0,
			width: r,
			height: i
		}
	}), s, c), a.top, a.top + a.height, t);
};
function TE(e, t, n) {
	return e === t || n != null && td(e, t);
}
function EE(e, t) {
	return e === t ? !0 : e == null || t == null ? !1 : e.angle === t.angle && e.axisType === t.axisType && e.interval === t.interval && e.isCategorical === t.isCategorical && e.minTickGap === t.minTickGap && e.orientation === t.orientation && e.realScaleType === t.realScaleType && e.tick === t.tick && e.tickCount === t.tickCount && e.tickFormatter === t.tickFormatter && e.type === t.type && e.unit === t.unit && ed(e.categoricalDomain, t.categoricalDomain) && ed(e.duplicateDomain, t.duplicateDomain) && ed(e.niceTicks, t.niceTicks) && ed(e.range, t.range) && ed(e.ticks, t.ticks) && TE(e.scale, t.scale, e.realScaleType);
}
var DE = {
	horizontal: !0,
	vertical: !0,
	horizontalPoints: [],
	verticalPoints: [],
	verticalFill: [],
	horizontalFill: [],
	xAxisId: 0,
	yAxisId: 0,
	syncWithTicks: !1,
	zIndex: lh.grid
}, OE = {
	fill: "none",
	stroke: "#ccc"
};
function kE(e) {
	var t = Cu(), n = wu(), r = Su(), i = Zn(e.horizontalFill, "recharts-cartesian-grid-horizontal-fill"), a = Zn(e.verticalFill, "recharts-cartesian-grid-vertical-fill"), o = lE(lE({}, e), {}, {
		fill: Gn(e.fill).color,
		horizontalFill: e.horizontalFill == null ? void 0 : i.paints,
		verticalFill: e.verticalFill == null ? void 0 : a.paints
	}), s = lE(lE({}, Er(o, DE)), {}, {
		x: L(o.x) ? o.x : r.left,
		y: L(o.y) ? o.y : r.top,
		width: L(o.width) ? o.width : r.width,
		height: L(o.height) ? o.height : r.height
	}), c = s.xAxisId, l = s.yAxisId, u = s.x, d = s.y, f = s.width, p = s.height, m = s.syncWithTicks, h = s.horizontalValues, g = s.verticalValues, _ = Vl(), v = B(ob), y = rx(), b = S.useCallback((e) => g6(e, "xAxis", c, _), [_, c]), x = S.useCallback((e) => g6(e, "yAxis", l, _), [_, l]), C = B(b, EE), w = B(x, EE), T = Or((e) => Hn(e.grid), s, OE), E = Un((e) => e.grid), D = Xn(e.fill ?? E, T.fill, "recharts-cartesian-grid-fill");
	if (!Hc(f) || !Hc(p) || !L(u) || !L(d)) return null;
	var O = s.verticalCoordinatesGenerator || CE, k = s.horizontalCoordinatesGenerator || wE, A = s.horizontalPoints, j = s.verticalPoints;
	if ((!A || !A.length) && typeof k == "function") {
		var M = h && h.length, N = k({
			yAxis: w ? lE(lE({}, w), {}, { ticks: M ? h : w.ticks }) : void 0,
			width: t ?? f,
			height: n ?? p,
			offset: r
		}, M ? !0 : m);
		Wl(Array.isArray(N), `horizontalCoordinatesGenerator should return Array but instead it returned [${typeof N}]`), Array.isArray(N) && (A = N);
	}
	if ((!j || !j.length) && typeof O == "function") {
		var ee = g && g.length, P = O({
			xAxis: C ? lE(lE({}, C), {}, { ticks: ee ? g : C.ticks }) : void 0,
			width: t ?? f,
			height: n ?? p,
			offset: r
		}, ee ? !0 : m);
		Wl(Array.isArray(P), `verticalCoordinatesGenerator should return Array but instead it returned [${typeof P}]`), Array.isArray(P) && (j = P);
	}
	return v && (A = A?.filter((e) => e >= d - .5 && e <= d + p + .5), j = j?.filter((e) => e >= u - .5 && e <= u + f + .5)), /*#__PURE__*/ S.createElement(Sx, { zIndex: s.zIndex }, /*#__PURE__*/ S.createElement("g", {
		className: "recharts-cartesian-grid",
		clipPath: v && y != null ? `url(#${y})` : void 0
	}, (D.definition != null || i.definitions != null || a.definitions != null) && /*#__PURE__*/ S.createElement("defs", null, D.definition, i.definitions, a.definitions), /*#__PURE__*/ S.createElement(gE, {
		fill: D.paint,
		fillOpacity: T.fillOpacity,
		x: s.x,
		y: s.y,
		width: s.width,
		height: s.height,
		ry: s.ry
	}), /*#__PURE__*/ S.createElement(bE, pE({}, s, { horizontalPoints: A })), /*#__PURE__*/ S.createElement(xE, pE({}, s, { verticalPoints: j })), /*#__PURE__*/ S.createElement(vE, pE({}, s, T, {
		offset: r,
		horizontalPoints: A,
		xAxis: C,
		yAxis: w
	})), /*#__PURE__*/ S.createElement(yE, pE({}, s, T, {
		offset: r,
		verticalPoints: j,
		xAxis: C,
		yAxis: w
	}))));
}
kE.displayName = "CartesianGrid";
// node_modules/es-toolkit/dist/function/once.mjs
function AE(e) {
	let t = !1, n;
	return function(...r) {
		return t || (t = !0, n = e.apply(this, r)), n;
	};
}
// node_modules/recharts/es6/cartesian/LineDrawShape.js
var jE = [
	"animationElapsedTime",
	"isAnimating",
	"isEntrance",
	"visibleLength",
	"strokeDasharray",
	"connectNulls"
];
function ME() {
	return ME = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, ME.apply(null, arguments);
}
function NE(e, t) {
	if (e == null) return {};
	var n, r, i = PE(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function PE(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function FE(e) {
	try {
		return e && e.getTotalLength && e.getTotalLength() || 0;
	} catch {
		return 0;
	}
}
function IE(e, t) {
	return `${t}px ${e}px`;
}
function LE(e) {
	return e.length % 2 == 0 ? e : [...e, ...e];
}
function RE(e, t) {
	for (var n = [], r = 0; r < t; ++r) n.push(...e);
	return n;
}
function zE(e, t, n) {
	var r = LE(n), i = r.reduce((e, t) => e + t, 0);
	if (!i) return IE(t, e);
	for (var a = Math.floor(e / i), o = e % i, s = [], c = 0, l = 0; c < r.length; l += (u = r[c]) ?? 0, ++c) {
		var u, d = r[c];
		if (d != null && l + d > o) {
			s = [...r.slice(0, c), o - l];
			break;
		}
	}
	var f = s.length % 2 == 0 ? [0, t] : [t];
	return [
		...RE(r, a),
		...s,
		...f
	].map((e) => `${e}px`).join(", ");
}
function BE(e, t, n) {
	return e ? zE(n, t, `${e}`.split(/[,\s]+/gim).map((e) => parseFloat(e))) : IE(t, n);
}
function VE(e) {
	e.animationElapsedTime, e.isAnimating, e.isEntrance;
	var t = e.visibleLength, n = e.strokeDasharray, r = e.connectNulls, i = NE(e, jE), a = r ?? !1, o;
	return t == null ? n != null && (o = String(n)) : o = BE(n, FE(i.pathRef?.current ?? null), t), /*#__PURE__*/ S.createElement(pf, ME({}, i, {
		connectNulls: a,
		strokeDasharray: o
	}));
}
// node_modules/recharts/es6/cartesian/useAnimatedLineLength.js
function HE(e) {
	var t = (0, S.useRef)(0), n = (0, S.useRef)(0), r = (0, S.useRef)(!1), i = (0, S.useRef)(e);
	return i.current !== e && (t.current = n.current, i.current = e), (0, S.useCallback)((e, i) => {
		if (r.current) return null;
		var a = Math.min(ge(t.current + e * i), i);
		return e > 0 && i > 0 && (n.current = Math.max(n.current, a), e >= 1 || a >= i) ? (r.current = !0, null) : a;
	}, []);
}
// node_modules/recharts/es6/state/errorBarSlice.js
var UE = Ks({
	name: "errorBars",
	initialState: {},
	reducers: {
		addErrorBar: (e, t) => {
			var n = t.payload, r = n.itemId, i = n.errorBar;
			e[r] || (e[r] = []), e[r].push(i);
		},
		replaceErrorBar: (e, t) => {
			var n = t.payload, r = n.itemId, i = n.prev, a = n.next;
			e[r] && (e[r] = e[r].map((e) => e.dataKey === i.dataKey && e.direction === i.direction ? a : e));
		},
		removeErrorBar: (e, t) => {
			var n = t.payload, r = n.itemId, i = n.errorBar;
			e[r] && (e[r] = e[r].filter((e) => e.dataKey !== i.dataKey || e.direction !== i.direction));
		}
	}
}), WE = UE.actions;
WE.addErrorBar, WE.replaceErrorBar, WE.removeErrorBar;
var GE = UE.reducer, KE = ["children"];
function qE(e, t) {
	if (e == null) return {};
	var n, r, i = JE(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function JE(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var YE = /*#__PURE__*/ (0, S.createContext)({
	data: [],
	xAxisId: "xAxis-0",
	yAxisId: "yAxis-0",
	dataPointFormatter: () => ({
		x: 0,
		y: 0,
		value: 0
	}),
	errorBarOffset: 0,
	clipPath: void 0
});
function XE(e) {
	var t = e.children, n = qE(e, KE);
	return /*#__PURE__*/ S.createElement(YE.Provider, { value: n }, t);
}
// node_modules/recharts/es6/state/selectors/lineSelectors.js
var ZE = (e, t, n, r) => y6(e, "xAxis", t, r), QE = (e, t, n, r) => v6(e, "xAxis", t, r), $E = (e, t, n, r) => y6(e, "yAxis", n, r), eD = (e, t, n, r) => v6(e, "yAxis", n, r), tD = H([
	J,
	ZE,
	$E,
	QE,
	eD
], (e, t, n, r, i) => al(e, "xAxis") ? _l(t, r, !1) : _l(n, i, !1)), nD = (e, t, n, r, i) => i;
function rD(e) {
	return e.type === "line";
}
var iD = H([
	J,
	ZE,
	$E,
	QE,
	eD,
	H([E4, nD], (e, t) => e.filter(rD).find((e) => e.id === t)),
	tD,
	xm
], (e, t, n, r, i, a, o, s) => {
	var c = s.chartData, l = s.dataStartIndex, u = s.dataEndIndex;
	if (!(a == null || t == null || n == null || r == null || i == null || r.length === 0 || i.length === 0 || o == null || e !== "horizontal" && e !== "vertical")) {
		var d = a.dataKey, f = a.data, p = f != null && f.length > 0 ? f : c?.slice(l, u + 1);
		if (p != null) return ND({
			layout: e,
			xAxis: t,
			yAxis: n,
			xAxisTicks: r,
			yAxisTicks: i,
			dataKey: d,
			bandSize: o,
			displayedData: p
		});
	}
});
// node_modules/recharts/es6/util/getRadiusAndStrokeWidthFromDot.js
function aD(e) {
	var t = D(e), n = 3, r = 2;
	if (t != null) {
		var i = t.r, a = t.strokeWidth, o = Number(i), s = Number(a);
		return (Number.isNaN(o) || o < 0) && (o = n), (Number.isNaN(s) || s < 0) && (s = r), {
			r: o,
			strokeWidth: s
		};
	}
	return {
		r: n,
		strokeWidth: r
	};
}
// node_modules/recharts/es6/cartesian/Line.js
var oD = ["id"], sD = [
	"type",
	"layout",
	"connectNulls",
	"needClip",
	"shape",
	"strokeDasharray"
], cD = [
	"activeDot",
	"animateNewValues",
	"animationBegin",
	"animationDuration",
	"animationEasing",
	"connectNulls",
	"dot",
	"hide",
	"isAnimationActive",
	"label",
	"legendType",
	"xAxisId",
	"yAxisId",
	"id"
];
function lD() {
	return lD = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, lD.apply(null, arguments);
}
function uD(e, t) {
	if (e == null) return {};
	var n, r, i = dD(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function dD(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function fD(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function pD(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? fD(Object(n), !0).forEach(function(t) {
			mD(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : fD(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function mD(e, t, n) {
	return (t = hD(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function hD(e) {
	var t = gD(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function gD(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function _D(e) {
	try {
		return e && e.getTotalLength && e.getTotalLength() || 0;
	} catch {
		return 0;
	}
}
function vD(e) {
	var t = 0, n = 0;
	for (var r of e) r.status === "matched" && r.prev.x != null && r.next.x != null && (t += r.next.x - r.prev.x, n++);
	return n > 0 ? t / n : 0;
}
var yD = (e, t) => {
	if (e == null) return [];
	if (t === 1) return e.flatMap((e) => e.status === "removed" ? [] : [e.next]);
	var n = vD(e), r = [];
	for (var i of e) if (i.status === "matched") r.push(pD(pD({}, i.next), {}, {
		x: Ee(i.prev.x, i.next.x, t),
		y: Ee(i.prev.y, i.next.y, t)
	}));
	else if (i.status === "added") {
		if (i.next.x != null) {
			var a = i.next.x - n;
			r.push(pD(pD({}, i.next), {}, {
				x: Ee(a, i.next.x, t),
				y: i.next.y
			}));
		} else r.push(i.next);
	} else if (i.status === "removed" && i.prev.x != null) {
		var o = i.prev.x + n;
		r.push(pD(pD({}, i.prev), {}, {
			x: Ee(i.prev.x, o, t),
			y: i.prev.y
		}));
	}
	return r;
}, bD = {
	fill: "#fff",
	stroke: "#3182bd",
	strokeWidth: 1
}, xD = {
	activeDot: !0,
	animateNewValues: !0,
	animationBegin: 0,
	animationDuration: 1500,
	animationEasing: "ease",
	animationInterpolateFn: yD,
	animationMatchBy: uC,
	connectNulls: !1,
	dot: !0,
	hide: !1,
	isAnimationActive: "auto",
	label: !1,
	legendType: "line",
	shape: VE,
	xAxisId: 0,
	yAxisId: 0,
	zIndex: lh.line,
	type: "linear"
};
function SD(e, t) {
	return e && e !== "none" ? e : t;
}
var CD = (e, t, n) => {
	var r = e.dataKey, i = e.name, a = e.stroke, o = e.fill, s = e.legendType;
	return [{
		inactive: e.hide,
		dataKey: r,
		type: s,
		dot: mw(e.dot, {
			fill: t ?? o,
			stroke: a
		}, n),
		color: a,
		value: yl(i, r),
		payload: e
	}];
}, wD = /*#__PURE__*/ S.memo((e) => {
	var t = e.dataKey, n = e.data, r = e.stroke, i = e.strokeWidth, a = e.fill, o = e.name, s = e.hide, c = e.unit, l = e.formatter, u = e.tooltipType, d = e.id, f = {
		dataDefinedOnItem: n,
		getPosition: je,
		settings: {
			stroke: r,
			strokeWidth: i,
			fill: a,
			dataKey: t,
			nameKey: void 0,
			name: yl(o, t),
			hide: s,
			type: u,
			color: r,
			unit: c,
			formatter: l,
			graphicalItemId: d,
			ignoreDataEntryColors: !0
		}
	};
	return /*#__PURE__*/ S.createElement(nC, { tooltipEntrySettings: f });
});
function TD(e) {
	var t = e.clipPathId, n = e.points, r = e.props, i = r.dot, a = r.dataKey, o = r.dotFill, s = r.needClip, c = r.unthemedColors;
	r.id;
	var l = E(uD(r, oD));
	return /*#__PURE__*/ S.createElement(Ow, {
		points: n,
		dot: i,
		className: "recharts-line-dots",
		dotClassName: "recharts-line-dot",
		dataKey: a,
		baseProps: pD(pD({}, l), {}, { fill: o ?? l.fill }),
		unthemedColors: c,
		needClip: s,
		clipPathId: t
	});
}
function ED(e) {
	var t = e.showLabels, n = e.children, r = e.points, i = (0, S.useMemo)(() => AE(() => r?.map((e) => {
		var t = {
			x: e.x ?? 0,
			y: e.y ?? 0,
			width: 0,
			lowerWidth: 0,
			upperWidth: 0,
			height: 0
		};
		return pD(pD({}, t), {}, {
			value: e.value,
			payload: e.payload,
			viewBox: t,
			parentViewBox: void 0,
			fill: void 0
		});
	})), [r]);
	return /*#__PURE__*/ S.createElement(ES, { value: t ? i : void 0 }, n);
}
function DD(e) {
	var t = e.clipPathId, n = e.pathRef, r = e.points, i = e.props, a = e.animationElapsedTime, o = e.isAnimating, s = e.isEntrance, c = e.visibleLength, l = i.type, u = i.layout, d = i.connectNulls, f = i.needClip, p = i.shape, m = i.strokeDasharray, h = pD(pD({}, O(uD(i, sD))), {}, {
		fill: "none",
		className: "recharts-line-curve",
		clipPath: f ? `url(#clipPath-${t})` : void 0,
		points: r,
		type: l,
		layout: u,
		connectNulls: d,
		strokeDasharray: m ?? i.strokeDasharray,
		pathRef: n,
		animationElapsedTime: a,
		isAnimating: o,
		isEntrance: i.animateNewValues ? s : !1,
		visibleLength: c
	});
	return /*#__PURE__*/ S.createElement(S.Fragment, null, r?.length > 1 && /*#__PURE__*/ S.createElement(tC, {
		option: p,
		DefaultShape: xD.shape,
		shapeProps: h
	}), /*#__PURE__*/ S.createElement(TD, {
		points: r,
		clipPathId: t,
		props: i
	}));
}
function OD(e) {
	var t = e.clipPathId, n = e.props, r = e.pathRef, i = e.previousPointsRef, a = n.points, o = n.isAnimationActive, s = n.animationBegin, c = n.animationDuration, l = n.animationEasing, u = n.animationMatchBy, d = n.animationInterpolateFn, f = n.layout, p = _D(r.current), m = wC(n.onAnimationStart, n.onAnimationEnd), h = m.isAnimating, g = m.handleAnimationStart, _ = m.handleAnimationEnd, v = !h, y = HE(a), b = (0, S.useCallback)((e) => e > 0 && p > 0, [p]);
	return /*#__PURE__*/ S.createElement(ED, {
		points: a,
		showLabels: v
	}, n.children, /*#__PURE__*/ S.createElement(TC, {
		animationInput: a,
		animationIdPrefix: "recharts-line-",
		items: a,
		previousItemsRef: i,
		isAnimationActive: o,
		animationBegin: s,
		animationDuration: c,
		animationEasing: l,
		onAnimationStart: g,
		onAnimationEnd: _,
		animationInterpolateFn: d,
		animationMatchBy: u,
		shouldUpdatePreviousRef: b,
		layout: f
	}, (e, i, a) => {
		var o = h || i < 1, s = o || i >= 1 ? y(i, p) : null, c = o ? s : null;
		return /*#__PURE__*/ S.createElement(DD, {
			props: n,
			points: e,
			clipPathId: t,
			pathRef: r,
			animationElapsedTime: i,
			isAnimating: o,
			isEntrance: a,
			visibleLength: c
		});
	}), /*#__PURE__*/ S.createElement(IS, { label: n.label }));
}
function kD(e) {
	var t = e.clipPathId, n = e.props, r = (0, S.useRef)(null), i = (0, S.useRef)(null);
	return /*#__PURE__*/ S.createElement(OD, {
		props: n,
		clipPathId: t,
		previousPointsRef: r,
		pathRef: i
	});
}
var AD = (e, t) => ({
	x: e.x ?? void 0,
	y: e.y ?? void 0,
	value: e.value,
	errorVal: rl(e.payload, t)
}), jD = class extends S.Component {
	render() {
		var e = this.props, t = e.hide, n = e.dot, r = e.points, i = e.className, a = e.xAxisId, o = e.yAxisId, s = e.top, c = e.left, l = e.width, u = e.height, d = e.id, f = e.needClip, p = e.zIndex;
		if (t) return null;
		var m = y("recharts-line", i), h = d, g = aD(n), _ = g.r, v = g.strokeWidth, b = WS(n), x = _ * 2 + v, C = f ? `url(#clipPath-${b ? "" : "dots-"}${h})` : void 0;
		return /*#__PURE__*/ S.createElement(Sx, { zIndex: p }, /*#__PURE__*/ S.createElement(ie, { className: m }, f && /*#__PURE__*/ S.createElement("defs", null, /*#__PURE__*/ S.createElement(vS, {
			clipPathId: h,
			xAxisId: a,
			yAxisId: o
		}), !b && /*#__PURE__*/ S.createElement("clipPath", { id: `clipPath-dots-${h}` }, /*#__PURE__*/ S.createElement("rect", {
			x: c - x / 2,
			y: s - x / 2,
			width: l + x,
			height: u + x
		}))), /*#__PURE__*/ S.createElement(XE, {
			xAxisId: a,
			yAxisId: o,
			data: r,
			dataPointFormatter: AD,
			errorBarOffset: 0,
			clipPath: f ? `url(#clipPath-${h})` : void 0
		}, /*#__PURE__*/ S.createElement(kS, {
			xAxisId: a,
			yAxisId: o
		}, /*#__PURE__*/ S.createElement(kD, {
			props: this.props,
			clipPathId: h
		})))), /*#__PURE__*/ S.createElement(Iw, {
			activeDot: this.props.activeDot,
			points: r,
			mainColor: this.props.stroke,
			itemDataKey: this.props.dataKey,
			clipPath: C,
			themedActiveStyles: this.props.themedActiveStyles
		}));
	}
};
function MD(e) {
	var t = Er(e, xD), n = t.activeDot, r = t.animateNewValues, i = t.animationBegin, a = t.animationDuration, o = t.animationEasing, s = t.connectNulls, c = t.dot, l = t.hide, u = t.isAnimationActive, d = t.label, f = t.legendType, p = t.xAxisId, m = t.yAxisId, h = t.id, g = uD(t, cD), _ = gS(p, m).needClip, v = q8(), y = Tu(), b = Vl(), x = B((e) => iD(e, p, m, b, h));
	if (y !== "horizontal" && y !== "vertical" || x == null || v == null) return null;
	var C = v.height, w = v.width, T = v.x, E = v.y;
	return /*#__PURE__*/ S.createElement(jD, lD({}, g, {
		id: h,
		connectNulls: s,
		dot: c,
		activeDot: n,
		animateNewValues: r,
		animationBegin: i,
		animationDuration: a,
		animationEasing: o,
		isAnimationActive: u,
		hide: l,
		label: d,
		legendType: f,
		xAxisId: p,
		yAxisId: m,
		points: x,
		layout: y,
		height: C,
		width: w,
		left: T,
		top: E,
		needClip: _
	}));
}
function ND(e) {
	var t = e.layout, n = e.xAxis, r = e.yAxis, i = e.xAxisTicks, a = e.yAxisTicks, o = e.dataKey, s = e.bandSize;
	return e.displayedData.map((e, c) => {
		var l = rl(e, o);
		if (t === "horizontal") return {
			x: dl({
				axis: n,
				ticks: i,
				bandSize: s,
				entry: e,
				index: c
			}),
			y: (Oe(l) ? null : r.scale.map(l)) ?? null,
			value: l,
			payload: e
		};
		var u = Oe(l) ? null : n.scale.map(l), d = dl({
			axis: r,
			ticks: a,
			bandSize: s,
			entry: e,
			index: c
		});
		return {
			x: u ?? null,
			y: d,
			value: l,
			payload: e
		};
	}).filter(Boolean);
}
function PD(e) {
	var t = e.fill, n = pD(pD({}, e), {}, { fill: typeof t == "object" && t ? t.color : t }), r = Nn(), i = Hw({
		dataKey: n.dataKey,
		xAxisId: n.xAxisId ?? xD.xAxisId,
		yAxisId: n.yAxisId ?? xD.yAxisId
	}), a = Vw(i, n), o = H9(a), s = Or(a, n, bD), c = s?.strokeDasharray, l = XC(n), u = aw(a, n), d = Er(pD(pD({}, n), {}, {
		dataKey: i,
		activeDot: n.activeDot,
		legendType: n.legendType ?? hw(n.dot ?? xD.dot, r != null),
		fill: n.fill ?? s?.fill,
		fillOpacity: n.fillOpacity ?? s?.fillOpacity,
		stroke: n.stroke ?? s?.stroke,
		strokeOpacity: n.strokeOpacity ?? s?.strokeOpacity,
		strokeWidth: n.strokeWidth ?? s?.strokeWidth,
		strokeDasharray: n.strokeDasharray ?? (Array.isArray(c) ? c.join(",") : c)
	}), xD), f = n.fill ?? (r == null ? d.fill : SD(d.stroke, s?.fill)), p = Vl(), m = P9(d.stroke);
	return /*#__PURE__*/ S.createElement(DC, {
		id: d.id,
		type: "line"
	}, (e) => /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement(rC, { legendPayload: CD(d, f, r != null) }), /*#__PURE__*/ S.createElement(wD, {
		dataKey: d.dataKey,
		data: d.data,
		stroke: d.stroke,
		strokeWidth: d.strokeWidth,
		fill: d.fill,
		name: d.name,
		hide: d.hide,
		unit: d.unit,
		formatter: d.formatter,
		tooltipType: d.tooltipType,
		id: e
	}), /*#__PURE__*/ S.createElement(PC, {
		type: "line",
		id: e,
		data: d.data,
		xAxisId: d.xAxisId,
		yAxisId: d.yAxisId,
		zAxisId: 0,
		dataKey: d.dataKey,
		hide: d.hide,
		isPanorama: p
	}), /*#__PURE__*/ S.createElement(B9, { value: o }, /*#__PURE__*/ S.createElement(M9, { value: m }, /*#__PURE__*/ S.createElement(MD, lD({}, d, {
		id: e,
		dotFill: f,
		unthemedColors: l,
		themedActiveStyles: u
	}))))));
}
var FD = /*#__PURE__*/ S.memo(PD, Y);
FD.displayName = "Line";
// node_modules/recharts/es6/util/axisPropsAreEqual.js
var ID = ["domain", "range"], LD = ["domain", "range"];
function RD(e, t) {
	if (e == null) return {};
	var n, r, i = zD(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function zD(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function BD(e, t) {
	return e === t ? !0 : Array.isArray(e) && e.length === 2 && Array.isArray(t) && t.length === 2 ? e[0] === t[0] && e[1] === t[1] : !1;
}
function VD(e, t) {
	if (e === t) return !0;
	var n = e.domain, r = e.range, i = RD(e, ID), a = t.domain, o = t.range, s = RD(t, LD);
	return !BD(n, a) || !BD(r, o) ? !1 : Y(i, s);
}
// node_modules/recharts/es6/cartesian/XAxis.js
var HD = ["type"], UD = [
	"dangerouslySetInnerHTML",
	"ticks",
	"scale"
], WD = ["id", "scale"];
function GD() {
	return GD = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, GD.apply(null, arguments);
}
function KD(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function qD(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? KD(Object(n), !0).forEach(function(t) {
			JD(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : KD(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function JD(e, t, n) {
	return (t = YD(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function YD(e) {
	var t = XD(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function XD(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function ZD(e, t) {
	if (e == null) return {};
	var n, r, i = QD(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function QD(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function $D(e) {
	var t = Ki(), n = (0, S.useRef)(null), r = Eu(), i = e.type, a = ZD(e, HD), o = ph(r, "xAxis", i), s = (0, S.useMemo)(() => {
		if (o != null) return qD(qD({}, a), {}, { type: o });
	}, [a, o]);
	return (0, S.useLayoutEffect)(() => {
		s != null && (n.current === null ? t(qh(s)) : n.current !== s && t(Jh({
			prev: n.current,
			next: s
		})), n.current = s);
	}, [s, t]), (0, S.useLayoutEffect)(() => () => {
		n.current &&= (t(Yh(n.current)), null);
	}, [t]), null;
}
var eO = (e) => {
	var t = e.xAxisId, n = e.className, r = e.height, i = e.label, a = (0, S.useRef)(null), o = (0, S.useRef)(null), s = B(zl), c = Vl(), l = Ki(), u = "xAxis", d = B((e) => _6(e, u, t, c)), f = B((e) => o6(e, t)), p = B((e) => d6(e, t)), m = B((e) => m4(e, t)), h = B((e) => {
		var t;
		return !((t = e.chartData.chartData) != null && t.length);
	});
	if ((0, S.useLayoutEffect)(() => {
		h === !1 && r === "auto" && l(eg({
			id: t,
			height: 30
		}));
	}, [
		h,
		r,
		l,
		t
	]), (0, S.useLayoutEffect)(() => {
		if (!(r !== "auto" || !f || oS(i) || /*#__PURE__*/ (0, S.isValidElement)(i) || m == null)) {
			var e = a.current;
			if (e) {
				var n = e.getCalculatedHeight();
				Math.round(f.height) !== Math.round(n) && l(eg({
					id: t,
					height: n
				}));
			}
		}
	}, [
		d,
		f,
		l,
		i,
		t,
		r,
		m
	]), f == null || p == null || m == null) return null;
	e.dangerouslySetInnerHTML, e.ticks, e.scale;
	var g = ZD(e, UD);
	m.id, m.scale;
	var _ = ZD(m, WD);
	return /*#__PURE__*/ S.createElement(rE, GD({}, g, _, {
		ref: a,
		labelRef: o,
		x: p.x,
		y: p.y,
		width: f.width,
		height: f.height,
		className: y(`recharts-${u} ${u}`, n),
		viewBox: s,
		ticks: d,
		axisType: u,
		axisId: t
	}));
}, tO = {
	allowDataOverflow: p4.allowDataOverflow,
	allowDecimals: p4.allowDecimals,
	allowDuplicatedCategory: p4.allowDuplicatedCategory,
	angle: p4.angle,
	axisLine: KT.axisLine,
	height: p4.height,
	hide: !1,
	includeHidden: p4.includeHidden,
	interval: p4.interval,
	label: !1,
	minTickGap: p4.minTickGap,
	mirror: p4.mirror,
	orientation: p4.orientation,
	padding: p4.padding,
	reversed: p4.reversed,
	scale: p4.scale,
	tick: p4.tick,
	tickCount: p4.tickCount,
	tickLine: KT.tickLine,
	tickSize: KT.tickSize,
	type: p4.type,
	niceTicks: p4.niceTicks,
	xAxisId: 0
}, nO = /*#__PURE__*/ S.memo((e) => {
	var t = Er(e, tO);
	return /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement($D, {
		allowDataOverflow: t.allowDataOverflow,
		allowDecimals: t.allowDecimals,
		allowDuplicatedCategory: t.allowDuplicatedCategory,
		angle: t.angle,
		dataKey: t.dataKey,
		domain: t.domain,
		height: t.height,
		hide: t.hide,
		id: t.xAxisId,
		includeHidden: t.includeHidden,
		interval: t.interval,
		minTickGap: t.minTickGap,
		mirror: t.mirror,
		name: t.name,
		orientation: t.orientation,
		padding: t.padding,
		reversed: t.reversed,
		scale: t.scale,
		tick: t.tick,
		tickCount: t.tickCount,
		tickFormatter: t.tickFormatter,
		ticks: t.ticks,
		type: t.type,
		unit: t.unit,
		niceTicks: t.niceTicks
	}), /*#__PURE__*/ S.createElement(eO, t));
}, VD);
nO.displayName = "XAxis";
// node_modules/recharts/es6/cartesian/YAxis.js
var rO = ["type"], iO = [
	"dangerouslySetInnerHTML",
	"ticks",
	"scale"
], aO = ["id", "scale"];
function oO() {
	return oO = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, oO.apply(null, arguments);
}
function sO(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function cO(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? sO(Object(n), !0).forEach(function(t) {
			lO(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : sO(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function lO(e, t, n) {
	return (t = uO(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function uO(e) {
	var t = dO(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function dO(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function fO(e, t) {
	if (e == null) return {};
	var n, r, i = pO(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function pO(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function mO(e) {
	var t = Ki(), n = (0, S.useRef)(null), r = Eu(), i = e.type, a = fO(e, rO), o = ph(r, "yAxis", i), s = (0, S.useMemo)(() => {
		if (o != null) return cO(cO({}, a), {}, { type: o });
	}, [o, a]);
	return (0, S.useLayoutEffect)(() => {
		s != null && (n.current === null ? t(Xh(s)) : n.current !== s && t(Zh({
			prev: n.current,
			next: s
		})), n.current = s);
	}, [s, t]), (0, S.useLayoutEffect)(() => () => {
		n.current &&= (t(Qh(n.current)), null);
	}, [t]), null;
}
function hO(e) {
	var t = e.yAxisId, n = e.className, r = e.width, i = e.label, a = (0, S.useRef)(null), o = (0, S.useRef)(null), s = B(zl), c = Vl(), l = Ki(), u = "yAxis", d = B((e) => p6(e, t)), f = B((e) => f6(e, t)), p = B((e) => _6(e, u, t, c)), m = B((e) => _4(e, t)), h = B((e) => {
		var t;
		return !((t = e.chartData.chartData) != null && t.length);
	}), g = (0, S.useCallback)(() => l($h({
		id: t,
		width: 60
	})), [l, t]), _ = (0, S.useRef)(g);
	if (_.current = g, (0, S.useLayoutEffect)(() => {
		h === !1 && r === "auto" && _.current();
	}, [
		h,
		r,
		g
	]), (0, S.useLayoutEffect)(() => {
		if (!(r !== "auto" || !d || oS(i) || /*#__PURE__*/ (0, S.isValidElement)(i) || m == null)) {
			var e = a.current;
			if (e) {
				var n = e.getCalculatedWidth();
				Math.round(d.width) !== Math.round(n) && l($h({
					id: t,
					width: n
				}));
			}
		}
	}, [
		p,
		d,
		l,
		i,
		t,
		r,
		m
	]), d == null || f == null || m == null) return null;
	e.dangerouslySetInnerHTML, e.ticks, e.scale;
	var v = fO(e, iO);
	m.id, m.scale;
	var b = fO(m, aO);
	return /*#__PURE__*/ S.createElement(rE, oO({}, v, b, {
		ref: a,
		labelRef: o,
		x: f.x,
		y: f.y,
		tickTextProps: r === "auto" ? { width: void 0 } : { width: r },
		width: d.width,
		height: d.height,
		className: y(`recharts-${u} ${u}`, n),
		viewBox: s,
		ticks: p,
		axisType: u,
		axisId: t
	}));
}
var gO = {
	allowDataOverflow: g4.allowDataOverflow,
	allowDecimals: g4.allowDecimals,
	allowDuplicatedCategory: g4.allowDuplicatedCategory,
	angle: g4.angle,
	axisLine: KT.axisLine,
	hide: !1,
	includeHidden: g4.includeHidden,
	interval: g4.interval,
	label: !1,
	minTickGap: g4.minTickGap,
	mirror: g4.mirror,
	orientation: g4.orientation,
	padding: g4.padding,
	reversed: g4.reversed,
	scale: g4.scale,
	tick: g4.tick,
	tickCount: g4.tickCount,
	tickLine: KT.tickLine,
	tickSize: KT.tickSize,
	type: g4.type,
	niceTicks: g4.niceTicks,
	width: g4.width,
	yAxisId: 0
}, _O = /*#__PURE__*/ S.memo((e) => {
	var t = Er(e, gO);
	return /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement(mO, {
		interval: t.interval,
		id: t.yAxisId,
		scale: t.scale,
		type: t.type,
		domain: t.domain,
		allowDataOverflow: t.allowDataOverflow,
		dataKey: t.dataKey,
		allowDuplicatedCategory: t.allowDuplicatedCategory,
		allowDecimals: t.allowDecimals,
		tickCount: t.tickCount,
		padding: t.padding,
		includeHidden: t.includeHidden,
		reversed: t.reversed,
		ticks: t.ticks,
		width: t.width,
		orientation: t.orientation,
		mirror: t.mirror,
		hide: t.hide,
		unit: t.unit,
		name: t.name,
		angle: t.angle,
		minTickGap: t.minTickGap,
		tick: t.tick,
		tickFormatter: t.tickFormatter,
		niceTicks: t.niceTicks
	}), /*#__PURE__*/ S.createElement(hO, t));
}, VD);
_O.displayName = "YAxis";
var vO = H([
	(e, t) => t,
	J,
	kh,
	zh,
	Qb,
	e8,
	N8,
	q
], G8);
// node_modules/recharts/es6/util/getRelativeCoordinate.js
function yO(e) {
	return "getBBox" in e.currentTarget && typeof e.currentTarget.getBBox == "function";
}
function bO(e) {
	var t = e.currentTarget.getBoundingClientRect(), n, r;
	if (yO(e)) {
		var i = e.currentTarget.getBBox();
		n = i.width > 0 ? t.width / i.width : 1, r = i.height > 0 ? t.height / i.height : 1;
	} else {
		var a = e.currentTarget;
		n = a.offsetWidth > 0 ? t.width / a.offsetWidth : 1, r = a.offsetHeight > 0 ? t.height / a.offsetHeight : 1;
	}
	var o = (e, i) => ({
		relativeX: Math.round((e - t.left) / n),
		relativeY: Math.round((i - t.top) / r)
	});
	return "touches" in e ? Array.from(e.touches).map((e) => o(e.clientX, e.clientY)) : o(e.clientX, e.clientY);
}
// node_modules/recharts/es6/state/mouseEventsMiddleware.js
var xO = ws("mouseClick"), SO = Mc();
SO.startListening({
	actionCreator: xO,
	effect: (e, t) => {
		var n = e.payload, r = vO(t.getState(), bO(n));
		r?.activeIndex != null && t.dispatch(R6({
			activeIndex: r.activeIndex,
			activeDataKey: void 0,
			activeCoordinate: r.activeCoordinate
		}));
	}
});
var CO = ws("mouseMove");
function wO() {
	var e = Mc(), t = null, n = null, r = null;
	return e.startListening({
		actionCreator: I6,
		effect: () => {
			t !== null && (cancelAnimationFrame(t), t = null), n !== null && (clearTimeout(n), n = null), r = null;
		}
	}), e.startListening({
		actionCreator: CO,
		effect: (e, i) => {
			var a = e.payload, o = i.getState().eventSettings, s = o.throttleDelay, c = o.throttledEvents, l = c === "all" || c?.includes("mousemove");
			t !== null && (cancelAnimationFrame(t), t = null), n === null || typeof s == "number" && l || (clearTimeout(n), n = null), r = bO(a);
			var u = () => {
				var e = i.getState(), a = w6(e, e.tooltip.settings.shared);
				if (!r) t = null, n = null;
				else {
					if (a === "axis") {
						var o = vO(e, r);
						o?.activeIndex == null ? i.dispatch(I6()) : i.dispatch(L6({
							activeIndex: o.activeIndex,
							activeDataKey: void 0,
							activeCoordinate: o.activeCoordinate
						}));
					}
					t = null, n = null;
				}
			};
			l ? s === "raf" ? t = requestAnimationFrame(u) : typeof s == "number" && n === null && (n = setTimeout(u, s)) : u();
		}
	}), e;
}
// node_modules/recharts/es6/state/reduxDevtoolsJsonStringifyReplacer.js
function TO(e, t) {
	return t instanceof HTMLElement ? `HTMLElement <${t.tagName} class="${t.className}">` : t === window ? "global.window" : e === "children" && typeof t == "object" && t ? "<<CHILDREN>>" : t;
}
// node_modules/recharts/es6/state/rootPropsSlice.js
var EO = {
	accessibilityLayer: !0,
	barCategoryGap: "10%",
	barGap: 4,
	barSize: void 0,
	className: void 0,
	maxBarSize: void 0,
	stackOffset: "none",
	syncId: void 0,
	syncMethod: "index",
	baseValue: void 0,
	reverseStackOrder: !1
}, DO = Ks({
	name: "rootProps",
	initialState: EO,
	reducers: { updateOptions: (e, t) => {
		e.accessibilityLayer = t.payload.accessibilityLayer, e.barCategoryGap = t.payload.barCategoryGap, e.barGap = t.payload.barGap ?? EO.barGap, e.barSize = t.payload.barSize, e.maxBarSize = t.payload.maxBarSize, e.stackOffset = t.payload.stackOffset, e.syncId = t.payload.syncId, e.syncMethod = t.payload.syncMethod, e.className = t.payload.className, e.baseValue = t.payload.baseValue, e.reverseStackOrder = t.payload.reverseStackOrder;
	} }
}), OO = DO.reducer, kO = DO.actions.updateOptions, AO = Ks({
	name: "polarOptions",
	initialState: null,
	reducers: { updatePolarOptions: (e, t) => e === null ? t.payload : (e.startAngle = t.payload.startAngle, e.endAngle = t.payload.endAngle, e.cx = t.payload.cx, e.cy = t.payload.cy, e.innerRadius = t.payload.innerRadius, e.outerRadius = t.payload.outerRadius, e) }
});
AO.actions.updatePolarOptions;
var jO = AO.reducer, MO = ws("keyDown"), NO = ws("focus"), PO = ws("blur"), FO = Mc(), IO = null, LO = null, RO = null;
FO.startListening({
	actionCreator: MO,
	effect: (e, t) => {
		RO = e.payload, IO !== null && (cancelAnimationFrame(IO), IO = null);
		var n = t.getState().eventSettings, r = n.throttleDelay, i = n.throttledEvents, a = i === "all" || i.includes("keydown");
		LO === null || typeof r == "number" && a || (clearTimeout(LO), LO = null);
		var o = () => {
			try {
				var e = t.getState();
				if (e.rootProps.accessibilityLayer === !1) return;
				var n = e.tooltip.keyboardInteraction, r = RO;
				if (r !== "ArrowRight" && r !== "ArrowLeft" && r !== "Enter") return;
				var i = $6(n, Vb(e), Y4(e), Xb(e)), a = i == null ? -1 : Number(i), o = !Number.isFinite(a) || a < 0, s = e8(e), c = Vb(e), l = w6(e, e.tooltip.settings.shared);
				if (r === "Enter") {
					if (o) return;
					var u = R8(e, l, "hover", String(n.index));
					t.dispatch(B6({
						active: !n.active,
						activeIndex: n.index,
						activeCoordinate: u
					}));
					return;
				}
				var d = b6(e) === "left-to-right" ? 1 : -1, f = r === "ArrowRight" ? 1 : -1, p;
				if (o) {
					var m = Y4(e), h = Xb(e), g = f * d, _ = (e) => ({
						active: !1,
						index: String(e),
						dataKey: void 0,
						graphicalItemId: void 0,
						coordinate: void 0
					});
					if (p = -1, g > 0) {
						for (var v = 0; v < c.length; v++) if ($6(_(v), c, m, h) != null) {
							p = v;
							break;
						}
					} else for (var y = c.length - 1; y >= 0; y--) if ($6(_(y), c, m, h) != null) {
						p = y;
						break;
					}
					if (p < 0) return;
				} else {
					p = a + f * d;
					var b = s?.length || c.length;
					if (b === 0 || p >= b || p < 0) return;
				}
				var x = R8(e, l, "hover", String(p));
				t.dispatch(B6({
					active: !0,
					activeIndex: p.toString(),
					activeCoordinate: x
				}));
			} finally {
				IO = null, LO = null;
			}
		};
		a ? r === "raf" ? IO = requestAnimationFrame(o) : typeof r == "number" && LO === null && (o(), RO = null, LO = setTimeout(() => {
			RO ? o() : (LO = null, IO = null);
		}, r)) : o();
	}
}), FO.startListening({
	actionCreator: NO,
	effect: (e, t) => {
		var n = t.getState();
		if (n.rootProps.accessibilityLayer !== !1) {
			var r = n.tooltip.keyboardInteraction;
			if (!r.active && r.index == null) {
				var i = "0", a = R8(n, w6(n, n.tooltip.settings.shared), "hover", String(i));
				t.dispatch(B6({
					active: !0,
					activeIndex: i,
					activeCoordinate: a
				}));
			}
		}
	}
}), FO.startListening({
	actionCreator: PO,
	effect: (e, t) => {
		var n = t.getState();
		if (n.rootProps.accessibilityLayer !== !1) {
			var r = n.tooltip.keyboardInteraction;
			r.active && t.dispatch(B6({
				active: !1,
				activeIndex: r.index,
				activeCoordinate: r.coordinate
			}));
		}
	}
});
// node_modules/recharts/es6/util/createEventProxy.js
function zO(e) {
	e.persist();
	var t = e.currentTarget;
	return new Proxy(e, { get: (e, n) => {
		if (n === "currentTarget") return t;
		var r = Reflect.get(e, n);
		return typeof r == "function" ? r.bind(e) : r;
	} });
}
// node_modules/recharts/es6/state/externalEventsMiddleware.js
var BO = ws("externalEvent");
function VO() {
	var e = Mc(), t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
	return e.startListening({
		actionCreator: BO,
		effect: (e, i) => {
			var a = e.payload, o = a.handler, s = a.reactEvent;
			if (o != null) {
				var c = s.type, l = zO(s);
				r.set(c, {
					handler: o,
					reactEvent: l
				});
				var u = t.get(c);
				u !== void 0 && (cancelAnimationFrame(u), t.delete(c));
				var d = i.getState().eventSettings, f = d.throttleDelay, p = d.throttledEvents, m = p === "all" || p?.includes(c), h = n.get(c);
				h === void 0 || typeof f == "number" && m || (clearTimeout(h), n.delete(c));
				var g = () => {
					var e = r.get(c);
					try {
						if (!e) return;
						var a = e.handler, o = e.reactEvent, s = i.getState(), l = {
							activeCoordinate: u8(s),
							activeDataKey: s8(s),
							activeIndex: a8(s),
							activeLabel: o8(s),
							activeTooltipIndex: a8(s),
							isTooltipActive: d8(s)
						};
						a && a(l, o);
					} finally {
						t.delete(c), n.delete(c), r.delete(c);
					}
				};
				if (!m) g();
				else if (f === "raf") {
					var _ = requestAnimationFrame(g);
					t.set(c, _);
				} else if (typeof f == "number") {
					if (!n.has(c)) {
						g();
						var v = setTimeout(g, f);
						n.set(c, v);
					}
				} else g();
			}
		}
	}), e;
}
var HO = H([
	H([lb], (e) => e.tooltipItemPayloads),
	(e, t) => t,
	(e, t, n) => n
], (e, t, n) => {
	if (t != null) {
		var r = e.find((e) => e.settings.graphicalItemId === n);
		if (r != null) {
			var i = r.getPosition;
			if (i != null) return i(t);
		}
	}
}), UO = ws("touchMove");
function WO() {
	var e = Mc(), t = null, n = null, r = null, i = null;
	return e.startListening({
		actionCreator: UO,
		effect: (e, a) => {
			var o = e.payload;
			if (o.touches != null && o.touches.length !== 0) {
				i = zO(o);
				var s = a.getState().eventSettings, c = s.throttleDelay, l = s.throttledEvents, u = l === "all" || l.includes("touchmove");
				t !== null && (cancelAnimationFrame(t), t = null), n === null || typeof c == "number" && u || (clearTimeout(n), n = null), r = Array.from(o.touches).map((e) => bO({
					clientX: e.clientX,
					clientY: e.clientY,
					currentTarget: o.currentTarget
				}));
				var d = () => {
					try {
						if (i == null) return;
						var e = a.getState(), o = w6(e, e.tooltip.settings.shared);
						if (o === "axis") {
							var s = r?.[0];
							if (s == null) return;
							var c = vO(e, s);
							c?.activeIndex != null && a.dispatch(L6({
								activeIndex: c.activeIndex,
								activeDataKey: void 0,
								activeCoordinate: c.activeCoordinate
							}));
						} else if (o === "item") {
							var l = i.touches[0];
							if (document.elementFromPoint == null || l == null) return;
							var u = document.elementFromPoint(l.clientX, l.clientY);
							if (!u || !u.getAttribute) return;
							var d = u.getAttribute(Dl), f = u.getAttribute("data-recharts-item-id") ?? void 0, p = Lb(e).find((e) => e.id === f);
							if (d == null || p == null || f == null) return;
							var m = p.dataKey, h = HO(e, d, f);
							a.dispatch(F6({
								activeDataKey: m,
								activeIndex: d,
								activeCoordinate: h,
								activeGraphicalItemId: f
							}));
						}
					} finally {
						t = null, n = null;
					}
				};
				u ? c === "raf" ? t = requestAnimationFrame(d) : typeof c == "number" && n === null && (d(), i = null, n = setTimeout(() => {
					i ? d() : (n = null, t = null);
				}, c)) : d();
			}
		}
	}), e;
}
// node_modules/recharts/es6/state/eventSettingsSlice.js
var GO = {
	throttleDelay: "raf",
	throttledEvents: [
		"mousemove",
		"touchmove",
		"pointermove",
		"scroll",
		"wheel"
	]
}, KO = Ks({
	name: "eventSettings",
	initialState: GO,
	reducers: { setEventSettings: (e, t) => {
		t.payload.throttleDelay != null && (e.throttleDelay = t.payload.throttleDelay), t.payload.throttledEvents != null && (e.throttledEvents = G(t.payload.throttledEvents));
	} }
}), qO = KO.actions.setEventSettings, JO = KO.reducer, YO = Ks({
	name: "zoom",
	initialState: {
		x: gg,
		y: gg
	},
	reducers: {
		setAxisViewport(e, t) {
			var n = t.payload, r = n.dimension, i = Cg(n.viewport);
			Sg(e[r], i) || (e[r] = i);
		},
		setZoom(e, t) {
			var n = Cg(t.payload.x), r = Cg(t.payload.y);
			Sg(e.x, n) || (e.x = n), Sg(e.y, r) || (e.y = r);
		},
		resetZoom(e) {
			Sg(e.x, gg) || (e.x = gg), Sg(e.y, gg) || (e.y = gg);
		}
	}
}), XO = YO.actions;
XO.setAxisViewport, XO.setZoom, XO.resetZoom;
var ZO = YO.reducer, QO = Ks({
	name: "zoomSettings",
	initialState: {
		limits: null,
		axis: null
	},
	reducers: {
		setZoomLimits(e, t) {
			var n = t.payload;
			(e.limits?.minZoom !== n?.minZoom || e.limits?.maxZoom !== n?.maxZoom) && (e.limits = n);
		},
		setZoomAxis(e, t) {
			e.axis = t.payload;
		}
	}
}), $O = QO.actions;
$O.setZoomAxis, $O.setZoomLimits;
// node_modules/recharts/es6/state/store.js
var ek = Va({
	brush: Kw,
	cartesianAxis: tg,
	chartData: Bm,
	errorBars: GE,
	eventSettings: JO,
	graphicalItems: NC,
	layout: Bc,
	legend: Fu,
	options: Bx,
	polarAxis: HS,
	polarOptions: jO,
	referenceElements: Zw,
	renderedTicks: AT,
	rootProps: OO,
	tooltip: V6,
	zIndex: bx,
	zoom: ZO,
	zoomSettings: QO.reducer
});
function tk(e) {
	typeof window < "u" && window.requestAnimationFrame ? window.requestAnimationFrame(e) : setTimeout(e, 10);
}
var nk = function(e) {
	var t = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : "Chart";
	return Is({
		reducer: ek,
		preloadedState: e,
		middleware: (e) => e({
			serializableCheck: !1,
			immutableCheck: ![
				"commonjs",
				"es6",
				"production"
			].includes("es6")
		}).concat([
			SO.middleware,
			wO().middleware,
			FO.middleware,
			VO().middleware,
			WO().middleware
		]),
		enhancers: (e) => {
			var t = e;
			return typeof e == "function" && (t = e()), t.concat(Ps({
				type: "callback",
				queueNotification: tk
			}));
		},
		devTools: Dd.devToolsEnabled && {
			serialize: { replacer: TO },
			name: `recharts-${t}`
		}
	});
};
// node_modules/recharts/es6/state/RechartsStoreProvider.js
function rk(e) {
	var t = e.preloadedState, n = e.children, r = e.reduxStoreName, i = Vl(), a = (0, S.useRef)(null);
	if (i) return n;
	a.current ??= nk(t, r);
	var o = Ui;
	return /*#__PURE__*/ S.createElement(Xu, {
		context: o,
		store: a.current
	}, n);
}
// node_modules/recharts/es6/state/ReportMainChartProps.js
function ik(e) {
	var t = e.layout, n = e.margin, r = Ki(), i = Vl();
	return (0, S.useEffect)(() => {
		i || (r(Lc(t)), r(Ic(n)));
	}, [
		r,
		i,
		t,
		n
	]), null;
}
var ak = /*#__PURE__*/ (0, S.memo)(ik, Y);
// node_modules/recharts/es6/state/ReportChartProps.js
function ok(e) {
	var t = Ki();
	return (0, S.useEffect)(() => {
		t(kO(e));
	}, [t, e]), null;
}
var sk = /*#__PURE__*/ (0, S.memo)((e) => {
	var t = Ki();
	return (0, S.useEffect)(() => {
		t(qO(e));
	}, [t, e]), null;
}, Y);
// node_modules/recharts/es6/zIndex/ZIndexPortal.js
function ck(e) {
	var t = e.zIndex, n = e.isPanorama, r = (0, S.useRef)(null), i = Ki();
	return (0, S.useLayoutEffect)(() => (r.current && i(vx({
		zIndex: t,
		element: r.current,
		isPanorama: n
	})), () => {
		i(yx({
			zIndex: t,
			isPanorama: n
		}));
	}), [
		i,
		t,
		n
	]), /*#__PURE__*/ S.createElement("g", {
		ref: r,
		tabIndex: -1,
		style: { outline: "none" },
		className: `recharts-zIndex-layer_${t}`
	});
}
function lk(e) {
	var t = e.children, n = e.isPanorama, r = B(ax);
	if (!r || r.length === 0) return t;
	var i = r.filter((e) => e < 0), a = r.filter((e) => e > 0);
	return /*#__PURE__*/ S.createElement(S.Fragment, null, i.map((e) => /*#__PURE__*/ S.createElement(ck, {
		key: e,
		zIndex: e,
		isPanorama: n
	})), t, a.map((e) => /*#__PURE__*/ S.createElement(ck, {
		key: e,
		zIndex: e,
		isPanorama: n
	})));
}
// node_modules/recharts/es6/container/RootSurface.js
var uk = ["children"];
function dk(e, t) {
	if (e == null) return {};
	var n, r, i = fk(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function fk(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
function pk() {
	return pk = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, pk.apply(null, arguments);
}
var mk = {
	width: "100%",
	height: "100%",
	display: "block"
}, hk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = Cu(), r = wu(), i = Xd();
	if (!Hc(n) || !Hc(r)) return null;
	var a = e.children, o = e.otherAttributes, s = e.title, c = e.desc, l, u;
	return o != null && (l = typeof o.tabIndex == "number" ? o.tabIndex : i ? 0 : void 0, u = typeof o.role == "string" ? o.role : i ? "application" : void 0), /*#__PURE__*/ S.createElement(ee, pk({}, o, {
		title: s,
		desc: c,
		role: u,
		tabIndex: l,
		width: n,
		height: r,
		style: mk,
		ref: t
	}), a);
}), gk = (e) => {
	var t = e.children, n = B(Ul);
	if (!n) return null;
	var r = n.width, i = n.height, a = n.y, o = n.x;
	return /*#__PURE__*/ S.createElement(ee, {
		width: r,
		height: i,
		x: o,
		y: a
	}, t);
}, _k = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.children, r = dk(e, uk);
	return Vl() ? /*#__PURE__*/ S.createElement(gk, null, /*#__PURE__*/ S.createElement(lk, { isPanorama: !0 }, n)) : /*#__PURE__*/ S.createElement(hk, pk({ ref: t }, r), /*#__PURE__*/ S.createElement(lk, { isPanorama: !1 }, n));
});
// node_modules/recharts/es6/util/useReportScale.js
function vk(e, t) {
	return Ck(e) || Sk(e, t) || bk(e, t) || yk();
}
function yk() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function bk(e, t) {
	if (e) {
		if (typeof e == "string") return xk(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? xk(e, t) : void 0;
	}
}
function xk(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Sk(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Ck(e) {
	if (Array.isArray(e)) return e;
}
function wk() {
	var e = Ki(), t = vk((0, S.useState)(null), 2), n = t[0], r = t[1];
	return (0, S.useEffect)(() => {
		if (n != null) {
			var t = n.getBoundingClientRect().width / n.offsetWidth;
			K(t) && e(zc(t));
		}
	}, [n, e]), r;
}
// node_modules/recharts/es6/chart/RechartsWrapper.js
var Tk = [
	"observe",
	"initialWidth",
	"initialHeight"
];
function Ek(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Dk(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? Ek(Object(n), !0).forEach(function(t) {
			Ok(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : Ek(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function Ok(e, t, n) {
	return (t = kk(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function kk(e) {
	var t = Ak(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function Ak(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function jk() {
	return jk = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, jk.apply(null, arguments);
}
function Mk(e, t) {
	return Lk(e) || Ik(e, t) || Pk(e, t) || Nk();
}
function Nk() {
	throw TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function Pk(e, t) {
	if (e) {
		if (typeof e == "string") return Fk(e, t);
		var n = {}.toString.call(e).slice(8, -1);
		return n === "Object" && e.constructor && (n = e.constructor.name), n === "Map" || n === "Set" ? Array.from(e) : n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n) ? Fk(e, t) : void 0;
	}
}
function Fk(e, t) {
	(t == null || t > e.length) && (t = e.length);
	for (var n = 0, r = Array(t); n < t; n++) r[n] = e[n];
	return r;
}
function Ik(e, t) {
	var n = e == null ? null : typeof Symbol < "u" && e[Symbol.iterator] || e["@@iterator"];
	if (n != null) {
		var r, i, a, o, s = [], c = !0, l = !1;
		try {
			if (a = (n = n.call(e)).next, t === 0) {
				if (Object(n) !== n) return;
				c = !1;
			} else for (; !(c = (r = a.call(n)).done) && (s.push(r.value), s.length !== t); c = !0);
		} catch (e) {
			l = !0, i = e;
		} finally {
			try {
				if (!c && n.return != null && (o = n.return(), Object(o) !== o)) return;
			} finally {
				if (l) throw i;
			}
		}
		return s;
	}
}
function Lk(e) {
	if (Array.isArray(e)) return e;
}
function Rk(e, t) {
	if (e == null) return {};
	var n, r, i = zk(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function zk(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var Bk = () => ($x(), null);
function Vk(e) {
	if (typeof e == "number") return e;
	if (typeof e == "string") {
		var t = parseFloat(e);
		if (!Number.isNaN(t)) return t;
	}
	return 0;
}
var Hk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.observe, r = e.initialWidth, i = e.initialHeight, a = Rk(e, Tk), o = Mk(Na({
		box: "content-box",
		initialSize: {
			width: r,
			height: i
		},
		observe: n,
		measureWithoutResizeObserver: !1
	}), 2), s = o[0], c = o[1], l = (0, S.useCallback)((e) => {
		typeof t == "function" && t(e), c(e);
	}, [t, c]);
	return /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement(ku, {
		width: s.width,
		height: s.height
	}), /*#__PURE__*/ S.createElement("div", jk({ ref: l }, a)));
}), Uk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => /*#__PURE__*/ S.createElement(Hk, jk({}, e, {
	ref: t,
	observe: !0,
	initialWidth: Vk(e.style?.width),
	initialHeight: Vk(e.style?.height)
}))), Wk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => /*#__PURE__*/ S.createElement(Hk, jk({}, e, {
	ref: t,
	observe: !1,
	initialWidth: Vk(e.width),
	initialHeight: Vk(e.height)
})));
function Gk(e) {
	return e instanceof Element && e.matches("svg.recharts-surface");
}
var Kk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.width, r = e.height;
	return /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement(ku, {
		width: n,
		height: r
	}), /*#__PURE__*/ S.createElement("div", jk({ ref: t }, e)));
}), qk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.width, r = e.height;
	return typeof n == "string" || typeof r == "string" ? /*#__PURE__*/ S.createElement(Wk, jk({}, e, { ref: t })) : typeof n == "number" && typeof r == "number" ? /*#__PURE__*/ S.createElement(Kk, jk({}, e, {
		width: n,
		height: r,
		ref: t
	})) : /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement(ku, {
		width: n,
		height: r
	}), /*#__PURE__*/ S.createElement("div", jk({ ref: t }, e)));
});
function Jk(e) {
	return e ? Uk : qk;
}
var Yk = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n, r, i = e.children, a = e.className, o = e.height, s = e.onClick, c = e.onContextMenu, l = e.onDoubleClick, u = e.onMouseDown, d = e.onMouseEnter, f = e.onMouseLeave, p = e.onMouseMove, m = e.onMouseUp, h = e.onTouchEnd, g = e.onTouchMove, _ = e.onTouchStart, v = e.style, b = e.width, x = e.responsive, C = e.dispatchTouchEvents, w = C === void 0 || C, T = (0, S.useRef)(null), E = Ki(), D = B((e) => e.tooltip.settings.trigger === "hover" && w6(e, e.tooltip.settings.shared) === "axis"), O = (0, S.useRef)(null);
	(0, S.useEffect)(() => () => {
		var e;
		(e = O.current) == null || e.abort(), O.current = null;
	}, []);
	var k = B((e) => e.rootProps.accessibilityLayer !== !1), A = Mk((0, S.useState)(null), 2), j = A[0], M = A[1], N = Mk((0, S.useState)(null), 2), ee = N[0], P = N[1], te = wk(), ne = Nn(), re = _u(), ie = re?.width > 0 ? re.width : b, ae = re?.height > 0 ? re.height : o, oe = (0, S.useCallback)((e) => {
		te(e), typeof t == "function" && t(e), e != null && (M(e), P(e), T.current = e);
	}, [
		te,
		t,
		M,
		P
	]), se = (0, S.useCallback)((e) => {
		if (D && "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "touch") {
			var t, n = e.currentTarget;
			(t = O.current) == null || t.abort();
			var r = new AbortController();
			O.current = r;
			var i = (e) => {
				e.composedPath().includes(n) || (r.abort(), O.current = null, E(I6()));
			}, a = {
				capture: !0,
				signal: r.signal
			};
			n.ownerDocument.addEventListener("pointerdown", i, a), n.ownerDocument.addEventListener("pointermove", i, a);
		}
		E(xO(e)), E(BO({
			handler: s,
			reactEvent: e
		}));
	}, [
		E,
		s,
		D
	]), ce = (0, S.useCallback)((e) => {
		E(CO(e)), E(BO({
			handler: d,
			reactEvent: e
		}));
	}, [E, d]), le = (0, S.useCallback)((e) => {
		O.current || E(I6()), E(BO({
			handler: f,
			reactEvent: e
		}));
	}, [E, f]), ue = (0, S.useCallback)((e) => {
		E(CO(e)), E(BO({
			handler: p,
			reactEvent: e
		}));
	}, [E, p]), de = (0, S.useCallback)(() => {
		E(NO());
	}, [E]), fe = (0, S.useCallback)(() => {
		E(PO());
	}, [E]), pe = (0, S.useCallback)((e) => {
		e.altKey || e.ctrlKey || e.metaKey || (k && Gk(e.target) && (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Enter") && e.preventDefault(), E(MO(e.key)));
	}, [E, k]), me = (0, S.useCallback)((e) => {
		E(BO({
			handler: c,
			reactEvent: e
		}));
	}, [E, c]), he = (0, S.useCallback)((e) => {
		E(BO({
			handler: l,
			reactEvent: e
		}));
	}, [E, l]), F = (0, S.useCallback)((e) => {
		E(BO({
			handler: u,
			reactEvent: e
		}));
	}, [E, u]), I = (0, S.useCallback)((e) => {
		E(BO({
			handler: m,
			reactEvent: e
		}));
	}, [E, m]), ge = (0, S.useCallback)((e) => {
		E(BO({
			handler: _,
			reactEvent: e
		}));
	}, [E, _]), _e = (0, S.useCallback)((e) => {
		w && E(UO(e)), E(BO({
			handler: g,
			reactEvent: e
		}));
	}, [
		E,
		w,
		g
	]), ve = (0, S.useCallback)((e) => {
		E(BO({
			handler: h,
			reactEvent: e
		}));
	}, [E, h]), ye = Jk(x);
	return /*#__PURE__*/ S.createElement(Nx.Provider, { value: j }, /*#__PURE__*/ S.createElement(Ve.Provider, { value: ee }, /*#__PURE__*/ S.createElement(ye, {
		width: ie ?? v?.width ?? (ne == null || (n = ne.chart) == null ? void 0 : n.width),
		height: ae ?? v?.height ?? (ne == null || (r = ne.chart) == null ? void 0 : r.height),
		className: y("recharts-wrapper", a),
		style: Dk(Dk(Dk(Dk({
			position: "relative",
			cursor: "default"
		}, ne?.chart), ie == null ? {} : { width: ie }), ae == null ? {} : { height: ae }), v),
		onClick: se,
		onContextMenu: me,
		onDoubleClick: he,
		onFocus: de,
		onBlur: fe,
		onKeyDown: pe,
		onMouseDown: F,
		onMouseEnter: ce,
		onMouseLeave: le,
		onMouseMove: ue,
		onMouseUp: I,
		onTouchEnd: ve,
		onTouchMove: _e,
		onTouchStart: ge,
		ref: oe
	}, /*#__PURE__*/ S.createElement(Bk, null), i)));
}), Xk = [
	"width",
	"height",
	"responsive",
	"children",
	"className",
	"style",
	"compact",
	"title",
	"desc"
];
function Zk(e, t) {
	if (e == null) return {};
	var n, r, i = Qk(e, t);
	if (Object.getOwnPropertySymbols) {
		var a = Object.getOwnPropertySymbols(e);
		for (r = 0; r < a.length; r++) n = a[r], t.indexOf(n) === -1 && {}.propertyIsEnumerable.call(e, n) && (i[n] = e[n]);
	}
	return i;
}
function Qk(e, t) {
	if (e == null) return {};
	var n = {};
	for (var r in e) if ({}.hasOwnProperty.call(e, r)) {
		if (t.indexOf(r) !== -1) continue;
		n[r] = e[r];
	}
	return n;
}
var $k = /*#__PURE__*/ (0, S.forwardRef)((e, t) => {
	var n = e.width, r = e.height, i = e.responsive, a = e.children, o = e.className, s = e.style, c = e.compact, l = e.title, u = e.desc, d = E(Zk(e, Xk));
	return c ? /*#__PURE__*/ S.createElement(S.Fragment, null, /*#__PURE__*/ S.createElement(ku, {
		width: n,
		height: r
	}), /*#__PURE__*/ S.createElement(_k, {
		otherAttributes: d,
		title: l,
		desc: u
	}, a)) : /*#__PURE__*/ S.createElement(Yk, {
		className: o,
		style: s,
		width: n,
		height: r,
		responsive: i ?? !1,
		onClick: e.onClick,
		onMouseLeave: e.onMouseLeave,
		onMouseEnter: e.onMouseEnter,
		onMouseMove: e.onMouseMove,
		onMouseDown: e.onMouseDown,
		onMouseUp: e.onMouseUp,
		onContextMenu: e.onContextMenu,
		onDoubleClick: e.onDoubleClick,
		onTouchStart: e.onTouchStart,
		onTouchMove: e.onTouchMove,
		onTouchEnd: e.onTouchEnd
	}, /*#__PURE__*/ S.createElement(_k, {
		otherAttributes: d,
		title: l,
		desc: u,
		ref: t
	}, /*#__PURE__*/ S.createElement(nx, null, a)));
});
// node_modules/recharts/es6/chart/CartesianChart.js
function eA() {
	return eA = Object.assign ? Object.assign.bind() : function(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t];
			for (var r in n) ({}).hasOwnProperty.call(n, r) && (e[r] = n[r]);
		}
		return e;
	}, eA.apply(null, arguments);
}
function tA(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function nA(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? tA(Object(n), !0).forEach(function(t) {
			rA(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : tA(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function rA(e, t, n) {
	return (t = iA(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function iA(e) {
	var t = aA(e, "string");
	return typeof t == "symbol" ? t : t + "";
}
function aA(e, t) {
	if (typeof e != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (typeof r != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
var oA = nA({
	accessibilityLayer: !0,
	barCategoryGap: "10%",
	barGap: 4,
	layout: "horizontal",
	margin: {
		top: 5,
		right: 5,
		bottom: 5,
		left: 5
	},
	responsive: !1,
	reverseStackOrder: !1,
	stackOffset: "none",
	syncMethod: "index"
}, GO), sA = /*#__PURE__*/ (0, S.forwardRef)(function(e, t) {
	var n = Er(e.categoricalChartProps, oA), r = e.chartName, i = e.defaultTooltipEventType, a = e.validateTooltipEventTypes, o = e.tooltipPayloadSearcher, s = e.categoricalChartProps, c = {
		chartName: r,
		defaultTooltipEventType: i,
		validateTooltipEventTypes: a,
		tooltipPayloadSearcher: o,
		eventEmitter: void 0
	};
	return /*#__PURE__*/ S.createElement(rk, {
		preloadedState: { options: c },
		reduxStoreName: s.id ?? r
	}, /*#__PURE__*/ S.createElement(Uw, { chartData: s.data }), /*#__PURE__*/ S.createElement(ak, {
		layout: n.layout,
		margin: n.margin
	}), /*#__PURE__*/ S.createElement(sk, {
		throttleDelay: n.throttleDelay,
		throttledEvents: n.throttledEvents
	}), /*#__PURE__*/ S.createElement(ok, {
		baseValue: n.baseValue,
		accessibilityLayer: n.accessibilityLayer,
		barCategoryGap: n.barCategoryGap,
		maxBarSize: n.maxBarSize,
		stackOffset: n.stackOffset,
		barGap: n.barGap,
		barSize: n.barSize,
		syncId: n.syncId,
		syncMethod: n.syncMethod,
		className: n.className,
		reverseStackOrder: n.reverseStackOrder
	}), /*#__PURE__*/ S.createElement($k, eA({}, n, { ref: t })));
}), cA = ["axis"], lA = /*#__PURE__*/ (0, S.forwardRef)((e, t) => /*#__PURE__*/ S.createElement(sA, {
	chartName: "LineChart",
	defaultTooltipEventType: "axis",
	validateTooltipEventTypes: cA,
	tooltipPayloadSearcher: Rx,
	categoricalChartProps: e,
	ref: t
})), uA = _();
function dA(e, t = 5) {
	return (Array.isArray(e) ? e : []).slice(0, Math.max(0, t)).reverse().map((e, t) => {
		let n = Number(e.medianWallMs), r = String(e.backend || "tiles"), i = Number(e.pixels) || 0;
		return {
			shortLabel: `#${t + 1} ${r}`,
			label: `#${t + 1} (${r}, ${i}px)`,
			runIndex: t + 1,
			medianWallMs: Number.isFinite(n) && n >= 0 ? n : 0,
			backend: r,
			pixels: i,
			seed: Number(e.seed) || 0,
			timestamp: String(e.timestamp || "")
		};
	});
}
// node_modules/react/cjs/react-jsx-runtime.production.js
var fA = /* @__PURE__ */ o(((e) => {
	var t = Symbol.for("react.transitional.element");
	function n(e, n, r) {
		var i = null;
		if (r !== void 0 && (i = "" + r), n.key !== void 0 && (i = "" + n.key), "key" in n) for (var a in r = {}, n) a !== "key" && (r[a] = n[a]);
		else r = n;
		return n = r.ref, {
			$$typeof: t,
			type: e,
			key: i,
			ref: n === void 0 ? null : n,
			props: r
		};
	}
	e.jsx = n, e.jsxs = n;
})), pA = (/* @__PURE__ */ o(((e, t) => {
	t.exports = fA();
})))(), mA = /* @__PURE__ */ new WeakMap();
function hA(e) {
	let t = new Date(e);
	return Number.isNaN(t.getTime()) ? e : t.toLocaleTimeString("de-DE", {
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	});
}
function gA({ active: e, payload: t }) {
	if (!e || !t || t.length === 0) return null;
	let n = t[0].payload;
	return /* @__PURE__ */ (0, pA.jsxs)("div", {
		style: {
			background: "#ffffff",
			border: "1px solid #cbd5e1",
			borderRadius: "8px",
			padding: "8px 10px",
			fontSize: "12px",
			color: "#0f172a",
			boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)"
		},
		children: [
			/* @__PURE__ */ (0, pA.jsxs)("div", {
				style: {
					fontWeight: 700,
					marginBottom: "4px"
				},
				children: [
					n.label,
					" · ",
					n.medianWallMs.toFixed(3),
					" ms"
				]
			}),
			/* @__PURE__ */ (0, pA.jsxs)("div", {
				style: { color: "#475569" },
				children: [
					"Backend: ",
					/* @__PURE__ */ (0, pA.jsx)("code", { children: n.backend }),
					" · ",
					n.pixels,
					"×",
					n.pixels,
					" px"
				]
			}),
			/* @__PURE__ */ (0, pA.jsxs)("div", {
				style: { color: "#475569" },
				children: [
					"Seed: ",
					n.seed,
					" · ",
					hA(n.timestamp)
				]
			})
		]
	});
}
function _A({ runs: e }) {
	let t = dA(e, 5);
	return t.length === 0 ? /* @__PURE__ */ (0, pA.jsx)("div", {
		className: "trend-empty",
		children: "Noch keine Testläufe vorhanden. Starte mindestens einen Testlauf, um den Median-Wall-MS-Trend der letzten 5 Läufe anzuzeigen."
	}) : /* @__PURE__ */ (0, pA.jsx)("div", {
		style: {
			width: "100%",
			minWidth: 0,
			height: 220
		},
		children: /* @__PURE__ */ (0, pA.jsx)(yu, {
			width: "100%",
			height: 220,
			minWidth: 0,
			children: /* @__PURE__ */ (0, pA.jsxs)(lA, {
				data: t,
				margin: {
					top: 10,
					right: 16,
					left: 0,
					bottom: 4
				},
				children: [
					/* @__PURE__ */ (0, pA.jsx)(kE, {
						strokeDasharray: "3 3",
						stroke: "#e2e8f0"
					}),
					/* @__PURE__ */ (0, pA.jsx)(nO, {
						dataKey: "shortLabel",
						interval: "preserveStartEnd",
						padding: {
							left: 10,
							right: 10
						},
						tick: {
							fontSize: 11,
							fill: "#475569"
						},
						stroke: "#cbd5e1"
					}),
					/* @__PURE__ */ (0, pA.jsx)(_O, {
						tick: {
							fontSize: 11,
							fill: "#475569"
						},
						stroke: "#cbd5e1",
						unit: " ms",
						width: 56
					}),
					/* @__PURE__ */ (0, pA.jsx)(g5, { content: /* @__PURE__ */ (0, pA.jsx)(gA, {}) }),
					/* @__PURE__ */ (0, pA.jsx)(FD, {
						type: "monotone",
						dataKey: "medianWallMs",
						name: "Median Wall MS",
						stroke: "#0891b2",
						strokeWidth: 2.5,
						dot: {
							r: 4,
							fill: "#0891b2",
							stroke: "#ffffff",
							strokeWidth: 1.5
						},
						activeDot: {
							r: 6,
							fill: "#0e7490"
						},
						isAnimationActive: !1
					})
				]
			})
		})
	});
}
function vA(e, t) {
	if (!e) return;
	let n = mA.get(e);
	n || (n = (0, uA.createRoot)(e), mA.set(e, n)), n.render(/* @__PURE__ */ (0, pA.jsx)(_A, { runs: t }));
}
export { vA as renderPerformanceTrendChart };
