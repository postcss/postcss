import { test } from 'uvu'
import { is, match, type } from 'uvu/assert'

import postcss, { parse, Result } from '../lib/postcss.js'

test('prepend() fixes spaces on insert before first', () => {
  let css = parse('a {} b {}')
  css.prepend({ selector: 'em' })
  is(css.toString(), 'em {} a {} b {}')
})

test('prepend() fixes spaces on multiple inserts before first', () => {
  let css = parse('a {} b {}')
  css.prepend({ selector: 'em' }, { selector: 'strong' })
  is(css.toString(), 'em {} strong {} a {} b {}')
})

test('prepend() uses default spaces on only first', () => {
  let css = parse('a {}')
  css.prepend({ selector: 'em' })
  is(css.toString(), 'em {}\na {}')
})

test('append() sets new line between rules in multiline files', () => {
  let a = parse('a {}\n\na {}\n')
  let b = parse('b {}\n')
  is(a.append(b).toString(), 'a {}\n\na {}\n\nb {}\n')
})

test('insertAfter() does not use before of first rule', () => {
  let css = parse('a{} b{}')
  css.insertAfter(0, { selector: '.a' })
  css.insertAfter(2, { selector: '.b' })

  type(css.nodes[1].raws.before, 'undefined')
  is(css.nodes[3].raws.before, ' ')
  is(css.toString(), 'a{} .a{} b{} .b{}')
})

test('fixes spaces on removing first rule', () => {
  let css = parse('a{}\nb{}\n')
  if (!css.first) throw new Error('No nodes were parsed')
  css.first.remove()
  is(css.toString(), 'b{}\n')
})

test('keeps explicitly set raws.before on inserted node', () => {
  let css = parse('/*a*/\n\n/*b*/')
  let node = postcss.comment({ raws: { before: '' }, text: 'new' })
  if (!css.nodes[1]) throw new Error('No nodes were parsed')
  css.nodes[1].before(node)
  is(node.raws.before, '')
  is(css.toString(), '/*a*//*new*/\n\n/*b*/')
})

test('does not copy a stray semicolon to another node', () => {
  let css = '@font-face {};\na {}'
  is(parse(css).prepend('b {}').toString(), 'b {}\n@font-face {};\na {}')
  is(parse(css).append('b {}').toString(), '@font-face {};\na {}\nb {}')

  let root = parse(';a {}\nb {}')
  root.first?.remove()
  is(root.toString(), 'b {}')
})

test('does not copy a property hack to another node', () => {
  let css = 'color: red; *zoom: 1'
  let top = { prop: 'top', value: '0' }
  is(parse(css).prepend(top).toString(), 'top: 0; color: red; *zoom: 1')
  is(parse(css).append(top).toString(), 'color: red; *zoom: 1; top: 0')
})

test('updates raws.before on node moved from another root', () => {
  let css1 = parse('a{}\nb{}')
  let css2 = parse('em{}\n\n\nstrong{}')
  if (!css1.nodes[1] || !css2.nodes[1]) throw new Error('No nodes were parsed')
  css2.nodes[1].before(css1.nodes[1])
  is(css2.toString(), 'em{}\n\n\nb{}\n\n\nstrong{}')
})

test('keeps spaces on moving root', () => {
  let css1 = parse('a{}\nb{}\n')

  let css2 = parse('')
  css2.append(css1)
  is(css2.toString(), 'a{}\nb{}')

  let css3 = parse('\n')
  css3.append(css2.nodes)
  is(css3.toString(), 'a{}\nb{}\n')
})

test('generates result with map', () => {
  let root = parse('a {}')
  let result = root.toResult({ map: true })

  is(result instanceof Result, true)
  match(result.css, /a {}\n\/\*# sourceMappingURL=/)
})

test.run()
