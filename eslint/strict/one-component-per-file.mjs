import { createAnalysis } from './analysis.mjs';

export default {
    meta: {
        type: 'suggestion',
        schema: [],
        messages: {
            multiple: 'Keep one React component per file; move this component to its own file.',
        },
    },
    create(context) {
        return {
            'Program:exit'() {
                const analysis = createAnalysis(context);
                const components = [...analysis.components, ...analysis.classes].sort(
                    (a, b) => a.range[0] - b.range[0]
                );
                for (const node of components.slice(1)) {
                    context.report({ node, messageId: 'multiple' });
                }
            },
        };
    },
};
