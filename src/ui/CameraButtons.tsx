import { useState } from 'react';
import { useT } from '../i18n/useT';
import { sendCamera } from '../scene/cameraCommands';
import { Icon } from './icons';

/** Same moves as dragging and scrolling, for keyboard and single-tap users. Tucked away until asked for. */
export function CameraButtons() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div role="group" aria-label={t('view')} className="absolute top-16 right-3 z-10 flex flex-col gap-2 sm:right-5 lg:top-[4.75rem] lg:right-6">
      <button className="icon-button" aria-expanded={open} aria-label={t('view')} onClick={() => setOpen(!open)}><Icon name="camera" /></button>
      {open && (
        <>
          <button className="icon-button" onClick={() => sendCamera('left')} aria-label={t('rotateLeft')}><Icon name="left" /></button>
          <button className="icon-button" onClick={() => sendCamera('right')} aria-label={t('rotateRight')}><Icon name="right" /></button>
          <button className="icon-button" onClick={() => sendCamera('in')} aria-label={t('zoomIn')}><Icon name="plus" /></button>
          <button className="icon-button" onClick={() => sendCamera('out')} aria-label={t('zoomOut')}><Icon name="minus" /></button>
        </>
      )}
    </div>
  );
}
