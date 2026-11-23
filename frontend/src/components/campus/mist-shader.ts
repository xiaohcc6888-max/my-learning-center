// Adapted from Vanta FOG, copyright 2020 Teng Bao. Original fog effect by Patricio Gonzalez Vivo.
export const mistShader = `uniform vec2 iResolution;

uniform float iTime;

uniform float blurFactor;
uniform vec3 baseColor;
uniform vec3 lowlightColor;
uniform vec3 midtoneColor;
uniform vec3 highlightColor;
uniform float zoom;

float random (in vec2 _st) {
  return fract(sin(dot(_st.xy,
                     vec2(0.129898,0.78233)))*
        437.585453123);
}

// Based on Morgan McGuire @morgan3d
// https://www.shadertoy.com/view/4dS3Wd
float noise (in vec2 _st) {
  vec2 i = floor(_st);
  vec2 f = fract(_st);

  // Four corners in 2D of a tile
  float a = random(i);
  float b = random(i + vec2(1.0, 0.0));
  float c = random(i + vec2(0.0, 1.0));
  float d = random(i + vec2(1.0, 1.0));

  vec2 u = f * f * (3.0 - 2.0 * f);

  return mix(a, b, u.x) +
          (c - a)* u.y * (1.0 - u.x) +
          (d - b) * u.x * u.y;
}

#define NUM_OCTAVES 6

float fbm ( in vec2 _st) {
  float v = 0.0;
  float a = blurFactor;
  vec2 shift = vec2(100.0);
  // Rotate to reduce axial bias
  mat2 rot = mat2(cos(0.5), sin(0.5),
                  -sin(0.5), cos(0.50));
  for (int i = 0; i < NUM_OCTAVES; ++i) {
      v += a * noise(_st);
      _st = rot * _st * 2.0 + shift;
      a *= (1. - blurFactor);
  }
  return v;
}

void main() {
  vec2 st = gl_FragCoord.xy / iResolution.xy*3.;
  st.x *= 0.7 * iResolution.x / iResolution.y ; // Still keep it more landscape than square
  st *= zoom;

  // st += st * abs(sin(iTime*0.1)*3.0);
  vec3 color = vec3(0.0);

  vec2 q = vec2(0.);
  q.x = fbm( st + 0.00*iTime);
  q.y = fbm( st + vec2(1.0));

  vec2 dir = vec2(0.15,0.126);
  vec2 r = vec2(0.);
  r.x = fbm( st + 1.0*q + vec2(1.7,9.2)+ dir.x*iTime );
  r.y = fbm( st + 1.0*q + vec2(8.3,2.8)+ dir.y*iTime);

  float f = fbm(st+r);

  color = mix(baseColor,
              lowlightColor,
              clamp((f*f)*4.0,0.0,1.0));

  color = mix(color,
              midtoneColor,
              clamp(length(q),0.0,1.0));

  color = mix(color,
              highlightColor,
              clamp(length(r.x),0.0,1.0));

  vec3 finalColor = mix(baseColor, color, f*f*f+.6*f*f+.5*f);
  vec2 uv = gl_FragCoord.xy / iResolution;
  float aspect = iResolution.x / iResolution.y;
  float x = (uv.x - .5) * aspect;
  float glow = length((uv - vec2(.76, .74)) * vec2(aspect, 1.));
  vec3 sky = mix(vec3(.97,.84,.79), vec3(.53,.65,.79), smoothstep(.33,1.12,uv.y));
  sky += vec3(.12,.085,.045) * exp(-8. * glow);
  sky = mix(sky, vec3(1.,.95,.84), .76 * (1. - smoothstep(.032,.036,glow)));
  sky = mix(sky, finalColor, .16 + .27 * f);
  // Three stationary ridgelines at different depths. Moving fog settles in the valleys.
  vec3 landscape = sky;
  for (int layer = 0; layer < 3; layer++) {
    float depth = float(layer);
    float crest = .34 - .114 * depth
      + .19 * (noise(vec2(x * 4. + 13. * depth, 3.1)) - .35)
      + .065 * noise(vec2(x * 11., 24. + depth))
      + .021 * noise(vec2(x * 31., 5. + depth));
    vec3 ridge = mix(vec3(.61,.65,.75), vec3(.27,.44,.51), depth * .45);
    float veil = smoothstep(.02,.86, f + .24 * exp(-abs(crest-uv.y)*12.));
    ridge = mix(ridge, vec3(.9,.88,.89), veil * .59);
    landscape = mix(landscape, ridge, 1. - smoothstep(crest-.003,crest+.003,uv.y));
  }
  float bank = exp(-pow(abs(uv.y - .25 - .07 * q.y) / .14, 2.0));
  float mist = smoothstep(.34,.69,f) * bank;
  landscape = mix(landscape, vec3(.95,.9,.86), mist * .48);
  gl_FragColor = vec4(landscape,1.0);
}`;
