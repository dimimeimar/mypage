import * as Blockly from 'blockly/core';
import * as BlocklyEl from 'blockly/msg/el';
import * as BlocklyEn from 'blockly/msg/en';
import { loonaBlocksText } from '../../data/loona_data';

/* Τα blocks της Loona. Οι τιμές των επιλογών (FORWARD, HAPPY κ.λπ.) είναι ίδιες σε όλες τις γλώσσες,
   οπότε ένα αποθηκευμένο πρόγραμμα ανοίγει σωστά και στα ελληνικά και στα αγγλικά. */

export const COLORS = {
  events: '#e6a100',
  motion: '#4c7ff0',
  looks: '#9a5cf0',
  sound: '#cf4fb4',
  control: '#f08a24',
  sensors: '#12a37f',
};

const opts = (map) => Object.entries(map).map(([value, label]) => [label, value]);

export function defineLoonaBlocks(lang) {
  const t = loonaBlocksText[lang] || loonaBlocksText.en;
  Blockly.setLocale(lang === 'el' ? BlocklyEl : BlocklyEn);

  const hat = (type, message, args = []) => ({
    init() {
      this.jsonInit({ type, message0: message, args0: args, nextStatement: null, colour: COLORS.events });
      this.hat = 'cap';
    },
  });
  const things = { type: 'field_dropdown', name: 'THING', options: opts(t.things) };

  Blockly.Blocks.loona_start = hat('loona_start', `▶ ${t.start}`);
  Blockly.Blocks.loona_touch = hat('loona_touch', t.touch);
  Blockly.Blocks.loona_sees = hat('loona_sees', t.sees, [things]);
  Blockly.Blocks.loona_hears = hat('loona_hears', t.hears);

  const stmt = (type, json) => ({
    init() {
      this.jsonInit({ type, previousStatement: null, nextStatement: null, ...json });
    },
  });

  Blockly.Blocks.loona_move = stmt('loona_move', {
    message0: t.move,
    args0: [
      { type: 'field_dropdown', name: 'DIR', options: [[t.forward, 'FORWARD'], [t.backward, 'BACKWARD']] },
      { type: 'field_number', name: 'STEPS', value: 1, min: 1, max: 10, precision: 1 },
    ],
    colour: COLORS.motion,
  });
  Blockly.Blocks.loona_turn = stmt('loona_turn', {
    message0: t.turn,
    args0: [
      { type: 'field_dropdown', name: 'DIR', options: [[t.left, 'LEFT'], [t.right, 'RIGHT']] },
      { type: 'field_dropdown', name: 'DEG', options: [['90', '90'], ['45', '45'], ['180', '180']] },
    ],
    colour: COLORS.motion,
  });
  Blockly.Blocks.loona_spin = stmt('loona_spin', { message0: t.spin, colour: COLORS.motion });

  Blockly.Blocks.loona_face = stmt('loona_face', {
    message0: t.face,
    args0: [{ type: 'field_dropdown', name: 'FACE', options: opts(t.faces) }],
    colour: COLORS.looks,
  });
  Blockly.Blocks.loona_trick = stmt('loona_trick', {
    message0: t.trick,
    args0: [{ type: 'field_dropdown', name: 'TRICK', options: opts(t.tricks) }],
    colour: COLORS.looks,
  });

  Blockly.Blocks.loona_say = stmt('loona_say', {
    message0: t.say,
    args0: [{ type: 'field_input', name: 'TEXT', text: t.sayDefault }],
    colour: COLORS.sound,
  });
  Blockly.Blocks.loona_sound = stmt('loona_sound', {
    message0: t.sound,
    args0: [{ type: 'field_dropdown', name: 'SOUND', options: opts(t.sounds) }],
    colour: COLORS.sound,
  });

  Blockly.Blocks.loona_wait = stmt('loona_wait', {
    message0: t.wait,
    args0: [{ type: 'field_number', name: 'SECS', value: 1, min: 0.5, max: 10, precision: 0.5 }],
    colour: COLORS.control,
  });
  Blockly.Blocks.loona_repeat = stmt('loona_repeat', {
    message0: `${t.repeat} %2 %3`,
    args0: [
      { type: 'field_number', name: 'TIMES', value: 3, min: 1, max: 20, precision: 1 },
      { type: 'input_dummy' },
      { type: 'input_statement', name: 'DO' },
    ],
    colour: COLORS.control,
  });
  Blockly.Blocks.loona_forever = {
    init() {
      this.jsonInit({
        type: 'loona_forever', message0: `${t.forever} %1 %2`,
        args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
        previousStatement: null, colour: COLORS.control,
      });
    },
  };
  const cond = { type: 'input_value', name: 'COND', check: 'Boolean' };
  Blockly.Blocks.loona_if = stmt('loona_if', {
    message0: `${t.if} %2 %3`,
    args0: [cond, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    colour: COLORS.control,
  });
  Blockly.Blocks.loona_ifelse = stmt('loona_ifelse', {
    message0: `${t.if} %2 %3`,
    args0: [cond, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    message1: `${t.else} %1`,
    args1: [{ type: 'input_statement', name: 'ELSE' }],
    colour: COLORS.control,
  });
  Blockly.Blocks.loona_end = {
    init() { this.jsonInit({ type: 'loona_end', message0: t.end, previousStatement: null, colour: COLORS.control }); },
  };

  const bool = (type, json) => ({
    init() { this.jsonInit({ type, output: 'Boolean', colour: COLORS.sensors, ...json }); },
  });
  Blockly.Blocks.loona_sense_obstacle = bool('loona_sense_obstacle', { message0: t.obstacle });
  Blockly.Blocks.loona_sense_touch = bool('loona_sense_touch', { message0: t.touched });
  Blockly.Blocks.loona_sense_sees = bool('loona_sense_sees', { message0: t.seesQ, args0: [things] });
  Blockly.Blocks.loona_not = bool('loona_not', {
    message0: t.not,
    args0: [{ type: 'input_value', name: 'A', check: 'Boolean' }],
  });

  const cat = (key, kinds) => ({
    kind: 'category', name: t.cat[key], colour: COLORS[key],
    contents: kinds.map((type) => ({ kind: 'block', type })),
  });
  return {
    kind: 'categoryToolbox',
    contents: [
      cat('events', ['loona_start', 'loona_touch', 'loona_sees', 'loona_hears']),
      cat('motion', ['loona_move', 'loona_turn', 'loona_spin']),
      cat('looks', ['loona_face', 'loona_trick']),
      cat('sound', ['loona_say', 'loona_sound']),
      cat('control', ['loona_wait', 'loona_repeat', 'loona_forever', 'loona_if', 'loona_ifelse', 'loona_end']),
      cat('sensors', ['loona_sense_obstacle', 'loona_sense_touch', 'loona_sense_sees', 'loona_not']),
    ],
  };
}

export const EVENT_TYPES = ['loona_start', 'loona_touch', 'loona_sees', 'loona_hears'];

/* Το πρόγραμμα ως κείμενο με εσοχές (για τον admin και για να περαστεί στην εφαρμογή της Loona) */
export function programText(ws) {
  const lines = [];
  const inlineText = (b) => b.inputList.map((inp) => [
    ...inp.fieldRow.map((f) => f.getText()).filter(Boolean),
    ...(inp.type === Blockly.inputs.inputTypes.VALUE ? [inp.connection.targetBlock() ? `(${inlineText(inp.connection.targetBlock())})` : '( )'] : []),
  ].join(' ')).filter(Boolean).join(' ');
  const walk = (block, depth) => {
    for (let b = block; b; b = b.getNextBlock()) {
      if (!b.isEnabled()) continue;
      let head = [];
      for (const inp of b.inputList) {
        if (inp.type === Blockly.inputs.inputTypes.STATEMENT) {
          head.push(...inp.fieldRow.map((f) => f.getText()).filter(Boolean));
          if (head.length) { lines.push(`${'    '.repeat(depth)}${head.join(' ')}:`); head = []; }
          walk(inp.connection.targetBlock(), depth + 1);
        } else {
          head.push(...inp.fieldRow.map((f) => f.getText()).filter(Boolean));
          if (inp.type === Blockly.inputs.inputTypes.VALUE) {
            const c = inp.connection.targetBlock();
            head.push(c ? `(${inlineText(c)})` : '( )');
          }
        }
      }
      if (head.length) lines.push(`${'    '.repeat(depth)}${head.join(' ')}`);
    }
  };
  const tops = ws.getTopBlocks(true).filter((b) => EVENT_TYPES.includes(b.type));
  tops.forEach((top, i) => {
    if (i) lines.push('');
    lines.push(`${inlineText(top)}:`);
    walk(top.getNextBlock(), 1);
  });
  return lines.join('\n').replace(/ °/g, '°');
}

/* Πόσα blocks κρέμονται κάτω από γεγονότα (τα σκόρπια δεν μετράνε) */
export function usefulBlockCount(ws) {
  return ws.getTopBlocks(false)
    .filter((b) => EVENT_TYPES.includes(b.type))
    .reduce((n, b) => n + b.getDescendants(false).length - 1, 0);
}
