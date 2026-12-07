import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

import { ESLint } from 'eslint';
import prettier from 'eslint-config-prettier';

import baseConfig from '../eslint/index.mjs';

const require = createRequire(import.meta.url);

test('strict React preset is available through the public package export', async () => {
    assert.doesNotThrow(() => require.resolve('@koslibs/configs/eslint/react-strict'));
    const { default: preset } = await import('@koslibs/configs/eslint/react-strict');
    assert.ok(Array.isArray(preset));
});

const preset = async () => (await import('@koslibs/configs/eslint/react-strict')).default;
const eslint = async (rules = {}, fix = false) =>
    new ESLint({
        overrideConfigFile: true,
        overrideConfig: [...(await preset()), { rules }],
        fix,
    });
const lint = async (code, rules = {}, fix = false) =>
    (await (await eslint(rules, fix)).lintText(code, { filePath: 'example.tsx' }))[0];
const ids = (result) => result.messages.map((message) => message.ruleId);
const ruleMessages = async (name, code, options = [], fix = false) => {
    const config = await preset();
    const rules = Object.fromEntries(Object.keys(config[0].rules).map((id) => [id, 'off']));
    const id = `koslibs-react/${name}`;
    rules[id] = ['error', ...options];
    return lint(code, rules, fix);
};

const cases = (name, valid, invalid, options = []) => {
    if (valid.length > 0) {
        test(`${name}: accepts supported patterns`, async () => {
            for (const code of valid) {
                assert.deepEqual((await ruleMessages(name, code, options)).messages, [], code);
            }
        });
    }
    if (invalid.length > 0) {
        test(`${name}: reports violations`, async () => {
            for (const code of invalid) {
                const result = await ruleMessages(name, code, options);
                assert.ok(result.messages.length > 0, code);
                assert.ok(
                    result.messages.every((message) => message.ruleId === `koslibs-react/${name}`),
                    JSON.stringify(result.messages)
                );
            }
        });
    }
};

test('curly, padding and JSX callbacks are enforced through the preset', async () => {
    const result = await lint(`function Page() {
    const value = getValue();
    if (!value) return null;
    save(value);
    return <Button onClick={() => save(value)} />;
}`);
    assert.ok(ids(result).includes('curly'));
    assert.ok(ids(result).includes('@stylistic/padding-line-between-statements'));
    assert.ok(ids(result).includes('koslibs-react/no-inline-jsx-functions'));
});

test('padding leaves related declarations, else/catch/finally and ternaries intact', async () => {
    const result = await lint(`function Page() {
    const first = 1;
    const second = 2;

    try { save(); } catch (error) { report(error); } finally { done(); }

    if (first) { save(); } else if (second) { save(); } else { done(); }

    return first ? <Yes /> : <No />;
}`);
    assert.deepEqual(result.messages, []);
});

test('inline functions and bind are forbidden in every prop including ref', async () => {
    for (const prop of [
        'onClick={() => save()}',
        'ref={function () {}}',
        'value={save.bind(null)}',
    ]) {
        assert.ok(
            ids(await lint(`const Page = () => <Button ${prop} />;`)).includes(
                'koslibs-react/no-inline-jsx-functions'
            )
        );
    }
    assert.deepEqual(
        (await lint('const Page = () => <Button onClick={save} ref={setRef} />;')).messages,
        []
    );
});

test('Prettier in the base config does not disable strict rules', async () => {
    const instance = new ESLint({
        overrideConfigFile: true,
        overrideConfig: [...baseConfig, prettier, ...(await preset())],
    });
    const config = await instance.calculateConfigForFile('example.tsx');
    assert.deepEqual(config.rules.curly, [2, 'all']);
    for (const name of [
        '@stylistic/padding-line-between-statements',
        'koslibs-react/no-inline-jsx-functions',
    ]) {
        assert.equal(config.rules[name][0], 2);
    }
    for (const name of [
        'one-component-per-file',
        'no-local-jsx',
        'hook-order',
        'prefer-use-atom',
    ]) {
        assert.equal(config.rules[`koslibs-react/${name}`][0], 2);
    }
});

