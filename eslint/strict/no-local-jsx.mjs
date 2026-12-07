import { createAnalysis } from './analysis.mjs';

export default {
    meta: {
        type: 'suggestion',
        schema: [],
        messages: {
            local: 'Keep JSX directly in the component return; extract reusable markup into a component in another file.',
        },
    },
    create(context) {
        return {
            'Program:exit'() {
                const analysis = createAnalysis(context);
                analysis.walk(analysis.source.ast, (node) => {
                    const componentVariable =
                        node.type === 'VariableDeclarator' &&
                        [...analysis.components].some(
                            (component) => analysis.definition(component).root === node.init
                        );
                    const forbidden =
                        (node.type === 'VariableDeclarator' &&
                            !componentVariable &&
                            analysis.storesJSX(node.init)) ||
                        (node.type === 'FunctionDeclaration' &&
                            !analysis.components.has(node) &&
                            analysis.returnsJSX(node)) ||
                        (node.type === 'AssignmentExpression' && analysis.storesJSX(node.right));
                    if (forbidden) {
                        context.report({ node, messageId: 'local' });
                        return false;
                    }
                });
                for (const component of analysis.classes) {
                    for (const method of component.body.body) {
                        if (method.key?.name !== 'render' && analysis.returnsJSX(method.value)) {
                            context.report({ node: method, messageId: 'local' });
                        }
                    }
                }
            },
        };
    },
};
