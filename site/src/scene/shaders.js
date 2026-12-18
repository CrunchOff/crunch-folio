// Shaders maison pour le post-traitement "VHS" (voir postfx.js).

// Effet VHS en une seule passe plein écran : aberration chromatique (même calcul
// que RGBShiftShader de three), grain (même calcul que FilmShader) et trames qui
// défilent. Avant : trois passes séparées, donc trois lectures/écritures de
// l'image entière par frame ; le rendu est identique.
export const VhsShader = {
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0.005 }, // aberration (décalage en UV)
    angle: { value: 0 },
    intensity: { value: 0.5 }, // grain (0 = aucun)
    time: { value: 0 },
    linesCount: { value: 480 },
    opacity: { value: 0.16 }, // trames
    fisheye: { value: 0 }, // déformation en barillet (0 = aucune)
    aspect: { value: 1 }, // largeur / hauteur de l'image
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    #include <common>
    uniform sampler2D tDiffuse;
    uniform float amount, angle, intensity, time, linesCount, opacity, fisheye, aspect;
    varying vec2 vUv;
    void main() {
      // fisheye : déformation en barillet, normalisée pour que les coins de
      // l'image restent aux coins (pas de bord noir)
      vec2 uv = vUv;
      if (fisheye > 0.0) {
        vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
        float corner = 0.25 * (aspect * aspect + 1.0);
        p *= (1.0 + fisheye * dot(p, p)) / (1.0 + fisheye * corner);
        uv = p / vec2(aspect, 1.0) + 0.5;
      }
      // aberration chromatique
      vec2 offset = amount * vec2(cos(angle), sin(angle));
      vec4 base = texture2D(tDiffuse, uv);
      vec3 c = vec3(texture2D(tDiffuse, uv + offset).r, base.g, texture2D(tDiffuse, uv - offset).b);
      // grain
      float noise = rand(fract(vUv + time));
      c = mix(c, c + c * clamp(0.1 + noise, 0.0, 1.0), intensity);
      // trames
      float line = sin((vUv.y + time * 0.06) * linesCount * 3.14159);
      c *= 1.0 - opacity * (0.5 + 0.5 * line);
      gl_FragColor = vec4(c, base.a);
    }
  `,
};

// Étalonnage final (dernière passe, sur l'image affichée en sRGB) : niveaux,
// luminosité / contraste, saturation, rotation de teinte. Valeurs neutres :
// voir GRADE_DEFAULTS (config.js).
export const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    brightness: { value: 0 },
    contrast: { value: 1 },
    saturation: { value: 1 },
    hue: { value: 0 }, // radians
    inBlack: { value: 0 },
    inWhite: { value: 1 },
    gamma: { value: 1 },
    outBlack: { value: 0 },
    outWhite: { value: 1 },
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
    uniform float brightness, contrast, saturation, hue;
    uniform float inBlack, inWhite, gamma, outBlack, outWhite;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;
      // niveaux (comme dans Photoshop) : entrée noir/blanc, gamma, sortie noir/blanc
      c = clamp((c - inBlack) / max(inWhite - inBlack, 1e-4), 0.0, 1.0);
      c = pow(c, vec3(1.0 / max(gamma, 1e-3)));
      c = mix(vec3(outBlack), vec3(outWhite), c);
      // luminosité / contraste (pivot sur le gris moyen)
      c = (c - 0.5) * contrast + 0.5 + brightness;
      // saturation
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation);
      // rotation de teinte autour de l'axe des gris
      const vec3 k = vec3(0.57735);
      float ca = cos(hue);
      c = c * ca + cross(k, c) * sin(hue) + k * dot(k, c) * (1.0 - ca);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), tex.a);
    }
  `,
};