cases(
    'one-component-per-file',
    [
        'const Card = () => <div />;',
        'import { memo } from "react"; export const Card = memo(function Card() { return <div />; });',
        'import * as R from "react"; export default R.memo(R.forwardRef((props, ref) => <div ref={ref} />));',
        'function useValue() { return 1; } function utility() { return "x"; } const Card = () => <div />;',
        'const Card = ({ items }) => <>{items.map(item => <Item key={item.id} />)}</>;',
        'import { Component as Base } from "react"; class Card extends Base { render() { return <div />; } }',
    ],
    [
        'const Header = () => <header />; export const Page = () => <Header />;',
        'function Page() { function Nested() { return <div />; } return <Nested />; }',
        'import { memo as m, forwardRef as f } from "react"; const A = m(() => <a />); const B = f((p, r) => <b ref={r} />);',
        'import React from "react"; class A extends React.Component { render() { return null; } } class B extends React.PureComponent { render() { return <div />; } }',
    ]
);

cases(
    'no-local-jsx',
    [
        'const Page = () => <Input leftAddon={<SearchIcon />} />;',
        'function Page({ open }) { if (!open) { return <Closed />; } return <Content />; }',
        'const Page = ({ items }) => <>{items.map(item => <Item key={item.id} />)}</>;',
        'function Page({ items, onSelect }) { return items.map(item => { const handleSelect = () => onSelect(item.id); return <Item onSelect={handleSelect} />; }); }',
        'function Page() { const text = "ok"; const count = 2; const handleSave = () => save(); return <div>{text}{count}</div>; }',
        'const Page = () => <Button onClick={() => { const text = "x"; save(text); }} />;',
    ],
    [
        'function Page() { const header = <Header />; return <div>{header}</div>; }',
        'function Page() { const content = open ? <Content /> : null; return content; }',
        'import { useMemo } from "react"; function Page() { const content = useMemo(() => <Content />, []); return content; }',
        'function Page() { const arbitraryName = () => <Content />; return arbitraryName(); }',
        'function Page() { function anotherName() { return <Content />; } return anotherName(); }',
        'function Page() { const parts = { header: <Header /> }; return <div>{parts.header}</div>; }',
        'function Page() { const parts = [<Header />]; return <div>{parts}</div>; }',
        'function Page({ items }) { return items.map(item => { const row = <Item />; return row; }); }',
    ]
);

const hookImports = `import * as React from 'react';
import { useState as useLocalState, useRef, useMemo, useEffect } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useApi } from '@koslibs/api';
import { useNavigate as navigate } from 'react-router';
import { useReport } from './hooks';
`;

cases(
    'hook-order',
    [
        `${hookImports} function Page() {
    const nav = navigate();

    const report = useReport();

    const [value] = useLocalState(0);
    const [other] = React.useState(1);

    const ref = React.useRef(null);

    const [atom] = useAtom(profileAtom);

    const read = useAtomValue(otherAtom);

    const write = useSetAtom(lastAtom);

    const api = useApi(fetchReport);

    const memo = useMemo(() => value, [value]);
    useEffect(() => {}, []);
    return <div />;
}`,
        `${hookImports} function useProfile() {
    const profileId = useAtomValue(profileIdAtom);

    const report = useReport(profileId);
    return report;
}`,
        `${hookImports} function Page() {
    const profile = useAtomValue(profileAtom);
    const profileId = profile.id;
    const query = { id: profileId };

    const report = useReport(query);
    return <div />;
}`,
        `${hookImports} function Page() { const utility = () => { useEffect(() => {}, []); useLocalState(0); }; return <div />; }`,
        'function ordinary() { useEffect(); useState(); }',
    ],
    [
        `${hookImports} function Page() { const ref = useRef(null); const [value] = useLocalState(0); return <div />; }`,
        `${hookImports} function useProfile() { const [value] = useLocalState(0); const report = useReport(); return value; }`,
        `${hookImports} function Page() {
    const [value] = useLocalState(0);
    const ref = React.useRef(null);
    return <div />;
}`,
        `${hookImports} function Page() {
    const [value] = useLocalState(0);

    const [other] = React.useState(1);
    return <div />;
}`,
        `${hookImports} function Page() {
    const report = useReport(id);

    const id = useAtomValue(profileIdAtom);
    return <div />;
}`,
        `${hookImports} function Page() {
    const id = useAtomValue(profileIdAtom);
    const report = useReport(id);
    return <div />;
}`,
        `${hookImports} function Page() {
    const first = useAtomValue(profileIdAtom);

    const report = useReport(first);

    const other = useAtomValue(otherAtom);
    return <div />;
}`,
    ]
);

cases(
    'hook-order',
    [
        `import { useState } from 'react'; import { useThing } from '@/hooks'; import { useNavigate } from 'router';
function Page() {
    useNavigate();

    useThing();

    useState(0);
    return <div />;
}`,
    ],
    [
        `import { useThing } from '@/hooks'; import { useNavigate } from 'router';
function Page() { useThing(); useNavigate(); return <div />; }`,
    ],
    [{ projectImports: ['@/**'] }]
);

