/**
 * Decides what fills the stage: the 3D scene, or a light 2D drawing.
 * The 3D code is a separate chunk that is only downloaded when it will be used.
 */
import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { useT } from '../i18n/useT';
import { CameraButtons } from './CameraButtons';
import { FallbackCup } from './FallbackCup';

const Scene = lazy(() => import('../scene/Scene'));

/** WebGL2 missing, drawn in software, or very little memory: skip 3D. `?simple` forces it. */
export function canRun3D(): boolean {
  if (new URLSearchParams(location.search).has('simple')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
    return !/swiftshader|llvmpipe|software/i.test(renderer) && memory > 1;
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function SceneStage() {
  const t = useT();
  const [use3D, setUse3D] = useState(canRun3D);

  if (!use3D) return <FallbackCup onRetry={() => setUse3D(true)} />;
  return (
    <SceneBoundary onError={() => setUse3D(false)}>
      <Suspense fallback={<p className="grid h-full place-items-center text-lg text-soft">{t('loadingScene')}</p>}>
        <div role="img" aria-label={t('sceneLabel')} className="rise h-full">
          <Scene onContextLost={() => setUse3D(false)} />
        </div>
        <CameraButtons />
      </Suspense>
    </SceneBoundary>
  );
}
