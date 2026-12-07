export function checkSpacing(context, previous, next, blankLines) {
    const source = context.sourceCode;
    const gap = source.text.slice(previous.range[1], next.range[0]);
    const actual = gap
        .split(/\r?\n/u)
        .slice(1, -1)
        .filter((line) => line.trim() === '').length;
    if (actual === blankLines) {
        return;
    }
    context.report({
        node: next,
        messageId: 'spacing',
        data: { count: String(blankLines) },
        fix: /^\s*$/u.test(gap)
            ? (fixer) => {
                  const newline = source.text.includes('\r\n') ? '\r\n' : '\n';
                  const indent = source.lines[next.loc.start.line - 1].match(/^[\t ]*/u)[0];
                  return fixer.replaceTextRange(
                      [previous.range[1], next.range[0]],
                      newline.repeat(blankLines + 1) + indent
                  );
              }
            : null,
    });
}
