import Concat from 'concat-with-sourcemaps'
import { join, resolve as pathResolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as pico from 'picocolors'
import stripAnsi = require('strip-ansi')
import { test } from 'uvu'
import { equal, is, match, type } from 'uvu/assert'

import postcss, {
  CssSyntaxError,
  Plugin,
  ProcessOptions,
  Rule
} from '../lib/postcss.js'

function isSyntaxError(e: unknown): e is CssSyntaxError {
  return e instanceof Error && e.name === 'CssSyntaxError'
}

async function catchError(cb: () => Promise<any>): Promise<CssSyntaxError> {
  try {
    await cb()
  } catch (e) {
    if (isSyntaxError(e)) {
      return e
    } else {
      throw e
    }
  }
  throw new Error('Error was not thrown')
}

function parseError(
  css: string,
  opts?: Pick<ProcessOptions, 'from' | 'map'>
): CssSyntaxError {
  try {
    postcss.parse(css, opts)
  } catch (e) {
    if (isSyntaxError(e)) {
      return e
    } else {
      throw e
    }
  }
  throw new Error('Error was not thrown')
}

test('saves source', () => {
  let error = parseError('a {\n  content: "\n}')

  is(error instanceof CssSyntaxError, true)
  is(error.name, 'CssSyntaxError')
  is(error.message, '<css input>:2:12: Unclosed string')
  is(error.reason, 'Unclosed string')
  is(error.line, 2)
  is(error.column, 12)
  is(error.endLine, undefined)
  is(error.endColumn, undefined)
  is(error.source, 'a {\n  content: "\n}')

  equal(error.input, {
    column: error.column,
    endColumn: error.endColumn,
    endLine: error.endLine,
    endOffset: undefined,
    line: error.line,
    offset: 15,
    source: error.source
  })
})

test('saves source with ranges', () => {
  let error = parseError('badword')

  is(error instanceof CssSyntaxError, true)
  is(error.name, 'CssSyntaxError')
  is(error.message, '<css input>:1:1: Unknown word badword')
  is(error.reason, 'Unknown word badword')
  is(error.line, 1)
  is(error.column, 1)
  is(error.endLine, 1)
  is(error.endColumn, 8)
  is(error.source, 'badword')

  equal(error.input, {
    column: error.column,
    endColumn: error.endColumn,
    endLine: error.endLine,
    endOffset: 7,
    line: error.line,
    offset: 0,
    source: error.source
  })
})

test('has stack trace', () => {
  match(parseError('a {\n  content: "\n}').stack, /css-syntax-error\.test\.ts/)
})

test('saves source with ranges', () => {
  let error = parseError('badword')

  is(error instanceof CssSyntaxError, true)
  is(error.name, 'CssSyntaxError')
  is(error.message, '<css input>:1:1: Unknown word badword')
  is(error.reason, 'Unknown word badword')
  is(error.line, 1)
  is(error.column, 1)
  is(error.endLine, 1)
  is(error.endColumn, 8)
  is(error.source, 'badword')

  equal(error.input, {
    column: error.column,
    endColumn: error.endColumn,
    endLine: error.endLine,
    endOffset: 7,
    line: error.line,
    offset: 0,
    source: error.source
  })
})

test('saves source with ranges', () => {
  let error = parseError('badword')

  is(error instanceof CssSyntaxError, true)
  is(error.name, 'CssSyntaxError')
  is(error.message, '<css input>:1:1: Unknown word badword')
  is(error.reason, 'Unknown word badword')
  is(error.line, 1)
  is(error.column, 1)
  is(error.endLine, 1)
  is(error.endColumn, 8)
  is(error.source, 'badword')

  equal(error.input, {
    column: error.column,
    endColumn: error.endColumn,
    endLine: error.endLine,
    endOffset: 7,
    line: error.line,
    offset: 0,
    source: error.source
  })
})

test('highlights broken line with colors', () => {
  is(
    parseError('#a .b c() {').showSourceCode(true),
    pico.bold(pico.red('>')) +
      pico.gray(' 1 | ') +
      pico.magenta('#a') +
      ' ' +
      pico.yellow('.b') +
      ' ' +
      pico.cyan('c') +
      pico.cyan('()') +
      ' ' +
      pico.yellow('{') +
      '\n ' +
      pico.gray('   | ') +
      pico.bold(pico.red('^'))
  )
})

test('highlights broken line', () => {
  is(
    parseError('a {\n  content: "\n}').showSourceCode(false),
    '  1 | a {\n' + '> 2 |   content: "\n' + '    |            ^\n' + '  3 | }'
  )
})

test('highlights broken line, when indented with tabs', () => {
  is(
    parseError('a {\n\t \t  content:\t"\n}').showSourceCode(false),
    '  1 | a {\n' +
      '> 2 | \t \t  content:\t"\n' +
      '    | \t \t          \t^\n' +
      '  3 | }'
  )
})

test('highlights small code example', () => {
  is(parseError('a {').showSourceCode(false), '> 1 | a {\n' + '    | ^')
})

test('add leading space for line numbers', () => {
  let css = '\n\n\n\n\n\n\na {\n  content: "\n}\n\n\n'
  is(
    parseError(css).showSourceCode(false),
    '   7 | \n' +
      '   8 | a {\n' +
      '>  9 |   content: "\n' +
      '     |            ^\n' +
      '  10 | }\n' +
      '  11 | '
  )
})

test('cut minified css', () => {
  let css =
    '.a{position:absolute!important;clip:rect(1px,1px,1px,1px);}' +
    '.b{border:0;background;text-decoration:none;font-size:100%;}' +
    '.c{position:absolute!important;clip:rect(1px,1px,1px,1px);}' +
    '.d{position:absolute!important;clip:rect(1px,1px,1px,1px);}'
  is(
    parseError(css).showSourceCode(false),
    '> 1 | ,1px);}.b{border:0;background;text-decoration:none\n' +
      '    |                    ^'
  )
})

test('correct mark position on cut minified css', () => {
  let css =
    '.a{background;position:absolute!important;clip:rect(1px,1px,1px,1px);}' +
    '.b{border:0;text-decoration:none;font-size:100%;}' +
    '.c{position:absolute!important;clip:rect(1px,1px,1px,1px);}' +
    '.d{position:absolute!important;clip:rect(1px,1px,1px,1px);}'
  is(
    parseError(css).showSourceCode(false),
    '> 1 | .a{background;position:absolute!im\n' + '    |    ^'
  )
})

test('highlight cut minified css with colors', () => {
  let css =
    '.a{position:absolute!important;clip:rect(1px,1px,1px,1px);}' +
    '.b{border:0;background;text-decoration:none;font-size:100%;}' +
    '.c{position:absolute!important;clip:rect(1px,1px,1px,1px);}' +
    '.d{position:absolute!important;clip:rect(1px,1px,1px,1px);}'
  is(
    parseError(css).showSourceCode(true),
    pico.bold(pico.red('>')) +
      pico.gray(' 1 | ') +
      ',1px' +
      pico.cyan(')') +
      pico.yellow(';') +
      pico.yellow('}') +
      pico.yellow('.b') +
      pico.yellow('{') +
      'border' +
      pico.yellow(':') +
      '0' +
      pico.yellow(';') +
      'background' +
      pico.yellow(';') +
      'text-decoration' +
      pico.yellow(':') +
      'none' +
      '\n ' +
      pico.gray('   | ') +
      '                   ' +
      pico.bold(pico.red('^'))
  )
})

test('prints with highlight', () => {
  is(
    stripAnsi(parseError('a {').toString()),
    'CssSyntaxError: <css input>:1:1: Unclosed block\n' +
      '\n' +
      '> 1 | a {\n' +
      '    | ^\n'
  )
})

test('misses highlights without source content', () => {
  let error = parseError('a {')
  error.source = undefined
  is(error.toString(), 'CssSyntaxError: <css input>:1:1: Unclosed block')
})

test('misses position without source', () => {
  let decl = postcss.decl({ prop: 'color', value: 'black' })
  let error = decl.error('Test')
  is(error.toString(), 'CssSyntaxError: <css input>: Test')
})

test('uses source map', () => {
  function urlOf(file: string): string {
    return pathToFileURL(join(__dirname, file)).toString()
  }

  let concat = new Concat(true, join(__dirname, 'build', 'all.css'))
  concat.add(urlOf('a.css'), 'a { }\n')
  concat.add(urlOf('b.css'), '\nb {\n')

  let error = parseError(concat.content.toString(), {
    from: join(__dirname, 'build', 'all.css'),
    map: { prev: concat.sourceMap }
  })

  is(error.file, join(__dirname, 'b.css'))
  is(error.line, 2)
  is(error.column, 1)
  is(error.endLine, undefined)
  is(error.endColumn, undefined)
  type(error.source, 'undefined')

  equal(error.input, {
    column: 1,
    endColumn: error.endColumn,
    endLine: error.endLine,
    endOffset: undefined,
    file: join(__dirname, 'build', 'all.css'),
    line: 3,
    offset: 7,
    source: 'a { }\n\nb {\n',
    url: urlOf(join('build', 'all.css'))
  })
})

test('works with path in sources', () => {
  function pathOf(file: string): string {
    return join(__dirname, file)
  }

  let concat = new Concat(true, join(__dirname, 'build', 'all.css'))
  concat.add(pathOf('a.css'), 'a { }\n')
  concat.add(pathOf('b.css'), '\nb {\n')

  let error = parseError(concat.content.toString(), {
    from: join(__dirname, 'build', 'all.css'),
    map: { prev: concat.sourceMap }
  })

  is(error.file, join(__dirname, 'b.css'))
  is(error.line, 2)
  is(error.column, 1)
  is(error.endLine, undefined)
  is(error.endColumn, undefined)
  type(error.source, 'undefined')

  equal(error.input, {
    column: 1,
    endColumn: error.endColumn,
    endLine: error.endLine,
    endOffset: undefined,
    file: join(__dirname, 'build', 'all.css'),
    line: 3,
    offset: 7,
    source: 'a { }\n\nb {\n',
    url: pathToFileURL(pathOf(join('build', 'all.css'))).toString()
  })
})

test('works with source map without from', () => {
  let error = parseError('a { }\nb {', {
    map: {
      prev: {
        mappings: 'AAAA;AACA',
        sources: ['b.css'],
        version: 3
      }
    }
  })

  is(error.file, pathResolve('b.css'))
  is(error.line, 2)
  is(error.column, 1)
})

test('works with relative sourceRoot', () => {
  let error = parseError('a { }\nb {', {
    from: join(__dirname, 'build', 'all.css'),
    map: {
      prev: {
        mappings: 'AAAA;AACA',
        sourceRoot: '../src',
        sources: ['b.css'],
        version: 3
      }
    }
  })

  is(error.file, join(__dirname, 'src', 'b.css'))
  is(error.line, 2)
  is(error.column, 1)
})

test('shows origin source', () => {
  let input = postcss([() => {}]).process('a{}', {
    from: '/a.css',
    map: { inline: false },
    to: '/b.css'
  })
  let error = parseError('a{', {
    from: '/b.css',
    map: { prev: input.map }
  })
  is(error.source, 'a{}')
})

test('does not uses wrong source map', () => {
  let error = parseError('a { }\nb {', {
    from: 'build/all.css',
    map: {
      prev: {
        file: 'build/all.css',
        mappings: 'A',
        sources: ['a.css', 'b.css'],
        version: 3
      }
    }
  })
  is(error.file, pathResolve('build/all.css'))
})

test('cuts long line for error without range', () => {
  let css = 'a{b:c}\n' + 'x'.repeat(300) + '{content:"\n'
  is(
    parseError(css).showSourceCode(false),
    '  1 | a{b:c}\n' +
      '> 2 | ' +
      'x'.repeat(10) +
      '{content:"\n' +
      '    | ' +
      ' '.repeat(19) +
      '^' +
      '\n' +
      '  3 | '
  )
})

test('aligns mark on cut long line with leading tabs outside window', () => {
  let css = '\t\t' + '.a{color:red}'.repeat(15) + 'badword'
  is(
    parseError(css).showSourceCode(false),
    '> 1 | r:red}.a{color:red}badword\n' + '    | ' + ' '.repeat(19) + '^'
  )
})

test('aligns mark on cut long line with tabs inside window', () => {
  let css = '.a{color:red}'.repeat(15) + '\t\tbadword'
  is(
    parseError(css).showSourceCode(false),
    '> 1 | red}.a{color:red}\t\tbadword\n' +
      '    | ' +
      ' '.repeat(17) +
      '\t\t^'
  )
})

test('aligns mark on cut long line with tabs for error without range', () => {
  let css = '\t' + '.a{color:red}'.repeat(15) + 'a{\tcontent:\t"\n'
  is(
    parseError(css).showSourceCode(false),
    '> 1 | or:red}a{\tcontent:\t"\n' +
      '    | ' +
      ' '.repeat(9) +
      '\t' +
      ' '.repeat(8) +
      '\t^\n' +
      '  2 | '
  )
})

test('aligns mark on cut long line at window start boundary with tab', () => {
  let afterBoundary =
    '\t.a{color:red}a{b:1}badword;' + '.b{color:blue}'.repeat(12)
  is(
    parseError(afterBoundary).showSourceCode(false),
    '> 1 | .a{color:red}a{b:1}badword;.b{color:blue}.b{col\n' +
      '    | ' +
      ' '.repeat(19) +
      '^'
  )

  let atBoundary = '\t.a{color:red}a{}  badword;' + '.b{color:blue}'.repeat(12)
  is(
    parseError(atBoundary).showSourceCode(false),
    '> 1 | \t.a{color:red}a{}  badword;.b{color:blue}.b{col\n' +
      '    | \t' +
      ' '.repeat(18) +
      '^'
  )
})

test('aligns mark on cut long line near start with tabs', () => {
  let css = '\t\ta{ badword;}' + '.b{color:blue}'.repeat(12)
  is(
    parseError(css).showSourceCode(false),
    '> 1 | \t\ta{ badword;}.b{color:blue}.b{co\n' + '    | \t\t   ^'
  )
})

test('aligns mark on cut long line at column 1', () => {
  let css = 'badword;' + '.b{color:blue}'.repeat(12)
  is(
    parseError(css).showSourceCode(false),
    '> 1 | badword;.b{color:blue}.b{col\n' + '    | ^'
  )
})

test('aligns mark on cut long line at end of line with tabs', () => {
  let css = '.a{color:red}'.repeat(15) + 'a{\tcolor:\tred\n\twidth: 1px}'
  is(
    parseError(css).showSourceCode(false),
    '> 1 | r:red}a{\tcolor:\tred\n' +
      '    | ' +
      ' '.repeat(8) +
      '\t' +
      ' '.repeat(6) +
      '\t   ^\n' +
      '  2 | \twidth: 1px}'
  )
})

test('aligns mark on cut long line with tabs and colors', () => {
  let css = '.a{color:red}'.repeat(15) + '\t\tbadword'
  is(
    parseError(css).showSourceCode(true),
    pico.bold(pico.red('>')) +
      pico.gray(' 1 | ') +
      'red' +
      pico.yellow('}') +
      pico.yellow('.a') +
      pico.yellow('{') +
      'color' +
      pico.yellow(':') +
      'red' +
      pico.yellow('}') +
      '\t\tbadword' +
      '\n ' +
      pico.gray('   | ') +
      ' '.repeat(17) +
      '\t\t' +
      pico.bold(pico.red('^'))
  )
})

test('set source plugin', () => {
  let a = postcss.parse('a{}').first as Rule
  let error = a.error('Error', { plugin: 'PL' })
  is(error.plugin, 'PL')
  match(error.toString(), /^CssSyntaxError: PL: <css input>:1:1: Error/)
})

test('set source plugin automatically', async () => {
  let plugin: Plugin = {
    Once(css) {
      if (css.first) {
        throw css.first.error('Error')
      }
    },
    postcssPlugin: 'test-plugin'
  }

  let error = await catchError(() =>
    postcss([plugin]).process('a{}', { from: undefined })
  )
  is(error.plugin, 'test-plugin')
  match(error.toString(), /test-plugin/)
})

test('set plugin automatically in async', async () => {
  let plugin: Plugin = {
    Once(css) {
      return new Promise((resolve, reject) => {
        if (css.first) {
          reject(css.first.error('Error'))
        }
      })
    },
    postcssPlugin: 'async-plugin'
  }

  let error = await catchError(() =>
    postcss([plugin]).process('a{}', { from: undefined })
  )
  is(error.plugin, 'async-plugin')
})

for (let [name, eol] of [
  ['LF', '\n'],
  ['CRLF', '\r\n'],
  ['CR', '\r'],
  ['FF', '\f']
]) {
  test(`counts ${name} as a line break in syntax errors`, () => {
    let error = parseError(`a{b:c}${eol}d{e:f}${eol}g{h}`)

    equal([error.line, error.column], [3, 3])
    equal(error.input!.line, 3)
    equal(error.input!.column, 3)
    equal(
      stripAnsi(error.showSourceCode(false)),
      ['  1 | a{b:c}', '  2 | d{e:f}', '> 3 | g{h}', '    |   ^'].join('\n')
    )
  })
}

test.run()
