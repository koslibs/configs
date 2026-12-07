import { propertyName, unwrap } from './analysis.mjs';

const isInlineFunction = (expression) => {
    const node = unwrap(expression);
    if (!node) {
        return false;
    }
    if (['ArrowFunctionExpression', 'FunctionExpression'].includes(node.type)) {
        return true;
    }
    if (node.type === 'CallExpression') {
        const callee = unwrap(node.callee);
        return callee?.type === 'MemberExpression' && propertyName(callee) === 'bind';
    }
    if (node.type === 'ConditionalExpression') {
        return isInlineFunction(node.consequent) || isInlineFunction(node.alternate);
    }
    if (node.type === 'LogicalExpression') {
        return isInlineFunction(node.left) || isInlineFunction(node.right);
    }
    return node.type === 'SequenceExpression' && isInlineFunction(node.expressions.at(-1));
};

export default {
    meta: {
        type: 'suggestion',
        schema: [],
        messages: {
            inline: 'Declare the callback before JSX and pass its binding instead of an inline function or .bind().',
        },
    },
    create(context) {
        return {
            JSXAttribute(node) {
                if (
                    node.value?.type === 'JSXExpressionContainer' &&
                    isInlineFunction(node.value.expression)
                ) {
                    context.report({ node, messageId: 'inline' });
                }
            },
        };
    },
};
