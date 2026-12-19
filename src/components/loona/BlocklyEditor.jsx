import { useEffect, useRef } from 'react';
import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import { defineLoonaBlocks } from './loonaBlocks';

/* Χώρος εργασίας Blockly για τη Loona.
   state: αποθηκευμένο πρόγραμμα (Blockly serialization). readOnly: μόνο προβολή (admin).
   onReady(ws): δίνει το workspace στον γονέα (για εκτέλεση και αποθήκευση). onChange(state): σε κάθε αλλαγή. */

const theme = Blockly.Theme.defineTheme('loona', {
  base: Blockly.Themes.Classic,
  fontStyle: { family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', weight: '600', size: 12 },
  componentStyles: {
    workspaceBackgroundColour: '#f7f9fb',
    toolboxBackgroundColour: '#ffffff',
    flyoutBackgroundColour: '#eef2f6',
    flyoutOpacity: 1,
    scrollbarColour: '#c5ced8',
  },
});

const STARTER = {
  blocks: { languageVersion: 0, blocks: [{ type: 'loona_start', x: 30, y: 30 }] },
};

const BlocklyEditor = ({ lang, state, readOnly = false, onReady, onChange, className = '' }) => {
  const host = useRef(null);
  const wsRef = useRef(null);
  const cb = useRef({ onReady, onChange });
  cb.current = { onReady, onChange };
  // Η κατάσταση διαβάζεται μόνο όταν στήνεται το workspace (αλλαγή γλώσσας ή νέο πρόγραμμα από τον γονέα)
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const toolbox = defineLoonaBlocks(lang);
    const ws = Blockly.inject(host.current, {
      toolbox: readOnly ? undefined : toolbox,
      readOnly,
      renderer: 'zelos',
      media: '/blockly-media/', // τοπικά, όχι από εξωτερικό CDN
      theme,
      trashcan: !readOnly,
      sounds: false,
      move: { scrollbars: true, drag: true, wheel: false },
      zoom: { controls: true, wheel: true, startScale: readOnly ? 0.75 : 0.85, minScale: 0.4, maxScale: 1.6, scaleSpeed: 1.15, pinch: true },
      grid: readOnly ? undefined : { spacing: 24, length: 2, colour: '#dde3ea', snap: false },
    });
    wsRef.current = ws;
    try {
      Blockly.serialization.workspaces.load(stateRef.current || STARTER, ws);
    } catch {
      Blockly.serialization.workspaces.load(STARTER, ws);
    }
    if (readOnly) {
      // Προβολή: όλο το πρόγραμμα να χωράει στο πλαίσιο, χωρίς υπερβολικό ζουμ σε μικρά προγράμματα
      requestAnimationFrame(() => {
        Blockly.svgResize(ws);
        ws.zoomToFit();
        if (ws.scale > 0.9) ws.setScale(0.9);
        ws.scrollCenter();
      });
    }

    const listener = (e) => {
      if (e.isUiEvent || e.type === Blockly.Events.FINISHED_LOADING) return;
      cb.current.onChange?.(Blockly.serialization.workspaces.save(ws));
    };
    ws.addChangeListener(listener);
    cb.current.onReady?.(ws);

    const ro = new ResizeObserver(() => Blockly.svgResize(ws));
    ro.observe(host.current);
    return () => {
      ro.disconnect();
      cb.current.onReady?.(null);
      ws.dispose();
      wsRef.current = null;
    };
    // Το workspace ξαναστήνεται μόνο όταν αλλάζει γλώσσα ή λειτουργία (το state περνά μέσω ref)
  }, [lang, readOnly]);

  return <div ref={host} className={`loona-blockly ${className}`} />;
};

export default BlocklyEditor;
