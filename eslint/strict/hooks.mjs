import { isFunction, isHookName, unwrap } from './analysis.mjs';

const groups = [
    'external',
    'project',
    'useState',
    'useRef',
    'useAtom',
    'useAtomValue',
    'useSetAtom',
    'useApi',
    'react',
];
const matchesPattern = (value, pattern) => {
    const expression = pattern
        .split('*')
        .map((part) => part.replace(/[|\\{}()[\]^$+?.]/gu, '\\$&'))
        .join('.*');
    return new RegExp(`^${expression}$`, 'u').test(value);
};

export function hookInfo(analysis, call, options = {}) {
    const callee = unwrap(call.callee);
    const imported = analysis.imported(callee);
    let name = imported?.name;
    if (!imported || imported.name === 'default') {
        name = callee?.type === 'Identifier' ? callee.name : null;
    }
    if (!isHookName(name)) {
        return null;
    }
    const module = imported?.module;
    let group = 0;
    if (module === 'react') {
        group = { useState: 2, useRef: 3 }[name] ?? 8;
    } else if (
        ['jotai', 'jotai/react'].includes(module) &&
        ['useAtom', 'useAtomValue', 'useSetAtom'].includes(name)
    ) {
        group = groups.indexOf(name);
    } else if (
        (module === '@koslibs/api' || module?.startsWith('@koslibs/api/')) &&
        name === 'useApi'
    ) {
        group = 7;
    } else if (
        (module &&
            (module.startsWith('.') ||
                (options.projectImports ?? []).some((pattern) =>
                    matchesPattern(module, pattern)
                ))) ||
        (!module && analysis.binding(callee))
    ) {
        group = 1;
    } else if (!module) {
        return null;
    }
    return { name, module, group };
}

export function collectHooks(analysis, fn, options = {}) {
    const hooks = [];
    for (const statement of fn.body.type === 'BlockStatement' ? fn.body.body : [fn.body]) {
        analysis.walk(statement, (node) => {
            if (isFunction(node) || ['ClassDeclaration', 'ClassExpression'].includes(node.type)) {
                return false;
            }
            if (node.type === 'CallExpression') {
                const info = hookInfo(analysis, node, options);
                if (info) {
                    hooks.push({ ...info, node, statement });
                }
            }
        });
    }
    return hooks.sort((a, b) => a.node.range[0] - b.node.range[0]);
}

export function hookDependencies(analysis, hooks) {
    const byCall = new Map(hooks.map((hook) => [hook.node, hook]));
    const dependencies = (root, seen = new Set()) => {
        const found = new Set();
        analysis.walk(root, (node) => {
            if (byCall.has(node)) {
                found.add(byCall.get(node));
                return false;
            }
            if (node.type !== 'Identifier') {
                return;
            }
            const variable = analysis.binding(node);
            if (!variable || seen.has(variable)) {
                return;
            }
            const definition = variable.defs[0];
            if (
                definition?.type === 'Variable' &&
                definition.parent.kind === 'const' &&
                definition.node.init
            ) {
                seen.add(variable);
                for (const hook of dependencies(definition.node.init, seen)) {
                    found.add(hook);
                }
                for (const identifier of variable.identifiers) {
                    let pattern = identifier.parent;
                    while (pattern && pattern !== definition.node) {
                        if (pattern.type === 'AssignmentPattern') {
                            for (const hook of dependencies(pattern.right, seen)) {
                                found.add(hook);
                            }
                        }
                        pattern = pattern.parent;
                    }
                }
            }
        });
        return found;
    };
    return new Map(
        hooks.map((hook) => [
            hook,
            new Set(
                hook.node.arguments
                    .flatMap((argument) => [...dependencies(argument)])
                    .filter((dependency) => dependency !== hook)
            ),
        ])
    );
}
