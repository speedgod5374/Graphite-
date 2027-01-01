export function parseAction(answer, partial = false) {
  const m =
    answer.match(
      /^:::(lesson|append|replace|schedule)\b[ \t]*([^\n]*)\n([\s\S]*?)^:::end\b/m,
    ) ||
    (partial
      ? answer.match(
          /^:::(lesson|append|replace|schedule)\b[ \t]*([^\n]*)\n([\s\S]*)/m,
        )
      : null);
  if (!m) return { answer };
  return {
    answer: answer.slice(0, m.index).trim(),
    op: m[1],
    title: m[2].trim().slice(0, 100),
    body: m[3].trim(),
  };
}
