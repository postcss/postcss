import { test } from 'uvu'
import { equal } from 'uvu/assert'

import {
  AtRule,
  Comment,
  Declaration,
  Node,
  parse,
  Rule
} from '../lib/postcss.js'

function checkOffset(source: string, node: Node, expected: string): void {
  let start = node.source!.start!.offset
  let end = node.source!.end!.offset
  equal(source.slice(start, end), expected)
}

test('root', () => {
  let source = '.a{}'
  let css = parse(source)

  checkOffset(source, css, '.a{}')
  equal(css.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(css.source!.end, {
    column: 5,
    line: 1,
    offset: 4
  })
})

test('rule', () => {
  let source = '.a{}'
  let css = parse(source)

  let rule = css.first as Rule
  checkOffset(source, rule, '.a{}')
  equal(rule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(rule.source!.end, {
    column: 4,
    line: 1,
    offset: 4
  })
})

test('rule with own semicolon', () => {
  let source = '.a{};'
  let css = parse(source)

  let rule = css.first as Rule
  checkOffset(source, rule, '.a{};')
  equal(rule.source!.end, {
    column: 5,
    line: 1,
    offset: 5
  })
})

test('rule with own semicolon after spaces', () => {
  let source = '.a{}  ;'
  let css = parse(source)

  let rule = css.first as Rule
  checkOffset(source, rule, '.a{}  ;')
  equal(rule.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
})

test('rule with own semicolon on the next line', () => {
  let source = '.a{}\n;\n\n.b{}'
  let css = parse(source)

  let rule = css.first as Rule
  checkOffset(source, rule, '.a{}\n;')
  equal(rule.source!.end, {
    column: 1,
    line: 2,
    offset: 6
  })
  equal((css.last as Rule).source!.start, {
    column: 1,
    line: 4,
    offset: 8
  })
})

test('single decl (no semicolon)', () => {
  let source = '.a{b:c}'
  let css = parse(source)

  let rule = css.first as Rule
  let decl = rule.first as Declaration
  checkOffset(source, rule, '.a{b:c}')
  checkOffset(source, decl, 'b:c')
  equal(rule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(rule.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
  equal(decl.source!.start, {
    column: 4,
    line: 1,
    offset: 3
  })
  equal(decl.source!.end, {
    column: 6,
    line: 1,
    offset: 6
  })
})

test('single decl (with semicolon)', () => {
  let source = '.a{b:c;}'
  let css = parse(source)

  let rule = css.first as Rule
  let decl = rule.first as Declaration
  checkOffset(source, rule, '.a{b:c;}')
  checkOffset(source, decl, 'b:c;')
  equal(rule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(rule.source!.end, {
    column: 8,
    line: 1,
    offset: 8
  })
  equal(decl.source!.start, {
    column: 4,
    line: 1,
    offset: 3
  })
  equal(decl.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
})

test('two decls', () => {
  let source = '.a{b:c;d:e}'
  let css = parse(source)

  let rule = css.first as Rule
  let decl1 = rule.first as Declaration
  let decl2 = decl1.next() as Declaration
  checkOffset(source, decl1, 'b:c;')
  checkOffset(source, decl2, 'd:e')
  equal(rule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(rule.source!.end, {
    column: 11,
    line: 1,
    offset: 11
  })
  equal(decl1.source!.start, {
    column: 4,
    line: 1,
    offset: 3
  })
  equal(decl1.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
  equal(decl2.source!.start, {
    column: 8,
    line: 1,
    offset: 7
  })
  equal(decl2.source!.end, {
    column: 10,
    line: 1,
    offset: 10
  })
})

test('...rule nested in rule', () => {
  let source = '.a{.b{}}'
  let css = parse(source)

  let rule = css.first as Rule
  let rule2 = rule.first as Rule
  checkOffset(source, rule, '.a{.b{}}')
  checkOffset(source, rule2, '.b{}')
  equal(rule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(rule.source!.end, {
    column: 8,
    line: 1,
    offset: 8
  })
  equal(rule2.source!.start, {
    column: 4,
    line: 1,
    offset: 3
  })
  equal(rule2.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
})

test('at-rule with semicolon', () => {
  let source = '@a b;'
  let css = parse(source)

  let atrule = css.first as AtRule
  checkOffset(source, atrule, '@a b;')
  equal(atrule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(atrule.source!.end, {
    column: 5,
    line: 1,
    offset: 5
  })
})

test('unclosed at-rule', () => {
  let source = '@a b'
  let css = parse(source)

  let atrule = css.first as AtRule
  checkOffset(source, atrule, '@a b')
  equal(atrule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(atrule.source!.end, {
    column: 4,
    line: 1,
    offset: 4
  })
})

test('unclosed at-rule in at-rule', () => {
  let source = '@a{@b c}'
  let css = parse(source)

  let atrule = css.first as AtRule
  let atrule2 = atrule.first as AtRule
  checkOffset(source, atrule, '@a{@b c}')
  checkOffset(source, atrule2, '@b c')
  equal(atrule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(atrule.source!.end, {
    column: 8,
    line: 1,
    offset: 8
  })
  equal(atrule2.source!.start, {
    column: 4,
    line: 1,
    offset: 3
  })
  equal(atrule2.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
})

test('at-rule with body', () => {
  let source = '@a{}'
  let css = parse(source)

  let atrule = css.first as AtRule
  checkOffset(source, atrule, '@a{}')
  equal(atrule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(atrule.source!.end, {
    column: 4,
    line: 1,
    offset: 4
  })
})

test('at-rule nested in atrule', () => {
  let source = '@a{@b{}}'
  let css = parse(source)

  let atrule = css.first as Rule
  let atrule2 = atrule.first as Rule
  checkOffset(source, atrule, '@a{@b{}}')
  checkOffset(source, atrule2, '@b{}')
  equal(atrule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(atrule.source!.end, {
    column: 8,
    line: 1,
    offset: 8
  })
  equal(atrule2.source!.start, {
    column: 4,
    line: 1,
    offset: 3
  })
  equal(atrule2.source!.end, {
    column: 7,
    line: 1,
    offset: 7
  })
})

test('comment', () => {
  let source = '/*a*/'
  let css = parse(source)

  let rule = css.first as Comment
  checkOffset(source, rule, '/*a*/')
  equal(rule.source!.start, {
    column: 1,
    line: 1,
    offset: 0
  })
  equal(rule.source!.end, {
    column: 5,
    line: 1,
    offset: 5
  })
})

for (let [name, eol] of [
  ['LF', '\n'],
  ['CRLF', '\r\n'],
  ['CR', '\r'],
  ['FF', '\f']
]) {
  test(`counts ${name} as a line break in source positions`, () => {
    let source = `a{b:c}${eol}d{e:f}${eol}g{h:i}`
    let root = parse(source)
    let last = root.last as Rule
    let decl = last.first as Declaration

    equal(last.source!.start, { column: 1, line: 3, offset: 6 + eol.length * 2 + 6 })
    equal(last.source!.end, { column: 6, line: 3, offset: source.length })
    equal(decl.source!.start, { column: 3, line: 3, offset: last.source!.start!.offset + 2 })
    equal(root.source!.end!.line, 3)
  })

  test(`counts ${name} as a line break after a comment`, () => {
    let root = parse(`/* a${eol}b */${eol}a{}`)

    equal((root.last as Rule).source!.start!.line, 3)
    equal((root.last as Rule).source!.start!.column, 1)
  })
}

test('counts mixed line breaks in source positions', () => {
  let source = 'a{}\nb{}\r\nc{}\rd{}\fe{}\r\r\ff{}\n\rg{}'
  let lines = parse(source).nodes.map(i => i.source!.start!.line)

  equal(lines, [1, 2, 3, 4, 5, 8, 10])
})

test('does not count CRLF as two line breaks', () => {
  let root = parse('a{}\r\n\r\nb{}')

  equal(root.last!.source!.start, { column: 1, line: 3, offset: 7 })
})

test.run()
