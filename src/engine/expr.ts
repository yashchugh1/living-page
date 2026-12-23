/**
 * A tiny formula language. Scenes come from a model that has just read an untrusted photo,
 * so formulas are parsed here and never handed to the JavaScript engine.
 */
export type Scope = Record<string, number>;
export type Formula = (scope: Scope) => number;

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const mod = (a: number, b: number) => (b === 0 ? NaN : ((a % b) + b) % b);

const FUNCTIONS: Record<string, { args: [number, number]; run: (...a: number[]) => number }> = {
  sin: { args: [1, 1], run: Math.sin }, cos: { args: [1, 1], run: Math.cos }, tan: { args: [1, 1], run: Math.tan },
  asin: { args: [1, 1], run: Math.asin }, acos: { args: [1, 1], run: Math.acos }, atan: { args: [1, 1], run: Math.atan },
  atan2: { args: [2, 2], run: Math.atan2 }, sqrt: { args: [1, 1], run: Math.sqrt }, abs: { args: [1, 1], run: Math.abs },
  exp: { args: [1, 1], run: Math.exp }, log: { args: [1, 1], run: Math.log }, sign: { args: [1, 1], run: Math.sign },
  floor: { args: [1, 1], run: Math.floor }, ceil: { args: [1, 1], run: Math.ceil }, round: { args: [1, 1], run: Math.round },
  hypot: { args: [2, 2], run: Math.hypot }, min: { args: [1, 8], run: Math.min }, max: { args: [1, 8], run: Math.max },
  mod: { args: [2, 2], run: mod }, clamp: { args: [3, 3], run: clamp },
  lerp: { args: [3, 3], run: (a, b, t) => a + (b - a) * t },
  smoothstep: { args: [3, 3], run: (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); } },
  /** 0 to 1 to 0 bump while the phase (0..1) is between from and to. */
  pulse: { args: [3, 3], run: (p, from, to) => { const q = mod(p, 1); return q < from || q > to ? 0 : Math.sin(((q - from) / (to - from)) * Math.PI); } },
};
const CONSTANTS: Scope = { pi: Math.PI, tau: TAU };
export const RESERVED: ReadonlySet<string> = new Set([...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), "t"]);
export const FUNCTION_NAMES = Object.keys(FUNCTIONS);

const TOKEN = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|!=|&&|\|\||[-+*/%^()<>!?:,]))/iy;

function tokenize(source: string): string[] {
  const out: string[] = [];
  TOKEN.lastIndex = 0;
  while (source.slice(TOKEN.lastIndex).trim()) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(source);
    if (!m) throw new Error(`cannot read "${source.slice(at).trim().slice(0, 12)}"`);
    out.push(m[1] ?? m[2] ?? m[3]!);
  }
  return out;
}

const BINARY: Record<string, { level: number; run: (a: number, b: number) => number }> = {
  "||": { level: 1, run: (a, b) => +(a !== 0 || b !== 0) }, "&&": { level: 2, run: (a, b) => +(a !== 0 && b !== 0) },
  "==": { level: 3, run: (a, b) => +(Math.abs(a - b) < 1e-9) }, "!=": { level: 3, run: (a, b) => +(Math.abs(a - b) >= 1e-9) },
  "<": { level: 4, run: (a, b) => +(a < b) }, ">": { level: 4, run: (a, b) => +(a > b) },
  "<=": { level: 4, run: (a, b) => +(a <= b + 1e-9) }, ">=": { level: 4, run: (a, b) => +(a >= b - 1e-9) },
  "+": { level: 5, run: (a, b) => a + b }, "-": { level: 5, run: (a, b) => a - b },
  "*": { level: 6, run: (a, b) => a * b }, "/": { level: 6, run: (a, b) => a / b }, "%": { level: 6, run: mod },
};

/** Compiles a formula. Throws a short, readable error if it is malformed or uses an unknown name. */
export function compile(source: string | number, known: ReadonlySet<string>): Formula {
  if (typeof source === "number") {
    if (!Number.isFinite(source)) throw new Error("not a finite number");
    return () => source;
  }
  if (typeof source !== "string" || !source.trim()) throw new Error("empty formula");
  if (source.length > 600) throw new Error("formula is longer than 600 characters");
  const tokens = tokenize(source);
  let pos = 0, depth = 0;
  const peek = () => tokens[pos];
  const eat = (want: string) => {
    if (tokens[pos] !== want) throw new Error(`expected "${want}" but found "${tokens[pos] ?? "the end"}"`);
    pos++;
  };

  function ternary(): Formula {
    if (++depth > 60) throw new Error("formula is nested too deeply");
    const test = binary(1);
    let result = test;
    if (peek() === "?") {
      pos++; const yes = ternary(); eat(":"); const no = ternary();
      result = (s) => (test(s) !== 0 ? yes(s) : no(s));
    }
    depth--;
    return result;
  }
  function binary(level: number): Formula {
    if (level > 6) return unary();
    let left = binary(level + 1);
    for (let op = BINARY[peek() ?? ""]; op?.level === level; op = BINARY[peek() ?? ""]) {
      pos++;
      const a = left, b = binary(level + 1), run = op.run;
      left = (s) => run(a(s), b(s));
    }
    return left;
  }
  function unary(): Formula {
    const op = peek();
    if (op === "-" || op === "+" || op === "!") {
      if (++depth > 60) throw new Error("formula is nested too deeply");
      pos++; const x = unary(); depth--;
      return op === "-" ? (s) => -x(s) : op === "!" ? (s) => +(x(s) === 0) : x;
    }
    return power();
  }
  function power(): Formula {
    const base = atom();
    if (peek() !== "^") return base;
    pos++; const exponent = unary();
    return (s) => Math.pow(base(s), exponent(s));
  }
  function atom(): Formula {
    const tok = tokens[pos++];
    if (tok === undefined) throw new Error("formula ends too early");
    if (tok === "(") { const x = ternary(); eat(")"); return x; }
    if (/^[\d.]/.test(tok)) { const n = Number(tok); return () => n; }
    if (!/^[A-Za-z_]/.test(tok)) throw new Error(`unexpected "${tok}"`);
    if (peek() === "(") {
      const fn = Object.hasOwn(FUNCTIONS, tok) ? FUNCTIONS[tok] : undefined;
      if (!fn) throw new Error(`unknown function "${tok}"; use one of ${FUNCTION_NAMES.join(", ")}`);
      pos++;
      const args: Formula[] = [];
      if (peek() !== ")") { args.push(ternary()); while (peek() === ",") { pos++; args.push(ternary()); } }
      eat(")");
      if (args.length < fn.args[0] || args.length > fn.args[1]) throw new Error(`${tok}() takes ${fn.args[0]}${fn.args[1] > fn.args[0] ? ` to ${fn.args[1]}` : ""} value(s), got ${args.length}`);
      return (s) => fn.run(...args.map((a) => a(s)));
    }
    if (Object.hasOwn(CONSTANTS, tok)) { const c = CONSTANTS[tok]!; return () => c; }
    if (tok !== "t" && !known.has(tok)) throw new Error(`unknown name "${tok}"`);
    return (s) => s[tok] ?? NaN;
  }

  const result = ternary();
  if (pos < tokens.length) throw new Error(`unexpected "${tokens[pos]}"`);
  return result;
}
