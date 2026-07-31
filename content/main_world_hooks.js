(() => {
  const EVENT_NAME = "__invisible_internet_fingerprint__";
  const COOKIE_EVENT_NAME = "__invisible_internet_cookie__";
  const OWN_FRAME = "chrome-extension://";

  // First stack frame that isn't ours is the caller; strip line:col.
  function scriptUrlFromStack(stack) {
    const frames = String(stack || "").split("\n").slice(1);
    for (const frame of frames) {
      if (frame.includes(OWN_FRAME)) continue;
      const match = frame.match(/((?:https?|blob|data|file):[^\s)]+)/);
      if (match) return match[1].replace(/:\d+:\d+$/, "");
    }
    return "unknown";
  }

  // Reporting must never surface to the page, so every hook path is guarded.
  function report(api, method) {
    try {
      dispatch(EVENT_NAME, {
        api,
        method,
        scriptUrl: scriptUrlFromStack(new Error().stack),
        timestamp: Date.now()
      });
    } catch {}
  }

  function wrapMethod(target, method, api) {
    if (!target || typeof target[method] !== "function") return;
    const original = target[method];
    target[method] = function (...args) {
      report(api, method);
      return original.apply(this, args);
    };
  }

  function wrapConstructor(name, api) {
    const Original = window[name];
    if (typeof Original !== "function") return;
    window[name] = new Proxy(Original, {
      construct(target, args, newTarget) {
        report(api, "constructor");
        return Reflect.construct(target, args, newTarget);
      }
    });
  }

  function dispatch(name, detail) {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }

  // "name=value; Domain=.x.com; Path=/" -> name plus the domain it applies to.
  function parseCookie(value) {
    const parts = String(value).split(";");
    const name = parts[0].split("=")[0].trim();
    let domain = "";
    for (const attribute of parts.slice(1)) {
      const separator = attribute.indexOf("=");
      if (separator < 0) continue;
      if (attribute.slice(0, separator).trim().toLowerCase() === "domain") {
        domain = attribute.slice(separator + 1).trim();
      }
    }
    return {
      name,
      domain: (domain || window.location.hostname)
        .toLowerCase()
        .replace(/^\./, "")
    };
  }

  function hookCookieSetter() {
    const descriptor = Object.getOwnPropertyDescriptor(
      window.Document.prototype,
      "cookie"
    );
    if (!descriptor || typeof descriptor.set !== "function") return;
    Object.defineProperty(window.Document.prototype, "cookie", {
      ...descriptor,
      set(value) {
        try {
          const { name, domain } = parseCookie(value);
          dispatch(COOKIE_EVENT_NAME, { name, domain, timestamp: Date.now() });
        } catch {}
        return descriptor.set.call(this, value);
      }
    });
  }

  const proto = (name) => window[name] && window[name].prototype;

  wrapMethod(proto("HTMLCanvasElement"), "toDataURL", "canvas");
  wrapMethod(proto("HTMLCanvasElement"), "toBlob", "canvas");
  wrapMethod(proto("CanvasRenderingContext2D"), "getImageData", "canvas");
  wrapMethod(proto("WebGLRenderingContext"), "readPixels", "canvas");

  wrapConstructor("RTCPeerConnection", "webrtc");
  wrapConstructor("webkitRTCPeerConnection", "webrtc");

  for (const method of [
    "createOscillator",
    "createAnalyser",
    "createDynamicsCompressor",
    "createGain",
    "createScriptProcessor"
  ]) {
    wrapMethod(proto("BaseAudioContext"), method, "audio");
  }
  wrapMethod(proto("AnalyserNode"), "getFloatFrequencyData", "audio");
  wrapMethod(proto("AnalyserNode"), "getByteFrequencyData", "audio");
  wrapMethod(proto("AudioBuffer"), "getChannelData", "audio");

  hookCookieSetter();
})();
