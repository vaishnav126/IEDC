export type GateType = "AND" | "OR" | "NOT" | "XOR" | "NAND" | "NOR";

export type GateNode = {
  id: string;
  type: GateType;
  inputs: string[]; // input node ids or source ids (inA, inB, inC, or other gate ids)
  // position for SVG layout (grid-ish)
  x: number;
  y: number;
  label?: string;
};

export type LevelSource = { id: string; label: string; fixed?: 0 | 1; x: number; y: number };

export type LogicLevel = {
  id: string;
  name: string;
  description: string;
  inputs: LevelSource[]; // toggles (fixed means not toggleable)
  gates: GateNode[];
  outputFrom: string; // gate id feeding bulb
  target: 0 | 1; // desired bulb output
  // optional: player must pick a gate type for a slot
  choice?: { gateId: string; options: GateType[]; answer: GateType };
  hint: string; // truth-table style hint
  explanation: string; // shown after completion
};

function g(id: string, type: GateType, inputs: string[], x: number, y: number): GateNode {
  return { id, type, inputs, x, y };
}
function inp(id: string, label: string, x: number, y: number, fixed?: 0 | 1): LevelSource {
  return { id, label, x, y, fixed };
}

export const LOGIC_LEVELS: LogicLevel[] = [
  {
    id: "l1", name: "Level 1: AND gate", description: "Turn both inputs ON to light the bulb.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","AND",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    hint: "AND: output is 1 only when A=1 and B=1.",
    explanation: "An AND gate outputs 1 only if ALL its inputs are 1."
  },
  {
    id: "l2", name: "Level 2: OR gate", description: "Turn either input ON to light the bulb.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","OR",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    hint: "OR: output is 1 when A=1 or B=1 (or both).",
    explanation: "An OR gate outputs 1 if ANY input is 1."
  },
  {
    id: "l3", name: "Level 3: NOT gate", description: "Flip the input so the bulb turns ON.",
    inputs: [inp("a","A",40,110)],
    gates: [g("g1","NOT",["a"],180,110)],
    outputFrom: "g1", target: 1,
    hint: "NOT: output is the opposite of A. A=0 -> 1, A=1 -> 0.",
    explanation: "A NOT gate (inverter) flips the input: 0 becomes 1, 1 becomes 0."
  },
  {
    id: "l4", name: "Level 4: NAND", description: "Make the NAND output go HIGH.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","NAND",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    hint: "NAND is NOT-AND: it outputs 0 only when both inputs are 1.",
    explanation: "A NAND gate is the opposite of AND. It's 0 only when A=1 and B=1."
  },
  {
    id: "l5", name: "Level 5: XOR", description: "Light the bulb using XOR (inputs must differ).",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","XOR",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    hint: "XOR: output is 1 when inputs are different (A!=B).",
    explanation: "XOR (exclusive OR) outputs 1 when exactly one input is 1."
  },
  {
    id: "l6", name: "Level 6: NOR", description: "Make the NOR gate output 1.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","NOR",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    hint: "NOR is NOT-OR: it outputs 1 only when both inputs are 0.",
    explanation: "A NOR gate outputs 1 only when ALL inputs are 0."
  },
  {
    id: "l7", name: "Level 7: AND then NOT", description: "Two gates in a row. Light the bulb.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","AND",["a","b"],170,110), g("g2","NOT",["g1"],290,110)],
    outputFrom: "g2", target: 1,
    hint: "AND gives 1 only for A=1,B=1. NOT flips it. You want the final output to be 1.",
    explanation: "This is a NAND built from AND + NOT. The bulb lights unless both inputs are ON."
  },
  {
    id: "l8", name: "Level 8: OR then NOT", description: "Make the final output 1.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","OR",["a","b"],170,110), g("g2","NOT",["g1"],290,110)],
    outputFrom: "g2", target: 1,
    hint: "OR is 1 if any input is 1. NOT flips that. When does NOR become 1?",
    explanation: "OR + NOT makes a NOR gate. Output is 1 only when both A and B are 0."
  },
  {
    id: "l9", name: "Level 9: Two-step AND", description: "Three inputs, two AND gates. Light the bulb.",
    inputs: [inp("a","A",40,50), inp("b","B",40,120), inp("c","C",40,190)],
    gates: [g("g1","AND",["a","b"],170,85), g("g2","AND",["g1","c"],300,130)],
    outputFrom: "g2", target: 1,
    hint: "AND needs all its inputs to be 1. Both gates are AND.",
    explanation: "Chained AND gates mean every input must be 1 for the output to be 1."
  },
  {
    id: "l10", name: "Level 10: Mix it up", description: "AND feeds into OR. Light the bulb.",
    inputs: [inp("a","A",40,50), inp("b","B",40,120), inp("c","C",40,190)],
    gates: [g("g1","AND",["a","b"],170,85), g("g2","OR",["g1","c"],300,130)],
    outputFrom: "g2", target: 1,
    hint: "The OR lights if C is 1, OR if (A AND B) is 1.",
    explanation: "Combining gates lets you build conditions: (A AND B) OR C."
  },
  {
    id: "l11", name: "Level 11: Choose the gate", description: "Pick the right gate so the bulb lights when A and B differ.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","AND",["a","b"],180,110)], // placeholder, player chooses
    outputFrom: "g1", target: 1,
    choice: { gateId: "g1", options: ["AND","OR","XOR","NAND"], answer: "XOR" },
    hint: "Which gate outputs 1 only when inputs are different?",
    explanation: "XOR outputs 1 when inputs differ - useful for comparators and adders."
  },
  {
    id: "l12", name: "Level 12: Choose the gate", description: "Pick the gate that lights the bulb only when BOTH inputs are OFF.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","OR",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    choice: { gateId: "g1", options: ["AND","OR","NOR","XOR"], answer: "NOR" },
    hint: "You need output 1 only when A=0 and B=0.",
    explanation: "NOR gives 1 only when all inputs are 0 - the opposite of OR."
  },
  {
    id: "l13", name: "Level 13: NOT + AND", description: "Use the inverter to light the bulb.",
    inputs: [inp("a","A",40,70), inp("b","B",40,170)],
    gates: [g("g1","NOT",["a"],150,70), g("g2","AND",["g1","b"],280,120)],
    outputFrom: "g2", target: 1,
    hint: "g2 needs both its inputs to be 1. g1 inverts A.",
    explanation: "This circuit outputs 1 when A is OFF and B is ON (NOT A AND B)."
  },
  {
    id: "l14", name: "Level 14: Triple combo", description: "OR then AND with a third input. Light the bulb.",
    inputs: [inp("a","A",40,50), inp("b","B",40,120), inp("c","C",40,190)],
    gates: [g("g1","OR",["a","b"],170,85), g("g2","AND",["g1","c"],300,130)],
    outputFrom: "g2", target: 1,
    hint: "g2 is AND: it needs g1=1 and C=1. g1 is OR: A or B must be 1.",
    explanation: "(A OR B) AND C means C must be ON and at least one of A/B must be ON."
  },
  {
    id: "l15", name: "Level 15: Make it OFF", description: "Target changed: make the bulb turn OFF (output 0).",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","XOR",["a","b"],180,110)],
    outputFrom: "g1", target: 0,
    hint: "XOR outputs 1 when inputs differ. How do you make it output 0?",
    explanation: "XOR outputs 0 when both inputs are the same (both 0 or both 1)."
  },
  {
    id: "l16", name: "Level 16: Choose wisely", description: "Pick the gate that gives 1 when NOT both inputs are 1.",
    inputs: [inp("a","A",40,70), inp("b","B",40,150)],
    gates: [g("g1","AND",["a","b"],180,110)],
    outputFrom: "g1", target: 1,
    choice: { gateId: "g1", options: ["NAND","NOR","XOR","AND"], answer: "NAND" },
    hint: "'Not both inputs are 1' is the English for which gate?",
    explanation: "NAND means NOT AND - it blocks only the case where both inputs are 1."
  },
  {
    id: "l17", name: "Level 17: Inverter chain", description: "Two NOT gates. Make the bulb light.",
    inputs: [inp("a","A",40,110)],
    gates: [g("g1","NOT",["a"],160,110), g("g2","NOT",["g1"],280,110)],
    outputFrom: "g2", target: 1,
    hint: "NOT flips, then NOT flips again. What happens?",
    explanation: "Two inverters cancel out: NOT(NOT(A)) = A. This is called double negation."
  },
  {
    id: "l18", name: "Level 18: The safety lock", description: "Bulb should light only when A is ON and B is OFF.",
    inputs: [inp("a","A",40,70), inp("b","B",40,170)],
    gates: [g("g1","NOT",["b"],150,170), g("g2","AND",["a","g1"],280,120)],
    outputFrom: "g2", target: 1,
    hint: "B goes through NOT. AND needs A=1 and (NOT B)=1.",
    explanation: "A AND (NOT B) is a common 'enable with inhibit' pattern in logic design."
  },
  {
    id: "l19", name: "Level 19: XOR puzzle", description: "Make the final output 1.",
    inputs: [inp("a","A",40,50), inp("b","B",40,120), inp("c","C",40,190)],
    gates: [g("g1","XOR",["a","b"],170,85), g("g2","XOR",["g1","c"],300,130)],
    outputFrom: "g2", target: 1,
    hint: "XOR chain: output is 1 when an odd number of inputs are 1.",
    explanation: "Chained XOR gives odd-parity: 1 when an odd number of inputs are ON. Used in parity checks and adders."
  },
  {
    id: "l20", name: "Level 20: Full combo", description: "Final challenge: (A AND B) OR (NOT C). Light the bulb.",
    inputs: [inp("a","A",40,45), inp("b","B",40,115), inp("c","C",40,195)],
    gates: [g("g1","AND",["a","b"],170,80), g("g2","NOT",["c"],170,195), g("g3","OR",["g1","g2"],310,135)],
    outputFrom: "g3", target: 1,
    hint: "g3 is OR: it lights if g1 is 1 OR g2 is 1. g2 is NOT C. g1 is A AND B.",
    explanation: "You combined AND, NOT and OR to build (A AND B) OR (NOT C) - a real logic expression."
  },
];

