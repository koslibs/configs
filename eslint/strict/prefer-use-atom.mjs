import { createAnalysis, unwrap } from './analysis.mjs';
import { collectHooks } from './hooks.mjs';

const implicitStore = Symbol('implicit store');
const defaultStore = Symbol('explicit default store');

export default {
    meta: {
        type: 'suggestion',
        schema: [],
        messages: {
            combined: 'Use one useAtom call to read and write this atom in the same store.',
        },
    },
    create(context) {
        return {
            'Program:exit'() {
                const analysis = createAnalysis(context);
                const imports = new Map();
                const importedIdentity = (info) => {
                    const key = JSON.stringify([info.module, info.name]);
                    if (!imports.has(key)) {
                        imports.set(key, Symbol(key));
                    }
                    return imports.get(key);
                };
                const identity = (node, store = false, seen = new Set()) => {
                    node = unwrap(node);
                    if (node?.type === 'MemberExpression') {
                        const namespace = analysis.imported(node.object);
                        const info = analysis.imported(node);
                        return namespace?.name === '*' && info?.name
                            ? importedIdentity(info)
                            : null;
                    }
                    if (store && node?.type === 'CallExpression' && node.arguments.length === 0) {
                        const info = analysis.imported(node.callee);
                        return ['jotai', 'jotai/vanilla'].includes(info?.module) &&
                            info.name === 'getDefaultStore'
                            ? defaultStore
                            : null;
                    }
                    if (node?.type !== 'Identifier') {
                        return null;
                    }
                    const variable = analysis.binding(node);
                    if (
                        !variable ||
                        seen.has(variable) ||
                        variable.references.some(
                            (reference) => reference.isWrite() && !reference.init
                        )
                    ) {
                        return null;
                    }
                    seen.add(variable);
                    const info = analysis.imported(node);
                    if (info) {
                        return importedIdentity(info);
                    }
                    const definition = variable.defs[0];
                    const init = unwrap(definition?.node.init);
                    if (
                        definition?.type === 'Variable' &&
                        definition.node.id.type === 'Identifier' &&
                        definition.parent.kind === 'const' &&
                        (init?.type === 'Identifier' || (store && init?.type === 'CallExpression'))
                    ) {
                        return (
                            identity(init, store, seen) ??
                            (init.type === 'Identifier' ? null : variable)
                        );
                    }
                    return variable;
                };
                const storeIdentity = (options) => {
                    options = unwrap(options);
                    if (
                        !options ||
                        (options.type === 'Identifier' &&
                            options.name === 'undefined' &&
                            !analysis.binding(options))
                    ) {
                        return implicitStore;
                    }
                    if (
                        options.type !== 'ObjectExpression' ||
                        options.properties.some(
                            (property) =>
                                property.type !== 'Property' ||
                                property.kind !== 'init' ||
                                property.method ||
                                (property.computed && property.key.type !== 'Literal')
                        )
                    ) {
                        return null;
                    }
                    const stores = options.properties.filter(
                        (property) => (property.key.name ?? property.key.value) === 'store'
                    );
                    return stores.length === 0
                        ? implicitStore
                        : identity(stores.at(-1).value, true);
                };
                for (const fn of analysis.targets) {
                    const accesses = [];
                    for (const hook of collectHooks(analysis, fn)) {
                        if (
                            !['jotai', 'jotai/react'].includes(hook.module) ||
                            !['useAtomValue', 'useSetAtom'].includes(hook.name)
                        ) {
                            continue;
                        }
                        const atom = identity(hook.node.arguments[0]);
                        const store = storeIdentity(hook.node.arguments[1]);
                        if (!atom || !store) {
                            continue;
                        }
                        if (
                            accesses.some(
                                (access) =>
                                    access.atom === atom &&
                                    access.store === store &&
                                    access.name !== hook.name
                            )
                        ) {
                            context.report({ node: hook.node, messageId: 'combined' });
                        }
                        accesses.push({ atom, store, name: hook.name });
                    }
                }
            },
        };
    },
};
