/* UI Review Mode — chế độ CHỈ GIAO DIỆN (?review=1&uiOnly=1). Script thường (không phải module), nạp trong <head> trước mọi thứ.
   Dành cho trình duyệt không có WebGL (máy ảo, công cụ review tự động): thay WebGL bằng một "bộ vẽ rỗng" — engine 3D vẫn chạy logic
   (cảnh, nhân vật, ghim tương tác, QTE…) nhưng không vẽ gì; nền là ảnh chụp gameplay sân thượng thật. Toàn bộ UI là component thật của game.
   Chỉ bật khi index.html đã xác nhận Review Mode (window.__VL_RV — tên miền preview). Bản thường / production: thoát ngay, không đổi gì. */
(function () {
  try {
    var q = new URLSearchParams(location.search);
    if (!window.__VL_RV || q.get('uiOnly') !== '1') return;
    window.__VL_UIONLY = 1; document.documentElement.classList.add('rv-uionly');
    var K = window.WebGL2RenderingContext || window.WebGLRenderingContext || {};
    var C = function (n, d) { var v = K[n]; return typeof v === 'number' ? v : d; };
    var STR = {}; STR[C('VERSION', 7938)] = 'WebGL 2.0 (UI only)'; STR[C('SHADING_LANGUAGE_VERSION', 35724)] = 'WebGL GLSL ES 3.00'; STR[C('VENDOR', 7936)] = 'VIBE LAB'; STR[C('RENDERER', 7937)] = 'UI only (no GPU)';
    var ZERO = {}; [C('ACTIVE_UNIFORMS', 35718), C('ACTIVE_ATTRIBUTES', 35721), C('ACTIVE_UNIFORM_BLOCKS', 35382), C('ATTACHED_SHADERS', 35717)].forEach(function (k) { ZERO[k] = 1; });
    var noop = function () {};
    var obj = function () { return {}; };
    function extProxy() { return new Proxy({}, {get: function (t, p) { if (typeof p !== 'string') return undefined; if (/^[A-Z0-9_]+$/.test(p)) return 0x8000 + p.length; return noop; }}); }
    function makeGL(canvas, webgl2) {
      var fns = {
        getParameter: function (p) {
          if (STR[p]) return STR[p];
          if (p === C('VIEWPORT', 2978) || p === C('SCISSOR_BOX', 3088)) return new Int32Array([0, 0, canvas.width || 1, canvas.height || 1]);
          if (p === C('MAX_VIEWPORT_DIMS', 3386)) return new Int32Array([16384, 16384]);
          if (p === C('ALIASED_LINE_WIDTH_RANGE', 33902) || p === C('ALIASED_POINT_SIZE_RANGE', 33901)) return new Float32Array([1, 1024]);
          if (p === C('COLOR_CLEAR_VALUE', 3106)) return new Float32Array([0, 0, 0, 0]);
          if (p === C('COLOR_WRITEMASK', 3107)) return [true, true, true, true];
          if (p === C('MAX_SAMPLES', 36183)) return 4;
          return 4096;
        },
        getExtension: function () { return extProxy(); },
        getSupportedExtensions: function () { return ['EXT_color_buffer_float', 'OES_texture_float_linear', 'KHR_parallel_shader_compile']; },
        getContextAttributes: function () { return {alpha: true, antialias: false, depth: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default'}; },
        isContextLost: function () { return false; },
        getShaderPrecisionFormat: function () { return {precision: 23, rangeMin: 127, rangeMax: 127}; },
        getShaderParameter: function () { return true; },
        getProgramParameter: function (pr, p) { return ZERO[p] ? 0 : true; },
        getShaderInfoLog: function () { return ''; }, getProgramInfoLog: function () { return ''; }, getShaderSource: function () { return ''; },
        getActiveUniform: function () { return null; }, getActiveAttrib: function () { return null; },
        getUniformLocation: function () { return {}; }, getAttribLocation: function () { return 0; }, getUniformBlockIndex: function () { return 0; },
        checkFramebufferStatus: function () { return C('FRAMEBUFFER_COMPLETE', 36053); },
        getError: function () { return 0; }, fenceSync: obj, clientWaitSync: function () { return C('ALREADY_SIGNALED', 37146); }, getSyncParameter: function () { return C('SIGNALED', 37145); },
        createBuffer: obj, createTexture: obj, createFramebuffer: obj, createRenderbuffer: obj, createProgram: obj, createShader: obj, createVertexArray: obj, createQuery: obj, createSampler: obj, createTransformFeedback: obj,
        getQueryParameter: function () { return 0; }, getBufferSubData: noop, readPixels: noop,
        isEnabled: function () { return false; }, isProgram: function () { return true; }, isShader: function () { return true; }, isTexture: function () { return true; }, isBuffer: function () { return true; },
      };
      var gl = new Proxy({canvas: canvas}, {
        get: function (t, p) {
          if (p === 'canvas') return canvas;
          if (p === 'drawingBufferWidth') return canvas.width || 1;
          if (p === 'drawingBufferHeight') return canvas.height || 1;
          if (p === 'drawingBufferColorSpace') return 'srgb';
          if (typeof p !== 'string') return undefined;
          if (fns[p]) return fns[p];
          if (/^[A-Z0-9_]+$/.test(p)) return C(p, 0);
          return noop;
        },
        set: function () { return true; },
      });
      try { Object.setPrototypeOf(gl, (webgl2 ? K : window.WebGLRenderingContext || K).prototype || Object.prototype); } catch (e) {}
      return gl;
    }
    var orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type) {
      if (/^(webgl2|webgl|experimental-webgl)$/.test(type)) return this.__vlGL || (this.__vlGL = makeGL(this, type === 'webgl2'));
      return orig.apply(this, arguments);
    };
    if (window.OffscreenCanvas) { var oo = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (type) { if (/^webgl/.test(type)) return makeGL(this, type === 'webgl2'); return oo.apply(this, arguments); }; }
    // nền: ảnh chụp gameplay thật (Sân thượng Giáng sinh). Canvas 3D trong suốt nằm trên, không vẽ gì.
    var st = document.createElement('style');
    st.textContent = 'html.rv-uionly body{background:#0d2628 url(assets/ui/review/rooftop.v1.jpg) center/cover no-repeat fixed}html.rv-uionly canvas{opacity:0!important}html.rv-uionly #gameFrame{background:transparent}';
    document.head.appendChild(st);
  } catch (e) { console.warn('[review uiOnly]', e); }
})();
