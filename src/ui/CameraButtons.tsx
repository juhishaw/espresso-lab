import { useState } from 'react';
import { useT } from '../i18n/useT';
import { sendCamera } from '../scene/cameraCommands';
import { Icon } from './icons';

/** Turn and zoom, for keyboard and single-tap users too. Tucked away until asked for. */
export function CameraButtons() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div role="group" aria-label={t('view')} className="absolute right-2 bottom-2 z-10 flex flex-col-reverse gap-1 lg:right-4 lg:bottom-4">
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
