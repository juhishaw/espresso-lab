import type { WebGLProgramParametersWithUniforms } from 'three';

/** Real glass is clear face-on and bright at the edges, so opacity follows the view angle. */
export function edgeOpacity(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    /* glsl */ `
    float facing = abs(dot(normal, normalize(vViewPosition)));
    diffuseColor.a = mix(0.42, 0.0, pow(facing, 0.35));
    // Keep highlights visible even where the glass is nearly invisible.
    diffuseColor.a = clamp(diffuseColor.a + max(outgoingLight.r - 0.7, 0.0) * 0.3, 0.0, 0.8);
    #include <opaque_fragment>`,
  );
}