const atomImports = `import { useAtomValue as readAtom, useSetAtom as writeAtom, useAtom, getDefaultStore as defaultStore } from 'jotai';
import * as Jotai from 'jotai';
import { profileAtom } from './atoms';
`;
cases(
    'prefer-use-atom',
    [
        `${atomImports} function Page() { const profile = readAtom(profileAtom); return <div />; }`,
        `${atomImports} function useProfile() { return writeAtom(profileAtom); }`,
        `${atomImports} function Page() { const [profile, setProfile] = useAtom(profileAtom); return <div />; }`,
        `${atomImports} function Page({ firstStore, secondStore }) { readAtom(profileAtom, { store: firstStore }); writeAtom(profileAtom, { store: secondStore }); return <div />; }`,
        `${atomImports} function Page() { readAtom(profileAtom); writeAtom(profileAtom, { store: defaultStore() }); return <div />; }`,
        `${atomImports} function Page() { readAtom(getAtom()); writeAtom(getAtom()); return <div />; }`,
        `${atomImports} function Page() { readAtom(profileAtom, options); writeAtom(profileAtom, options); return <div />; }`,
        `${atomImports} function Page() { readAtom(profileAtom, { ...options }); writeAtom(profileAtom, { ...options }); return <div />; }`,
        `${atomImports} function Page() { readAtom(profileAtom); function helper(profileAtom) { writeAtom(profileAtom); } return <div />; }`,
        `${atomImports} function Page({ readAtom, writeAtom }) { readAtom(profileAtom); writeAtom(profileAtom); return <div />; }`,
        `${atomImports} function Page({ atoms }) { readAtom(atoms.profile); writeAtom(atoms.profile); return <div />; }`,
        `${atomImports} function Page() { let atom = profileAtom; readAtom(atom); atom = anotherAtom; writeAtom(atom); return <div />; }`,
    ],
    [
        `${atomImports} function Page() { const profile = readAtom(profileAtom); const setProfile = writeAtom(profileAtom); return <div />; }`,
        `${atomImports} function useProfile() { const profile = Jotai.useAtomValue(profileAtom); const setProfile = Jotai.useSetAtom(profileAtom); return [profile, setProfile]; }`,
        `${atomImports} function Page({ store }) { readAtom(profileAtom, { store }); writeAtom(profileAtom, { store }); return <div />; }`,
        `${atomImports} function Page() { readAtom(profileAtom, { store: defaultStore() }); writeAtom(profileAtom, { store: Jotai.getDefaultStore() }); return <div />; }`,
        `${atomImports} function Page() { const alias = profileAtom; readAtom(alias); writeAtom(profileAtom); return <div />; }`,
        `${atomImports} function Page() { readAtom(profileAtom, {}); writeAtom(profileAtom); return <div />; }`,
    ]
);

test('autofix changes braces and whitespace only and reaches a fixed point', async () => {
    const code = `import { useState, useRef } from 'react';
function Page() {
    const [value] = useState(0);


    const [other] = useState(1);
    const ref = useRef(null);
    if (!value) return null;
    save(other);
    return <Button onClick={() => save(value)} />;
}`;
    const first = await lint(code, {}, true);
    assert.ok(first.output);
    assert.ok(ids(first).includes('koslibs-react/no-inline-jsx-functions'));
    assert.equal(first.output.replace(/[\s{}]/gu, ''), code.replace(/[\s{}]/gu, ''));
    const second = await lint(first.output, {}, true);
    assert.equal(second.output, undefined);
    assert.ok(!ids(second).includes('curly'));
    assert.ok(!ids(second).includes('@stylistic/padding-line-between-statements'));
    assert.ok(!ids(second).includes('koslibs-react/hook-order'));
});

test('invalid hook order is reported without moving calls', async () => {
    const code = `${hookImports} function Page() {
    const ref = useRef(null);

    const [value] = useLocalState(0);
    return <div />;
}`;
    const result = await ruleMessages('hook-order', code, [], true);
    assert.equal(result.output, undefined);
    assert.ok(result.messages.some((message) => message.messageId === 'order'));
});

