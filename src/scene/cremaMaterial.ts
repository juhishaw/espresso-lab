/**
 * Crema: a standard lit material with procedural "tiger striping" mixed into its colour.
 * Extending MeshStandardMaterial keeps shadows and reflections for free.
 */
import { MeshStandardMaterial } from 'three';
import { NOISE_GLSL } from './noise';

export function createCremaMaterial(): MeshStandardMaterial {
  const uniforms = { uTime: { value: 0 }, uImpact: { value: 0 } };
  const material = new MeshStandardMaterial({ roughness: 0.48 });
  material.userData.uniforms = uniforms;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\nuniform float uTime;\nuniform float uImpact;\n${NOISE_GLSL}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec2 p = vLocal.xz * 3.4;
          float r = length(vLocal.xz);
          // Slow swirl, strongest near the middle.
          float a = uTime * 0.35 * exp(-r * 2.0);
          p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
          // Domain warping: noise fed through noise gives streaky, marbled shapes.
          vec2 warp = vec2(fbm(p + uTime * 0.12), fbm(p + 7.3 - uTime * 0.1));
          float flecks = fbm(p * 1.5 + warp * 2.6 + vLocal.y * 1.5);
          vec3 darkCrema = diffuseColor.rgb * vec3(0.42, 0.36, 0.3);
          vec3 paleCrema = min(diffuseColor.rgb * 1.5 + 0.05, vec3(1.0));
          diffuseColor.rgb = mix(darkCrema, diffuseColor.rgb, smoothstep(0.28, 0.5, flecks));
          diffuseColor.rgb = mix(diffuseColor.rgb, paleCrema, smoothstep(0.58, 0.8, flecks) * 0.6);
          // Ripples where the stream lands.
          float ring = sin(r * 60.0 - uTime * 16.0) * exp(-r * 9.0);
          diffuseColor.rgb *= 1.0 + ring * 0.35 * uImpact;
        }`,
      );
  };
  return material;
}