export function evalGate(type: GateType, inputs: number[]): 0 | 1 {
  const a = inputs[0] ? 1 : 0;
  const b = inputs[1] ? 1 : 0;
  switch (type) {
    case "AND": return (a && b) ? 1 : 0;
    case "OR": return (a || b) ? 1 : 0;
    case "NOT": return a ? 0 : 1;
    case "XOR": return (a !== b) ? 1 : 0;
    case "NAND": return (a && b) ? 0 : 1;
    case "NOR": return (a || b) ? 0 : 1;
  }
}

export function evaluateCircuit(level: LogicLevel, inputValues: Record<string, 0 | 1>, choiceOverride?: GateType): { values: Record<string, 0 | 1>; output: 0 | 1 } {
  const values: Record<string, 0 | 1> = {};
  for (const inp of level.inputs) {
    values[inp.id] = inp.fixed !== undefined ? inp.fixed : (inputValues[inp.id] ?? 0);
  }
  // evaluate gates in order (levels are authored in dependency order)
  for (const gate of level.gates) {
    const type = (choiceOverride && level.choice?.gateId === gate.id) ? choiceOverride : gate.type;
    const ins = gate.inputs.map((id) => values[id] ?? 0);
    values[gate.id] = evalGate(type, ins);
  }
  const output = values[level.outputFrom] ?? 0;
  return { values, output };
}
