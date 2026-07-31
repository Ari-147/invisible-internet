(() => {
  const EVENT_NAME = "__invisible_internet_fingerprint__";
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

  function report(api, method) {
    try {
      window.dispatchEvent(
        new CustomEvent(EVENT_NAME, {
          detail: {
            api,
            method,
            scriptUrl: scriptUrlFromStack(new Error().stack),
            timestamp: Date.now()
          }
        })
      );
    } catch {
      // Reporting must never surface to the page.
    }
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
})();