test('statement boundaries cover every loop and preserve comment text', async () => {
    for (const statement of [
        'if (open) { save(); }',
        'switch (value) { default: break; }',
        'for (;;) { break; }',
        'for (const x of xs) { save(x); }',
        'for (const x in xs) { save(x); }',
        'while (open) { break; }',
        'do { save(); } while (open);',
        'try { save(); } catch (error) { report(error); } finally { done(); }',
    ]) {
        const code = `function Page() {\n    save();\n    ${statement}\n    done();\n\n    return <div />;\n}`;
        const result = await lint(code);
        assert.ok(ids(result).includes('@stylistic/padding-line-between-statements'), statement);
        const fixed = await lint(code, {}, true);
        assert.ok(!ids(fixed).includes('@stylistic/padding-line-between-statements'), statement);
    }
    const code = `${hookImports} function Page() {\r\n    const [value] = useLocalState(0);\r\n\r\n    // The ref stays here.\r\n    const ref = useRef(null);\r\n    return <div />;\r\n}`;
    const fixed = await ruleMessages('hook-order', code, [], true);
    assert.equal(fixed.output, undefined);
    assert.deepEqual(fixed.messages, []);
});

test('story and fixture exceptions require explicit consumer overrides', async () => {
    const instance = new ESLint({
        overrideConfigFile: true,
        overrideConfig: [
            ...(await preset()),
            {
                files: ['**/*.stories.tsx', '**/fixtures/**'],
                rules: { 'koslibs-react/one-component-per-file': 'off' },
            },
        ],
    });
    const code = 'const First = () => <div />; const Second = () => <div />;';
    assert.deepEqual(
        (await instance.lintText(code, { filePath: 'Page.stories.tsx' }))[0].messages,
        []
    );
    assert.ok(
        ids((await instance.lintText(code, { filePath: 'Page.tsx' }))[0]).includes(
            'koslibs-react/one-component-per-file'
        )
    );
});

test('real GullEye fixtures retain their diagnostics without resolving project imports', async () => {
    const fixture = (name) =>
        readFileSync(
            new URL(`./fixtures/react-strict/gulleye/${name}.tsx`, import.meta.url),
            'utf8'
        );
    const switcher = await lint(fixture('profile-switcher'));
    assert.deepEqual(switcher.messages, []);
    const profiles = await lint(fixture('profiles-list'));
    assert.ok(ids(profiles).includes('koslibs-react/no-inline-jsx-functions'));
    assert.ok(ids(profiles).includes('koslibs-react/hook-order'));
    assert.ok(!ids(profiles).includes('koslibs-react/no-local-jsx'));
    const filters = await lint(fixture('tournaments-filters'));
    assert.ok(ids(filters).includes('curly'));
    assert.ok(ids(filters).includes('koslibs-react/hook-order'));
});

test('every control body requires braces including else and all loop forms', async () => {
    for (const statement of [
        'if (open) save(); else if (ready) done(); else fail();',
        'for (;;) break;',
        'for (const item of items) save(item);',
        'for (const item in items) save(item);',
        'while (open) save();',
        'do save(); while (open);',
    ]) {
        const code = `function Page() { ${statement} return <div />; }`;
        assert.ok(ids(await lint(code)).includes('curly'), statement);
        const fixed = await lint(code, {}, true);
        assert.ok(!ids(fixed).includes('curly'), statement);
    }
});

test('combined base and strict configs fix without fighting Prettier', async () => {
    const instance = new ESLint({
        overrideConfigFile: true,
        overrideConfig: [...baseConfig, ...(await preset())],
        fix: true,
    });
    const code = `import { useState, useRef } from 'react';
export const Page = () => {
    const [value] = useState(0);
    const ref = useRef(null);
    if (!value) return null;
    return <div ref={ref}>{value}</div>;
};
`;
    const first = (await instance.lintText(code, { filePath: 'Page.tsx' }))[0];
    assert.ok(first.output);
    assert.deepEqual(first.messages, []);
    const second = (await instance.lintText(first.output, { filePath: 'Page.tsx' }))[0];
    assert.equal(second.output, undefined);
    assert.deepEqual(second.messages, []);
});

cases(
    'no-inline-jsx-functions',
    [
        'function Page() { const handleSave = () => save(); return <Button onClick={handleSave} />; }',
        'function Page() { function handleSave() { save(); } return <Button onClick={handleSave} />; }',
        'const Page = ({ items, onSelect }) => <>{items.map(item => { const handleSelect = () => onSelect(item.id); return <Item onClick={handleSelect} />; })}</>;',
        'const Page = ({ onChange, setRef }) => <Input onChange={onChange} ref={setRef} />;',
    ],
    [
        'const Page = () => <Button onClick={(() => save()) as () => void} />;',
        'const Page = () => <Button onClick={open ? () => save() : handler} />;',
        'const Page = () => <Button ref={handler["bind"](null)} />;',
    ]
);

