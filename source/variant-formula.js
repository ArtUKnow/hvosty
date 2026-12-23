// Parse once per edit, then apply the same arithmetic to each student.
function variantFormula(source) {
  const tokens =
    source
      .toLowerCase()
      .replaceAll("−", "-")
      .replaceAll("×", "*")
      .replaceAll("÷", "/")
      .match(/\d+(?:[.,]\d+)?|[a-z]+|\S/g) || [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, mod: 2, "^": 3 };
  const functions = {
    floor: Math.floor,
    ceil: Math.ceil,
    round: Math.round,
    abs: Math.abs,
  };
  let index = 0;
  let hasVariable = false;

  function apply(op, a, b) {
    switch (op) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "*":
        return a * b;
      case "/":
        return b === 0 ? NaN : a / b;
      case "^":
        return a ** b;
      case "mod":
      case "%": {
        if (b <= 0) return NaN;
        const r = a % b;
        return r < 0 ? r + b : r;
      }
    }
  }

  function operand() {
    const token = tokens[index++];
    if (token === "-" || token === "+") {
      const arg = expression(3);
      return (student) => (token === "-" ? -arg(student) : arg(student));
    }
    if (token === "(" || Object.hasOwn(functions, token)) {
      if (token !== "(" && tokens[index++] !== "(")
        throw Error("После названия функции нужны скобки.");
      const arg = expression(1);
      if (tokens[index++] !== ")") throw Error("Проверь скобки в формуле.");
      return token === "(" ? arg : (student) => functions[token](arg(student));
    }
    if (["n", "z", "s"].includes(token)) {
      hasVariable = true;
      return (student) => student[token];
    }
    if (/^\d/.test(token)) {
      const value = Number(token.replace(",", "."));
      if (value > Number.MAX_SAFE_INTEGER)
        throw Error("Слишком большое число.");
      return () => value;
    }
    throw Error("Здесь нужно число, n, z, s или выражение в скобках.");
  }

  function expression(min) {
    let result = operand();
    while (
      Object.hasOwn(precedence, tokens[index]) &&
      precedence[tokens[index]] >= min
    ) {
      const op = tokens[index++];
      const left = result;
      const right = expression(precedence[op] + (op === "^" ? 0 : 1));
      result = (student) => {
        const a = left(student),
          b = right(student);
        if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
        const value = apply(op, a, b);
        return Math.abs(value) <= Number.MAX_SAFE_INTEGER ? value : NaN;
      };
    }
    return result;
  }

  const calculate = expression(1);
  if (index !== tokens.length) throw Error("Проверь знаки действий и скобки.");
  return { calculate, hasVariable };
}
