/** Loads the barista's mesh, sculpted ahead of time by scripts/sculpt.mjs. */
import { useEffect, useState } from 'react';
import { BufferAttribute, BufferGeometry } from 'three';
import type { FigureData } from './figure';

type Span = [offset: number, length: number];
interface Part {
  limit: number;
  position: Span;
  normal: Span;
  color: Span | null;
  index: Span;
}
export type Figure = Record<keyof FigureData, BufferGeometry>;

export function decodeFigure(file: ArrayBuffer): Figure {
  const headerSize = new DataView(file).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, headerSize))) as Record<keyof FigureData, Part>;
  const start = 4 + headerSize;
  return Object.fromEntries(
    Object.entries(header).map(([name, part]) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Int16Array(file, start + part.position[0], part.position[1]), 3, true));
      g.setAttribute('normal', new BufferAttribute(new Int8Array(file, start + part.normal[0], part.normal[1]), 3, true));
      if (part.color) g.setAttribute('color', new BufferAttribute(new Uint8Array(file, start + part.color[0], part.color[1]), 3, true));
      g.setIndex(new BufferAttribute(new Uint16Array(file, start + part.index[0], part.index[1]), 1));
      // Positions are stored as a share of `limit`. The mesh is scaled back up when drawn.
      g.userData.scale = part.limit;
      return [name, g];
    }),
  ) as Figure;
}

async function fetchFigure(retries = 3): Promise<Figure> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}barista.bin`);
    // Many hosts answer a missing file with the home page and a cheerful 200.
    if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(`barista.bin did not load (${r.status})`);
    return decodeFigure(await r.arrayBuffer());
  } catch (error) {
    if (retries === 0) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return fetchFigure(retries - 1);
  }
}
const load = fetchFigure();
load.catch(() => {}); // Reported below, once, by whoever uses it.

/** Null until the mesh has arrived. */
export function useFigure(): Figure | null {
  const [figure, setFigure] = useState<Figure | null>(null);
  useEffect(() => {
    let live = true;
    load.then((f) => live && setFigure(f), console.error);
    return () => void (live = false);
  }, []);
  return figure;
}
