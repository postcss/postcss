import { test } from 'uvu'
import { equal, ok } from 'uvu/assert'

import { list } from '../lib/postcss.js'

test('space() splits list by spaces', () => {
  equal(list.space('a b'), ['a', 'b'])
})

test('space() trims values', () => {
  equal(list.space(' a  b '), ['a', 'b'])
})

test('space() ignores repeated spaces', () => {
  equal(list.space('a  b'), ['a', 'b'])
})

test('space() checks quotes', () => {
  equal(list.space('"a b\\"" \'\''), ['"a b\\""', "''"])
})

test('space() checks functions', () => {
  equal(list.space('f( )) a( () )'), ['f( ))', 'a( () )'])
})

test('space() does not split on escaped spaces', () => {
  equal(list.space('a\\ b'), ['a\\ b'])
})

test('space() ignores whitespace it does not split on', () => {
  equal(list.space('\r'), [])
})

test('space() does not add empty values around CRLF line breaks', () => {
  equal(list.space('"a b"\r\n\r\n"c d"'), ['"a b"', '"c d"'])
})

test('space() gives the same result for LF and CRLF', () => {
  equal(list.space('a\r\n\r\nb'), list.space('a\n\nb'))
})

test('space() splits on carriage returns', () => {
  equal(list.space('a\rb'), ['a', 'b'])
})

test('space() splits on form feeds', () => {
  equal(list.space('a\fb'), ['a', 'b'])
})

test('space() works from variable', () => {
  let space = list.space
  equal(space('a b'), ['a', 'b'])
})

test('space() does not split on spaces inside comments', () => {
  equal(list.space('a /* x y */ b'), ['a', '/* x y */', 'b'])
})

test('space() ignores parentheses inside comments', () => {
  equal(list.space('f(/* ) */ a)'), ['f(/* ) */ a)'])
})

test('space() does not treat /* inside unquoted url() as a comment', () => {
  equal(list.space('url(img/*.png) red'), ['url(img/*.png)', 'red'])
  equal(list.space('a url(b/*c) d'), ['a', 'url(b/*c)', 'd'])
})

test('comma() splits list by spaces', () => {
  equal(list.comma('a, b'), ['a', 'b'])
})

test('comma() adds last empty', () => {
  equal(list.comma('a, b,'), ['a', 'b', ''])
})

test('comma() keeps empty value', () => {
  equal(list.comma(''), [''])
})

test('comma() ignores non-string values', () => {
  // @ts-expect-error Testing invalid API
  equal(list.comma(undefined), [])
})

test('comma() keeps first empty', () => {
  equal(list.comma(', b'), ['', 'b'])
})

test('comma() keeps empty between values', () => {
  equal(list.comma('a,, b'), ['a', '', 'b'])
})

test('comma() keeps empty regardless of spaces', () => {
  equal(list.comma('a,,b'), list.comma('a, ,b'))
})

test('comma() keeps every empty value', () => {
  equal(list.comma(',,'), ['', '', ''])
})

test('comma() checks quotes', () => {
  equal(list.comma('"a,b\\"", \'\''), ['"a,b\\""', "''"])
})

test('comma() checks functions', () => {
  equal(list.comma('f(,)), a(,(),)'), ['f(,))', 'a(,(),)'])
})

test('comma() does not split on escaped commas', () => {
  equal(list.comma('a\\, b'), ['a\\, b'])
})

test('comma() does not split on commas inside comments', () => {
  equal(list.comma('a, /* , */ b'), ['a', '/* , */ b'])
})

test('comma() keeps a comment-only value', () => {
  equal(list.comma('/* , */'), ['/* , */'])
})

test('comma() does not treat an unclosed comment as a separator source', () => {
  equal(list.comma('a, /* , b'), ['a', '/* , b'])
})

test('comma() does not treat /* inside quotes as a comment', () => {
  equal(list.comma('"/* , */", b'), ['"/* , */"', 'b'])
})

test('comma() does not treat an escaped slash as a comment', () => {
  equal(list.comma('a\\/* , */ b, c'), ['a\\/*', '*/ b', 'c'])
})

test('comma() does not treat /* inside unquoted url() as a comment', () => {
  equal(list.comma('url(img/*.png), red'), ['url(img/*.png)', 'red'])
})

test('comma() detects url() case-insensitively', () => {
  equal(list.comma('URL(img/*.png), red'), ['URL(img/*.png)', 'red'])
})

test('comma() does not end unquoted url() on an escaped parenthesis', () => {
  equal(list.comma('url(a\\)/*b), c'), ['url(a\\)/*b)', 'c'])
})

test('comma() still skips commas in comments after url()', () => {
  equal(list.comma('url(a), /* , */ b'), ['url(a)', '/* , */ b'])
})

test('comma() keeps quotes handling for quoted url()', () => {
  equal(list.comma('url( "a/*b" ), c'), ['url( "a/*b" )', 'c'])
})

test('comma() falls back for unclosed url()', () => {
  equal(list.comma('url(a/*b, c'), ['url(a/*b, c'])
})

test('comma() does not nest unquoted url()', () => {
  equal(list.comma('url(url(a), b'), ['url(url(a)', 'b'])
})

test('comma() and space() handle many unclosed url() in linear time', () => {
  let value = 'url('.repeat(40000)
  let start = Date.now()
  equal(list.comma(value), [value])
  equal(list.comma('a, ' + value), ['a', value])
  equal(list.space(value), [value])
  ok(Date.now() - start < 2000)
})

test('comma() works from variable', () => {
  let comma = list.comma
  equal(comma('a, b'), ['a', 'b'])
})

test.run()
