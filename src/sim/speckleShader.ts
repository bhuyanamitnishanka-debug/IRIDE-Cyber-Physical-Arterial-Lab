// Physically inspired multiplicative exponential speckle shader for
// Illustrative X-Band SAR Visualization (NOT calibrated radar imagery).
// Single-look fully developed SAR intensity follows an exponential distribution (-log(u)).
// Averaging uLooks independent samples reduces speckle variance (multi-looking).

export const SarSpeckleShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uLooks: { value: 3.0 },
    uEnabled: { value: 0.0 },
    uScanPos: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uLooks;
    uniform float uEnabled;
    uniform float uScanPos;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      if (uEnabled < 0.5) {
        gl_FragColor = texel;
        return;
      }

      // Compute relative radar backscatter luminance proxy
      float lum = dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722));
      float looks = clamp(uLooks, 1.0, 8.0);
      float speckleSum = 0.0;

      for (int i = 0; i < 8; i++) {
        if (float(i) < looks) {
          float seed = float(i) * 19.37 + floor(uTime * 10.0) * 0.41;
          float u = clamp(hash12(gl_FragCoord.xy + vec2(seed, seed * 1.31)), 0.004, 0.999);
          speckleSum += -log(u);
        }
      }

      float speckle = speckleSum / looks;
      // Dynamic range compression + slight cyan radar tint
      float backscatter = pow(clamp(lum * 1.18, 0.02, 1.0), 0.9) * mix(1.0, speckle, 0.52);
      backscatter = clamp(backscatter, 0.0, 1.35);

      // Subtle azimuth scan sweep bar
      float sweepDist = abs(vUv.x - fract(uScanPos));
      float sweepBoost = smoothstep(0.035, 0.0, sweepDist) * 0.25;

      vec3 sarColor = vec3(backscatter * 0.76, backscatter * 0.98, backscatter * 1.05) + vec3(0.0, sweepBoost * 0.75, sweepBoost);
      gl_FragColor = vec4(sarColor, 1.0);
    }
  `,
};

// Fast multiplicative speckle overlay for 2D Canvas (Nadir PiP & software GL fallback)
export function applyCanvasSpeckle(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  looks: number
) {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const nLooks = Math.max(1, Math.min(8, Math.round(looks)));
  for (let i = 0; i < d.length; i += 4) {
    const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    let sum = 0;
    for (let k = 0; k < nLooks; k++) {
      const u = Math.max(0.005, Math.random());
      sum += -Math.log(u);
    }
    const mult = 0.55 + 0.45 * (sum / nLooks);
    const val = Math.min(255, Math.max(0, Math.round(lum * 255 * mult * 1.12)));
    d[i] = Math.round(val * 0.72);
    d[i + 1] = Math.round(val * 0.96);
    d[i + 2] = Math.min(255, Math.round(val * 1.06));
  }
  ctx.putImageData(img, 0, 0);
}
