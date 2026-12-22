import { useCallback, useEffect, useRef, useState } from 'react';
import { createEngine } from './engine';

/* Συνδέει τον engine με το React και τη σκηνή. onFx: για όποιον θέλει να ξέρει π.χ. ότι κέρδισε το παιδί. */
export default function useEngine({ getWorkspace, texts, onFx }) {
  const [state, setState] = useState(null);
  const [world, setWorld] = useState(null);
  const stage = useRef(null);
  const live = useRef({});
  live.current = { texts, onFx };
  const ref = useRef(null);
  if (!ref.current) {
    ref.current = createEngine({
      getWorkspace: () => getWorkspace?.() || null,
      emit: setState,
      fx: (name, data) => { stage.current?.fx(name, data); live.current.onFx?.(name, data); },
      texts: () => live.current.texts,
    });
  }
  const engine = ref.current;
  const load = useCallback((w) => { engine.load(w); setWorld(w); }, [engine]);
  useEffect(() => () => engine.dispose(), [engine]);
  return { engine, state, world, load, stage };
}
