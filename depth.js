(() => {
  const scene = document.querySelector("#scene");
  const image = scene?.querySelector(".scene-image");
  const canvas = scene?.querySelector(".scene-depth");
  if (!scene || !image || !canvas) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const depthMap = new Image();
  depthMap.decoding = "async";
  depthMap.src = new URL("assets/hero-depth.webp", document.baseURI).href;

  let gl, program, imageTexture, depthTexture, uniforms, positionBuffer;
  let failed = false, uploadedSource = "", ready = false;
  let width = 0, height = 0, pointerX = 0, pointerY = 0, activeX = 0, activeY = 0, frame = 0;

  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * .5 + .5;
      gl_Position = vec4(position, 0., 1.);
    }
  `;

  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D imageTexture;
    uniform sampler2D depthTexture;
    uniform vec2 viewSize;
    uniform vec2 imageSize;
    uniform vec2 pointer;

    void main() {
      vec2 imageUv = uv;
      float imageRatio = imageSize.x / imageSize.y;
      float viewRatio = viewSize.x / viewSize.y;
      if (imageRatio > viewRatio) {
        float visible = viewRatio / imageRatio;
        imageUv.x = (1. - visible) * .625 + uv.x * visible;
      } else {
        float visible = imageRatio / viewRatio;
        imageUv.y = (1. - visible) * .5 + uv.y * visible;
      }

      float depth = texture2D(depthTexture, imageUv).r;
      vec2 camera = vec2(pointer.x, -pointer.y);
      vec2 offset = camera * (depth - .40) * vec2(.014, .007);
      vec2 warpedUv = clamp(imageUv + offset, vec2(0.), vec2(1.));
      gl_FragColor = texture2D(imageTexture, warpedUv);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(error || "Could not compile parallax shader");
    }
    return shader;
  }

  function texture(unit, imageSource) {
    const value = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, value);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imageSource);
    return value;
  }

  function initialize() {
    if (gl || failed || reduced.matches || !finePointer.matches || !image.complete || !depthMap.complete) return !!gl;
    try {
      gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false });
      if (!gl) throw new Error("WebGL is unavailable");
      const shaders = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)];
      program = gl.createProgram();
      shaders.forEach(shader => gl.attachShader(program, shader));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);

      positionBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

      uniforms = {
        image: gl.getUniformLocation(program, "imageTexture"),
        depth: gl.getUniformLocation(program, "depthTexture"),
        view: gl.getUniformLocation(program, "viewSize"),
        imageSize: gl.getUniformLocation(program, "imageSize"),
        pointer: gl.getUniformLocation(program, "pointer"),
      };
      imageTexture = texture(0, image);
      depthTexture = texture(1, depthMap);
      gl.uniform1i(uniforms.image, 0);
      gl.uniform1i(uniforms.depth, 1);
      ready = true;
      resize();
      return true;
    } catch {
      failed = true;
      scene.classList.remove("depth-ready");
      if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext();
      gl = null;
      return false;
    }
  }

  function uploadImage() {
    if (!gl || !image.complete || !image.naturalWidth || uploadedSource === image.currentSrc) return;
    try {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imageTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      uploadedSource = image.currentSrc;
    } catch {
      failed = true;
      scene.classList.remove("depth-ready");
    }
  }

  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.width = Math.round(canvas.clientWidth * ratio);
    height = canvas.height = Math.round(canvas.clientHeight * ratio);
    if (!gl || !ready) return;
    uploadImage();
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uniforms.view, width, height);
    gl.uniform2f(uniforms.imageSize, image.naturalWidth, image.naturalHeight);
    render();
  }

  function render() {
    if (!gl || !ready || failed) return;
    uploadImage();
    gl.uniform2f(uniforms.pointer, activeX, activeY);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function animate() {
    activeX += (pointerX - activeX) * .085;
    activeY += (pointerY - activeY) * .085;
    render();
    if (Math.abs(pointerX - activeX) + Math.abs(pointerY - activeY) > .008) {
      frame = requestAnimationFrame(animate);
    } else {
      activeX = pointerX;
      activeY = pointerY;
      render();
      frame = 0;
      if (!pointerX && !pointerY) scene.classList.remove("depth-ready");
    }
  }

  function move(event) {
    if (reduced.matches || !finePointer.matches || event.pointerType !== "mouse") return;
    if (!initialize()) return;
    const bounds = scene.getBoundingClientRect();
    pointerX = Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - .5) * 2));
    pointerY = Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height - .5) * 2));
    scene.classList.add("depth-ready");
    if (!frame) frame = requestAnimationFrame(animate);
  }

  function reset() {
    pointerX = pointerY = 0;
    if (!frame && (Math.abs(activeX) + Math.abs(activeY) > .008)) frame = requestAnimationFrame(animate);
    else if (!frame) scene.classList.remove("depth-ready");
  }

  image.addEventListener("load", () => { uploadImage(); resize(); });
  depthMap.addEventListener("load", () => { if (gl) depthTexture = texture(1, depthMap); });
  scene.addEventListener("pointermove", move, { passive: true });
  scene.addEventListener("pointerleave", reset, { passive: true });
  reduced.addEventListener("change", () => { if (reduced.matches) reset(); });
  new ResizeObserver(resize).observe(scene);
})();