cases(
    'prefer-use-atom',
    [
        `${atomImports} function useProfile(atoms) { const { first, second } = atoms; readAtom(first); writeAtom(second); }`,
        `${atomImports} function useProfile(stores) { const [first, second] = stores; readAtom(profileAtom, { store: first }); writeAtom(profileAtom, { store: second }); }`,
    ],
    []
);

cases(
    'one-component-per-file',
    [],
    [
        'import { memo, forwardRef } from "react"; const Empty = memo(forwardRef((props, ref) => null)); const App = () => <Empty />;',
    ]
);
cases(
    'hook-order',
    [],
    [
        'import { memo, forwardRef, useRef, useState } from "react"; const Empty = memo(forwardRef((props, ref) => { useRef(null); useState(0); return null; }));',
    ]
);

test('returning a hook preserves required return padding without circular fixes', async () => {
    const code = `import { useState } from 'react';
function useDemo() {
    const [value] = useState(0);

    return useState(value);
}`;
    const result = await lint(code, {}, true);
    assert.deepEqual(result.messages, []);
    assert.equal(result.output, undefined);
});

cases(
    'hook-order',
    [
        `${hookImports} function useProfile(obj) {
    const atom = useAtomValue(profileAtom);
    const { id = atom } = obj;

    return useReport(id);
}`,
    ],
    [
        `${hookImports} function useDemo() {
    const [value] = useLocalState(0);
    const next = value + 1;

    const [other] = useLocalState(next);
    return other;
}`,
    ]
);

cases(
    'one-component-per-file',
    ['function BuildRenderer() { return () => <div />; } const App = () => <main />;'],
    ['function Empty() { return null; } const App = () => <Empty />;']
);
cases(
    'no-local-jsx',
    [],
    [
        'function content() { return <Content />; } function Page() { return content(); }',
        'import { Component } from "react"; class Page extends Component { content() { return <Content />; } render() { return this.content(); } }',
        'function Page() { let part; part = <Content />; return part; }',
    ]
);
cases(
    'prefer-use-atom',
    [],
    [`${atomImports} const useProfile = () => [readAtom(profileAtom), writeAtom(profileAtom)];`]
);

test('try only requires padding after its completed block', async () => {
    assert.deepEqual(
        (
            await lint(
                'function utility() {\n    save();\n    try { save(); } catch (error) { report(error); }\n\n    return true;\n}'
            )
        ).messages,
        []
    );
});

cases(
    'one-component-per-file',
    ['const handleSave = (() => save()) as () => void; const Page = () => <div />;'],
    [
        'import { type FC as View } from "react"; const First: View = () => "ok"; const Page = () => <div />;',
        'import type * as R from "react"; const First: R.FunctionComponent = () => false; const Page = () => <div />;',
        'import { createElement as element } from "react"; const First = () => element("div"); const Page = () => <div />;',
    ]
);

cases(
    'no-local-jsx',
    [
        'import React from "react"; function Page() { const valid = React.isValidElement(<X />); return valid ? <main /> : null; }',
        'function Page() { const text = serialize(<X />); return <main>{text}</main>; }',
    ],
    [
        'import { useCallback } from "react"; function Page() { const helper = useCallback(() => <X />, []); return helper(); }',
        'function Page() { const options = { nested: [<X />] }; return <main>{options.nested}</main>; }',
    ]
);
cases(
    'prefer-use-atom',
    [],
    [
        `import * as atoms from './atoms'; ${atomImports} function useProfile() { readAtom(atoms.profile); writeAtom(atoms.profile); }`,
        `import { profile as atom } from './atoms'; import * as atoms from './atoms'; ${atomImports} function useProfile() { readAtom(atom); writeAtom(atoms.profile); }`,
    ]
);
cases(
    'one-component-per-file',
    [
        'const Page = ({ items }) => <>{items.map(function Item(item) { return <div key={item.id} />; })}</>;',
    ],
    []
);

cases(
    'one-component-per-file',
    [
        'import { memo } from "react"; function view() { return <div />; } export const Card = memo(view);',
    ],
    [
        'import { memo } from "react"; function view() { return null; } const Card = memo(view); const Page = () => <div />;',
    ]
);
cases(
    'no-local-jsx',
    ['import { memo } from "react"; const view = () => <div />; export const Card = memo(view);'],
    []
);
