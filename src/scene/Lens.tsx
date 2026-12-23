/**
 * What a camera with a fast lens does: the café behind is out of focus, and every small light
 * becomes a soft disc. Things on layer 1 are drawn small, blurred, and laid behind the rest,
 * which costs far less than blurring the whole picture by depth.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Color, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type Group } from 'three';

export function Far({ children }: { children: ReactNode }) {
  const root = useRef<Group>(null);
  useEffect(() => root.current?.traverse((o) => o.layers.set(1)), []);
  return <group ref={root}>{children}</group>;
}

const SHARE = 0.42;
/** Draws every frame itself. `on` says whether there is a background to blur right now. */
export function Lens({ on }: { on: () => boolean }) {
  const { gl, scene, camera, size } = useThree();
  const kit = useMemo(() => {
    const options = { type: HalfFloatType };
    const material = new ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uPicture: { value: null }, uReach: { value: new Vector2() } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uPicture; uniform vec2 uReach;
        void main() {
          vec3 sum = vec3(0.0); float total = 0.0;
          for (int i = 0; i < 56; i++) {
            float a = float(i) * 2.39996;
            vec3 c = min(texture2D(uPicture, vUv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 56.0) * uReach).rgb, vec3(14.0));
            // Bright points win, so lamps turn into discs instead of fading away.
            float w = 1.0 + dot(c, vec3(0.5));
            sum += c * w; total += w;
          }
          gl_FragColor = vec4(sum / total, 1.0);
        }`,
    });
    const screen = new Scene();
    screen.add(new Mesh(new PlaneGeometry(2, 2), material));
    return { sharp: new WebGLRenderTarget(4, 4, options), soft: new WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }), material, screen, flat: new OrthographicCamera(), plain: new Color('#2b1a10') };
  }, []);
  useEffect(() => () => { kit.sharp.dispose(); kit.soft.dispose(); kit.material.dispose(); }, [kit]);
  useEffect(() => {
    const [w, h] = [Math.round(size.width * SHARE * 1.5), Math.round(size.height * SHARE * 1.5)];
    kit.sharp.setSize(w, h);
    kit.soft.setSize(w, h);
    kit.material.uniforms.uReach!.value.set((0.013 * h) / w, 0.013);
  }, [kit, size]);
  useEffect(() => scene.traverse((o) => 'isLight' in o && o.layers.enable(1)), [scene]);

  useFrame(() => {
    gl.shadowMap.autoUpdate = false;
    if (on()) {
      scene.background = kit.plain;
      camera.layers.set(1);
      gl.setRenderTarget(kit.sharp);
      gl.render(scene, camera);
      kit.material.uniforms.uPicture!.value = kit.sharp.texture;
      gl.setRenderTarget(kit.soft);
      gl.render(kit.screen, kit.flat);
      gl.setRenderTarget(null);
      camera.layers.set(0);
      scene.background = kit.soft.texture;
    } else scene.background = kit.plain;
    gl.shadowMap.needsUpdate = true;
    gl.render(scene, camera);
  }, 1);
  return null;
}
