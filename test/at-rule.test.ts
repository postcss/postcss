import { test } from 'uvu'
import { is, type } from 'uvu/assert'

import { AtRule, Declaration, parse } from '../lib/postcss.js'

test('initializes with properties', () => {
  let rule = new AtRule({ name: 'encoding', params: '"utf-8"' })

  is(rule.name, 'encoding')
  is(rule.params, '"utf-8"')

  is(rule.toString(), '@encoding "utf-8"')
})

test('does not fall on childless at-rule', () => {
  let rule = new AtRule()
  rule.each(() => {
    throw new Error('AtRule has no children')
  })
})

test('creates nodes property on prepend()', () => {
  let rule = new AtRule()
  type(rule.nodes, 'undefined')

  rule.prepend('color: black')
  is(rule.nodes?.length, 1)
})

test('creates nodes property on append()', () => {
  let rule = new AtRule()
  type(rule.nodes, 'undefined')

  rule.append('color: black')
  is(rule.nodes?.length, 1)
})

test('creates nodes property on insertBefore()', () => {
  let rule = new AtRule({ name: 'media', params: 'screen' })
  type(rule.nodes, 'undefined')

  rule.insertBefore(0, 'color: black')
  is(rule.nodes?.length, 1)
  is(rule.first?.parent, rule)
})

test('creates nodes property on insertAfter()', () => {
  let rule = new AtRule({ name: 'media', params: 'screen' })
  type(rule.nodes, 'undefined')

  rule.insertAfter(0, 'color: black')
  is(rule.nodes?.length, 1)
  is(rule.first?.parent, rule)
})

test('creates nodes property on push()', () => {
  let rule = new AtRule({ name: 'media', params: 'screen' })
  type(rule.nodes, 'undefined')

  let decl = new Declaration({ prop: 'color', value: 'black' })
  rule.push(decl)
  is(rule.nodes?.length, 1)
  is(decl.parent, rule)
})

test('inserts default spaces', () => {
  let rule = new AtRule({ name: 'page', nodes: [], params: 1 })
  is(rule.toString(), '@page 1 {}')
})

test('clone spaces from another at-rule', () => {
  let root = parse('@page{}a{}')
  let rule = new AtRule({ name: 'page', nodes: [], params: 1 })
  root.append(rule)

  is(rule.toString(), '@page 1{}')
})

test('at-rule without body has no nodes property', () => {
  let root = parse('@layer a, b, c;')
  let layer = root.first as AtRule
  type(layer.nodes, 'undefined')
})


test('handles container methods on childless at-rule', () => {
  let root = parse('@import "a.css";')
  let rule = root.first as AtRule

  is(rule.every(() => false), true)
  is(rule.some(() => true), false)
  is(rule.index(rule), -1)
  is(rule.removeAll(), rule)
  type(rule.nodes, 'undefined')
  is(rule.toString(), '@import "a.css"')
})

test.run()
