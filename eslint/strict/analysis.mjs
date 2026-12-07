const functionTypes = new Set([
    'ArrowFunctionExpression',
    'FunctionExpression',
    'FunctionDeclaration',
]);
const transparentTypes = new Set([
    'TSAsExpression',
    'TSTypeAssertion',
    'TSNonNullExpression',
    'TSSatisfiesExpression',
    'ChainExpression',
    'TSInstantiationExpression',
]);

export const isFunction = (node) => functionTypes.has(node?.type);
export const isHookName = (name) => /^use[A-Z0-9]/u.test(name ?? '');
export const unwrap = (node) => {
    while (transparentTypes.has(node?.type)) {
        node = node.expression;
    }
    return node;
};
export const propertyName = (node) => {
    if (!node.computed && node.property.type === 'Identifier') {
        return node.property.name;
    }
    return node.property.type === 'Literal' ? node.property.value : null;
};

export function createAnalysis(context) {
    const source = context.sourceCode;
    const bindings = new Map();
    for (const scope of source.scopeManager.scopes) {
        for (const variable of scope.variables) {
            for (const identifier of variable.identifiers) {
                bindings.set(identifier, variable);
            }
            for (const reference of variable.references) {
                bindings.set(reference.identifier, variable);
            }
        }
    }
    const binding = (node) => bindings.get(unwrap(node));
    const walk = (node, visit) => {
        if (!node || visit(node) === false) {
            return;
        }
        for (const key of source.visitorKeys[node.type] ?? []) {
            const value = node[key];
            for (const child of Array.isArray(value) ? value : [value]) {
                if (child?.type) {
                    walk(child, visit);
                }
            }
        }
    };
    const imported = (node, includeTypes = false) => {
        node = unwrap(node);
        if (node?.type === 'MemberExpression' || node?.type === 'TSQualifiedName') {
            const object = imported(node.object ?? node.left, includeTypes);
            if (object && ['*', 'default'].includes(object.name)) {
                return {
                    module: object.module,
                    name: node.type === 'TSQualifiedName' ? node.right.name : propertyName(node),
                };
            }
            return null;
        }
        const definition = binding(node)?.defs[0];
        if (
            definition?.type !== 'ImportBinding' ||
            (!includeTypes &&
                (definition.parent.importKind === 'type' || definition.node.importKind === 'type'))
        ) {
            return null;
        }
        let name = 'default';
        if (definition.node.type === 'ImportSpecifier') {
            name = definition.node.imported.name ?? definition.node.imported.value;
        } else if (definition.node.type === 'ImportNamespaceSpecifier') {
            name = '*';
        }
        return { module: definition.parent.source.value, name };
    };
    const isReactCall = (node, names) => {
        node = unwrap(node);
        const info = node?.type === 'CallExpression' ? imported(node.callee) : null;
        return info?.module === 'react' && names.includes(info.name);
    };
    // Follow rendered return values, but do not mistake a factory returning a
    // function for a component merely because that function contains JSX.
    const renders = (expression, seen = new Set(), inspectFunction = false) => {
        const node = unwrap(expression);
        if (!node || seen.has(node)) {
            return false;
        }
        seen = new Set(seen).add(node);
        if (isFunction(node)) {
            if (!inspectFunction) {
                return false;
            }
            if (node.body.type !== 'BlockStatement') {
                return renders(node.body, seen);
            }
            let found = false;
            walk(node.body, (child) => {
                if (isFunction(child)) {
                    return false;
                }
                if (child.type === 'ReturnStatement' && renders(child.argument, seen)) {
                    found = true;
                }
            });
            return found;
        }
        if (
            ['JSXElement', 'JSXFragment'].includes(node.type) ||
            isReactCall(node, ['createElement', 'cloneElement'])
        ) {
            return true;
        }
        if (node.type === 'Identifier') {
            const variable = binding(node);
            const definition = variable?.defs[0];
            if (definition?.type === 'Variable' && renders(definition.node.init, seen)) {
                return true;
            }
            return (
                variable?.references.some(
                    (reference) =>
                        reference.isWrite() &&
                        reference.identifier.parent.type === 'AssignmentExpression' &&
                        renders(reference.identifier.parent.right, seen)
                ) ?? false
            );
        }
        if (node.type === 'ConditionalExpression') {
            return renders(node.consequent, seen) || renders(node.alternate, seen);
        }
        if (node.type === 'LogicalExpression') {
            return renders(node.left, seen) || renders(node.right, seen);
        }
        if (node.type === 'SequenceExpression') {
            return renders(node.expressions.at(-1), seen);
        }
        if (node.type === 'ArrayExpression') {
            return node.elements.some((element) => renders(element, seen));
        }
        if (node.type !== 'CallExpression') {
            return false;
        }
        if (
            isReactCall(node, ['useMemo', 'useCallback']) ||
            (node.callee.type === 'MemberExpression' && propertyName(node.callee) === 'map')
        ) {
            return renders(node.arguments[0], seen, true);
        }
        const definition = binding(node.callee)?.defs[0];
        return renders(
            definition?.type === 'FunctionName' ? definition.node : unwrap(definition?.node.init),
            seen,
            true
        );
    };
    const returnsJSX = (fn) => isFunction(fn) && renders(fn, new Set(), true);
    const storesJSX = (expression) => {
        const node = unwrap(expression);
        if (!node) {
            return false;
        }
        if (isFunction(node)) {
            return returnsJSX(node);
        }
        if (node.type === 'ObjectExpression') {
            return node.properties.some((property) =>
                storesJSX(property.value ?? property.argument)
            );
        }
        if (node.type === 'ArrayExpression') {
            return node.elements.some(storesJSX);
        }
        if (node.type === 'ConditionalExpression') {
            return storesJSX(node.consequent) || storesJSX(node.alternate);
        }
        if (node.type === 'LogicalExpression') {
            return storesJSX(node.left) || storesJSX(node.right);
        }
        return renders(node);
    };
    const returnsNull = (fn) => {
        let found = unwrap(fn.body)?.type === 'Literal' && unwrap(fn.body).value === null;
        walk(fn.body, (node) => {
            if (isFunction(node)) {
                return false;
            }
            if (
                node.type === 'ReturnStatement' &&
                unwrap(node.argument)?.type === 'Literal' &&
                unwrap(node.argument).value === null
            ) {
                found = true;
            }
        });
        return found;
    };
    const functions = [];
    const classes = [];
    const wrappedFunctions = new Set();
    walk(source.ast, (node) => {
        if (isFunction(node)) {
            functions.push(node);
        }
        if (['ClassDeclaration', 'ClassExpression'].includes(node.type)) {
            const info = imported(node.superClass);
            if (info?.module === 'react' && ['Component', 'PureComponent'].includes(info.name)) {
                classes.push(node);
            }
        }
        if (isReactCall(node, ['memo', 'forwardRef'])) {
            const argument = unwrap(node.arguments[0]);
            const declaration = binding(argument)?.defs[0];
            const fn =
                declaration?.type === 'FunctionName'
                    ? declaration.node
                    : unwrap(declaration?.node.init);
            if (isFunction(fn)) {
                wrappedFunctions.add(fn);
            }
        }
    });
    const definition = (fn) => {
        let root = fn;
        let wrapped = false;
        while (
            transparentTypes.has(root.parent?.type) ||
            (root.parent?.type === 'CallExpression' &&
                root.parent.arguments[0] === root &&
                isReactCall(root.parent, ['memo', 'forwardRef']))
        ) {
            if (root.parent.type === 'CallExpression') {
                wrapped = true;
            }
            root = root.parent;
        }
        const parent = root.parent;
        const name =
            parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier'
                ? parent.id.name
                : fn.id?.name;
        return {
            root,
            name,
            wrapped,
            callback:
                !wrapped && parent?.type === 'CallExpression' && parent.arguments.includes(root),
            defaultExport: parent?.type === 'ExportDefaultDeclaration',
        };
    };
    const componentType = (fn) => {
        const info = definition(fn);
        const annotation =
            info.root.parent?.type === 'VariableDeclarator'
                ? info.root.parent.id.typeAnnotation?.typeAnnotation
                : null;
        if (annotation?.type !== 'TSTypeReference') {
            return false;
        }
        const type = imported(annotation.typeName, true);
        return (
            type?.module === 'react' &&
            ['FC', 'FunctionComponent', 'ComponentType'].includes(type.name)
        );
    };
    const components = new Set(
        functions.filter((fn) => {
            const info = definition(fn);
            if (isHookName(info.name)) {
                return false;
            }
            if (info.callback) {
                return false;
            }
            return (
                info.wrapped ||
                wrappedFunctions.has(fn) ||
                componentType(fn) ||
                ((info.defaultExport || /^[A-Z]/u.test(info.name ?? '')) &&
                    (returnsJSX(fn) || returnsNull(fn)))
            );
        })
    );
    const targets = functions.filter((fn) => components.has(fn) || isHookName(definition(fn).name));
    return {
        source,
        binding,
        walk,
        imported,
        storesJSX,
        returnsJSX,
        classes,
        definition,
        components,
        targets,
    };
}
