import hookOrder from './hook-order.mjs';
import noInlineJSXFunctions from './no-inline-jsx-functions.mjs';
import noLocalJSX from './no-local-jsx.mjs';
import oneComponentPerFile from './one-component-per-file.mjs';
import preferUseAtom from './prefer-use-atom.mjs';

export default {
    meta: { name: '@koslibs/configs/react-strict' },
    rules: {
        'one-component-per-file': oneComponentPerFile,
        'no-local-jsx': noLocalJSX,
        'hook-order': hookOrder,
        'prefer-use-atom': preferUseAtom,
        'no-inline-jsx-functions': noInlineJSXFunctions,
    },
};
