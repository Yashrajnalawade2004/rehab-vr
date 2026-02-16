/* ============================================================
   hologram-shader.js — Custom holographic ShaderMaterial
   RehabVR Project
   ============================================================
   Registers the A-Frame component "hologram-material".
   Applies a semi-transparent cyan hologram look with:
     - Fresnel / rim-lighting on edges
     - Animated horizontal scanlines scrolling upward
     - Subtle pulse / glow animation
   The component walks the entity mesh tree and replaces every
   material it finds so child meshes are covered too.
   ============================================================ */

(function () {
  "use strict";

  /* ---------------------------------------------------------- */
  /*  GLSL — Vertex Shader                                      */
  /* ---------------------------------------------------------- */
  const vertexShader = /* glsl */ `
    precision highp float;

    varying vec3 vWorldNormal;
    varying vec3 vWorldPosition;
    varying vec2 vUv;

    void main() {
      vUv = uv;

      /* World-space normal for Fresnel calculation */
      vec4 worldPos   = modelMatrix * vec4(position, 1.0);
      vWorldPosition  = worldPos.xyz;
      vWorldNormal    = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `;

  /* ---------------------------------------------------------- */
  /*  GLSL — Fragment Shader                                    */
  /* ---------------------------------------------------------- */
  const fragmentShader = /* glsl */ `
    precision highp float;

    uniform float uTime;
    uniform float uOpacity;
    uniform vec3  uColor;
    uniform float uScanlineSpeed;
    uniform float uScanlineDensity;
    uniform float uFresnelPower;
    uniform float uPulseSpeed;
    uniform float uPulseMin;
    uniform float uPulseMax;
    uniform vec3  uCameraPosition;

    varying vec3 vWorldNormal;
    varying vec3 vWorldPosition;
    varying vec2 vUv;

    void main() {
      /* --- Fresnel / rim lighting -------------------------------- */
      vec3  viewDir  = normalize(uCameraPosition - vWorldPosition);
      float fresnel  = 1.0 - abs(dot(viewDir, normalize(vWorldNormal)));
      fresnel = pow(fresnel, uFresnelPower);

      /* --- Scanlines --------------------------------------------- */
      float scanY     = vWorldPosition.y * uScanlineDensity + uTime * uScanlineSpeed;
      float scanline  = 0.5 + 0.5 * sin(scanY * 6.2831853);          /* 0..1 */
      scanline = mix(0.55, 1.0, scanline);                            /* keep min brightness */

      /* --- Pulse / glow ------------------------------------------ */
      float pulse = mix(uPulseMin, uPulseMax, 0.5 + 0.5 * sin(uTime * uPulseSpeed));

      /* --- Compose ----------------------------------------------- */
      vec3  baseColor = uColor;
      float rim       = fresnel * 1.4;                                /* amplify rim */
      vec3  finalColor = baseColor * scanline * pulse + vec3(rim) * baseColor;

      float alpha = uOpacity * (0.45 + fresnel * 0.55) * scanline * pulse;
      alpha = clamp(alpha, 0.0, 1.0);

      gl_FragColor = vec4(finalColor, alpha);
    }
  `;

  /* ---------------------------------------------------------- */
  /*  Helper: build the ShaderMaterial                          */
  /* ---------------------------------------------------------- */
  function createHologramMaterial(opts) {
    var color = new THREE.Color(opts.color || "#00d4ff");
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime:            { value: 0.0 },
        uOpacity:         { value: opts.opacity   !== undefined ? opts.opacity   : 0.6 },
        uColor:           { value: color },
        uScanlineSpeed:   { value: opts.scanlineSpeed   !== undefined ? opts.scanlineSpeed   : 1.8 },
        uScanlineDensity: { value: opts.scanlineDensity !== undefined ? opts.scanlineDensity : 30.0 },
        uFresnelPower:    { value: opts.fresnelPower    !== undefined ? opts.fresnelPower    : 2.5 },
        uPulseSpeed:      { value: opts.pulseSpeed      !== undefined ? opts.pulseSpeed      : 1.5 },
        uPulseMin:        { value: opts.pulseMin        !== undefined ? opts.pulseMin        : 0.8 },
        uPulseMax:        { value: opts.pulseMax        !== undefined ? opts.pulseMax        : 1.15 },
        uCameraPosition:  { value: new THREE.Vector3() }
      },
      vertexShader:   vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      depthWrite:  false,
      side:        THREE.DoubleSide,
      blending:    THREE.AdditiveBlending
    });
  }

  /* ---------------------------------------------------------- */
  /*  Helper: apply material to all meshes in a hierarchy       */
  /* ---------------------------------------------------------- */
  function applyToMeshes(root, material) {
    root.traverse(function (child) {
      if (child.isMesh) {
        child.material = material;
      }
    });
  }

  /* ---------------------------------------------------------- */
  /*  A-Frame Component Registration                            */
  /* ---------------------------------------------------------- */
  AFRAME.registerComponent("hologram-material", {

    schema: {
      color:           { type: "color",  default: "#00d4ff" },
      opacity:         { type: "number", default: 0.6 },
      scanlineSpeed:   { type: "number", default: 1.8 },
      scanlineDensity: { type: "number", default: 30.0 },
      fresnelPower:    { type: "number", default: 2.5 },
      pulseSpeed:      { type: "number", default: 1.5 },
      pulseMin:        { type: "number", default: 0.8 },
      pulseMax:        { type: "number", default: 1.15 }
    },

    init: function () {
      this.hologramMaterial = createHologramMaterial(this.data);
      this._clock = new THREE.Clock();

      /* Apply once the model (or primitive geometry) is ready */
      this._onModelLoaded = this._applyMaterial.bind(this);
      this.el.addEventListener("model-loaded", this._onModelLoaded);

      /* If geometry already exists (primitives), apply now */
      var mesh = this.el.getObject3D("mesh");
      if (mesh) {
        this._applyMaterial();
      }
    },

    _applyMaterial: function () {
      var mesh = this.el.getObject3D("mesh");
      if (!mesh) return;
      applyToMeshes(mesh, this.hologramMaterial);
    },

    update: function () {
      if (!this.hologramMaterial) return;
      var u = this.hologramMaterial.uniforms;
      u.uColor.value.set(this.data.color);
      u.uOpacity.value         = this.data.opacity;
      u.uScanlineSpeed.value   = this.data.scanlineSpeed;
      u.uScanlineDensity.value = this.data.scanlineDensity;
      u.uFresnelPower.value    = this.data.fresnelPower;
      u.uPulseSpeed.value      = this.data.pulseSpeed;
      u.uPulseMin.value        = this.data.pulseMin;
      u.uPulseMax.value        = this.data.pulseMax;
    },

    tick: function () {
      if (!this.hologramMaterial) return;
      var u = this.hologramMaterial.uniforms;
      u.uTime.value = this._clock.getElapsedTime();

      /* Keep camera position uniform in sync for Fresnel */
      var cam = this.el.sceneEl.camera;
      if (cam) {
        cam.getWorldPosition(u.uCameraPosition.value);
      }
    },

    remove: function () {
      this.el.removeEventListener("model-loaded", this._onModelLoaded);
      if (this.hologramMaterial) {
        this.hologramMaterial.dispose();
        this.hologramMaterial = null;
      }
    }
  });

  /* ---------------------------------------------------------- */
  /*  Public factory so avatar-controller can reuse the mat     */
  /* ---------------------------------------------------------- */
  window.RehabVR = window.RehabVR || {};
  window.RehabVR.createHologramMaterial = createHologramMaterial;
  window.RehabVR.applyHologramToMeshes  = applyToMeshes;

})();
