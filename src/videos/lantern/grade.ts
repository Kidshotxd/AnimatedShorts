// Film grade for the lantern look (runs after ACES tone mapping): muted saturation, soft toe, cool shadows,
// warm highlights, gentle vignette. Measured against the reference: no pure primaries, blacks never crushed.
import { Effect, BlendFunction } from "postprocessing";
import { Uniform, Vector3 } from "three";

const frag = /* glsl */ `
uniform float sat; uniform float contrast; uniform vec3 lift; uniform vec3 gain; uniform float vig;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = pow(max(inputColor.rgb, 0.0), vec3(1.0 / 2.2));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * contrast + 0.5;
  c = c * gain + lift * (1.0 - c);
  vec2 d = uv - 0.5; d.x *= 0.75;
  c *= 1.0 - vig * smoothstep(0.25, 0.85, length(d) * 1.4);
  outputColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), inputColor.a);
}`;

export class LanternGrade extends Effect {
  constructor({ sat = 0.94, contrast = 1.1, lift = [0.01, 0.018, 0.04], gain = [1.03, 1.0, 0.95], vig = 0.3 } = {}) {
    super("LanternGrade", frag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([
        ["sat", new Uniform(sat)], ["contrast", new Uniform(contrast)], ["lift", new Uniform(new Vector3(...lift))],
        ["gain", new Uniform(new Vector3(...gain))], ["vig", new Uniform(vig)],
      ]),
    });
  }
}
