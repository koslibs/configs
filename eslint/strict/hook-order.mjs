import { createAnalysis } from './analysis.mjs';
import { collectHooks, hookDependencies } from './hooks.mjs';
import { checkSpacing } from './spacing.mjs';

const compare = (first, second) => {
    for (let index = 0; index < Math.max(first.length, second.length); index += 1) {
        if (first[index] === undefined) {
            return -1;
        }
        if (second[index] === undefined) {
            return 1;
        }
        if (first[index] !== second[index]) {
            return first[index] - second[index];
        }
    }
    return 0;
};
const controlTypes = new Set([
    'IfStatement',
    'SwitchStatement',
    'ForStatement',
    'ForInStatement',
    'ForOfStatement',
    'WhileStatement',
    'DoWhileStatement',
]);

export default {
    meta: {
        type: 'suggestion',
        fixable: 'whitespace',
        schema: [
            {
                type: 'object',
                properties: {
                    projectImports: { type: 'array', items: { type: 'string' }, uniqueItems: true },
                },
                additionalProperties: false,
            },
        ],
        messages: {
            order: 'Place {{name}} in hook group order, after the values it depends on.',
            dependency: 'Place {{name}} after the hook supplying a required value.',
            spacing: 'Use {{count}} blank line(s) at this hook group boundary.',
        },
    },
    create(context) {
        return {
            'Program:exit'() {
                const analysis = createAnalysis(context);
                for (const fn of analysis.targets) {
                    const hooks = collectHooks(analysis, fn, context.options[0]);
                    const dependencies = hookDependencies(analysis, hooks);
                    const keys = new Map();
                    const keyFor = (hook, seen = new Set()) => {
                        if (keys.has(hook)) {
                            return keys.get(hook);
                        }
                        let key = [hook.group];
                        if (seen.has(hook)) {
                            return key;
                        }
                        seen.add(hook);
                        for (const dependency of dependencies.get(hook)) {
                            const dependencyKey = keyFor(dependency, new Set(seen));
                            if (compare(dependencyKey, key) > 0) {
                                key =
                                    dependencyKey.at(-1) === hook.group
                                        ? dependencyKey
                                        : [...dependencyKey, hook.group];
                            }
                        }
                        keys.set(hook, key);
                        return key;
                    };
                    let highest = [];
                    for (let index = 0; index < hooks.length; index += 1) {
                        const hook = hooks[index];
                        const key = keyFor(hook);
                        const forwardDependency = [...dependencies.get(hook)].some(
                            (dependency) => dependency.node.range[0] > hook.node.range[0]
                        );
                        if (forwardDependency || compare(key, highest) < 0) {
                            context.report({
                                node: hook.node,
                                messageId: forwardDependency ? 'dependency' : 'order',
                                data: { name: hook.name },
                            });
                        }
                        if (compare(key, highest) > 0) {
                            highest = key;
                        }
                        const previous = hooks[index - 1];
                        if (!previous || previous.statement === hook.statement) {
                            if (previous && compare(key, keyFor(previous)) !== 0) {
                                context.report({
                                    node: hook.node,
                                    messageId: 'order',
                                    data: { name: hook.name },
                                });
                            }
                            continue;
                        }
                        const statements =
                            fn.body.type === 'BlockStatement' ? fn.body.body : [fn.body];
                        const preceding = statements[statements.indexOf(hook.statement) - 1];
                        const sameGroup = compare(key, keyFor(previous)) === 0;
                        const requiredBoundary =
                            hook.statement.type === 'ReturnStatement' ||
                            controlTypes.has(hook.statement.type) ||
                            controlTypes.has(preceding?.type) ||
                            preceding?.type === 'TryStatement';
                        checkSpacing(
                            context,
                            preceding,
                            hook.statement,
                            !sameGroup || requiredBoundary ? 1 : 0
                        );
                    }
                }
            },
        };
    },
};
