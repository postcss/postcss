import { spy } from 'nanospy'
import { resolve } from 'path'
import { SourceMapGenerator } from 'source-map-js'
import { pathToFileURL } from 'url'
import { test } from 'uvu'
import { equal, instance, is, not, throws, type } from 'uvu/assert'

import NoWorkResult from '../lib/no-work-result.js'
import parse from '../lib/parse.js'
import postcss = require('../lib/postcss.js')
import type { AcceptedPlugin, SourceMapOptions } from '../lib/postcss.js'
import Processor from '../lib/processor.js'
import stringify = require('../lib/stringify.js')

let processor = new Processor()

test('contains AST on root access', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' })
  is(result.root.nodes.length, 1)
})

test('has async() method', async () => {
  let noWorkResult = new NoWorkResult(processor, 'a {}', { from: '/a.css' })
  let result1 = await noWorkResult
  let result2 = await noWorkResult
  equal(result1, result2)
})

test('has sync() method', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' }).sync()
  is(result.root.nodes.length, 1)
})

test('throws error on sync()', () => {
  let noWorkResult = new NoWorkResult(processor, 'a {', { from: '/a.css' })

  try {
    noWorkResult.root
  } catch {}

  throws(() => noWorkResult.sync(), 'AAA')
})

test('returns cached root on second access', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' })

  result.root

  is(result.root.nodes.length, 1)
  not.throws(() => result.sync())
})

test('contains css', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' })
  is(result.css, 'a {}')
})

test('stringifies css', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' })
  equal(`${result}`, result.css)
})

test('has content alias for css', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' })
  is(result.content, 'a {}')
})

test('has map only if necessary', () => {
  let result1 = new NoWorkResult(processor, '', { from: '/a.css' })
  type(result1.map, 'undefined')

  let result2 = new NoWorkResult(processor, '', { from: '/a.css' })
  type(result2.map, 'undefined')

  let result3 = new NoWorkResult(processor, '', {
    from: '/a.css',
    map: { inline: false }
  })
  is(result3.map instanceof SourceMapGenerator, true)
})

test('contains simple properties', () => {
  let result = new NoWorkResult(processor, 'a {}', {
    from: '/a.css',
    to: 'a.css'
  })
  instance(result.processor, Processor)
  equal(result.opts, { from: '/a.css', to: 'a.css' })
  equal(result.messages, [])
  equal(result.warnings(), [])
})

test('executes on finally callback', () => {
  let cb = spy()
  return new NoWorkResult(processor, 'a {}', { from: '/a.css' })
    .finally(cb)
    .then(() => {
      equal(cb.callCount, 1)
    })
})

test('prints its object type', () => {
  let result = new NoWorkResult(processor, 'a {}', { from: '/a.css' })
  is(Object.prototype.toString.call(result), '[object NoWorkResult]')
})

test('no work result matches lazy result', async () => {
  let source = '.foo { color: red }\n'

  let noWorkResult = await postcss([]).process(source, {
    from: 'foo.css',
    map: false
  })

  let lazyResult = await postcss([]).process(source, {
    from: 'foo.css',
    map: false,
    syntax: { parse, stringify }
  })

  equal(noWorkResult.css, lazyResult.css)
})

// https://github.com/postcss/postcss/issues/1911
test('no work result matches lazy result when map is true', async () => {
  let source = '.foo { color: red }\n'

  let noWorkResult = await postcss([]).process(source, {
    from: 'foo.css',
    map: true
  })

  equal(
    noWorkResult.css,
    '.foo { color: red }\n\n/*# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbImZvby5jc3MiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEiLCJmaWxlIjoiZm9vLmNzcyIsInNvdXJjZXNDb250ZW50IjpbIi5mb28geyBjb2xvcjogcmVkIH1cbiJdfQ== */'
  )

  let lazyResult = await postcss([]).process(source, {
    from: 'foo.css',
    map: true,
    syntax: { parse, stringify }
  })

  equal(
    lazyResult.css,
    '.foo { color: red }\n\n/*# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbImZvby5jc3MiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxXQUFXIiwiZmlsZSI6ImZvby5jc3MiLCJzb3VyY2VzQ29udGVudCI6WyIuZm9vIHsgY29sb3I6IHJlZCB9XG4iXX0= */'
  )
})

test('no work result matches lazy result when the source contains an inline source map', async () => {
  let source =
    '.foo { color: red }\n\n/*# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbImZvby5jc3MiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxXQUFXIiwiZmlsZSI6ImZvby5jc3MiLCJzb3VyY2VzQ29udGVudCI6WyIuZm9vIHsgY29sb3I6IHJlZCB9XG4iXX0= */\n'

  let noWorkResult = await postcss([]).process(source, {
    from: 'foo.css',
    map: false
  })

  let lazyResult = await postcss([]).process(source, {
    from: 'foo.css',
    map: false,
    syntax: { parse, stringify }
  })

  equal(noWorkResult.css, lazyResult.css)
})

test('no work result matches lazy result when map is true and the source contains an inline source map', async () => {
  let source =
    '.foo { color: red }\n\n/*# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJzb3VyY2VzIjpbImZvby5jc3MiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxXQUFXIiwiZmlsZSI6ImZvby5jc3MiLCJzb3VyY2VzQ29udGVudCI6WyIuZm9vIHsgY29sb3I6IHJlZCB9XG4iXX0= */\n'

  let lazyResult = await postcss([]).process(source, {
    from: 'bar.css',
    map: true,
    syntax: { parse, stringify }
  })

  let noWorkResult = await postcss([]).process(source, {
    from: 'bar.css',
    map: true
  })

  equal(noWorkResult.css, lazyResult.css)
})

test('uses map.absolute and map.from like lazy result', () => {
  let from = resolve('src/a.css')
  let sources = (plugins: AcceptedPlugin[], map: SourceMapOptions): string[] =>
    postcss(plugins)
      .process('a{}', { from, map: { inline: false, ...map }, to: 'dist/a.css' })
      .map.toJSON().sources

  equal(sources([], { absolute: true }), [pathToFileURL(from).href])
  equal(sources([() => {}], { absolute: true }), [pathToFileURL(from).href])

  equal(sources([], { from: 'b.css' }), ['b.css'])
  equal(sources([() => {}], { from: 'b.css' }), ['b.css'])

  let result = postcss([]).process('a{}', {
    from,
    map: { absolute: true, inline: false }
  })
  equal(result.map.toJSON().sourcesContent, ['a{}'])
})

test('keeps URL in from with map.absolute', () => {
  for (let from of ['file:///src/a.css', 'https://example.com/a.css']) {
    for (let plugins of [[], [() => {}]]) {
      let result = postcss(plugins).process('a{}', {
        from,
        map: { absolute: true, inline: false }
      })
      equal(result.map.toJSON().sources, [from])
      equal(result.map.toJSON().sourcesContent, ['a{}'])
    }
  }
})

test('keeps sources content of copied previous map', () => {
  let from = resolve('a.css')
  let check = (source: string, map: SourceMapOptions): void => {
    let prev = new SourceMapGenerator({ file: 'a.css' })
    prev.addMapping({
      generated: { column: 0, line: 1 },
      original: { column: 0, line: 1 },
      source
    })
    prev.setSourceContent(source, 'original')
    let result = postcss([]).process('a{}', {
      from,
      map: { inline: false, prev: prev.toString(), ...map }
    })
    equal(result.map.toJSON().sources, [source])
    equal(result.map.toJSON().sourcesContent, ['original'])
  }

  check('a.scss', { from: 'a.scss' })
  check(pathToFileURL(from).href, { absolute: true })
})

test('escapes HTML like stringifier', () => {
  let css = 'a{content:"</style>"}'
  let escaped = 'a{content:"\\3c /style>"}'
  let result = new NoWorkResult(processor, css, { from: '/a.css' })
  is(result.css, escaped)
  is(result.toString(), escaped)
  is(postcss([() => {}]).process(css, { from: '/a.css' }).css, escaped)

  let joined = 'a{}</st/*# sourceMappingURL=a.map */yle>'
  let clean = new NoWorkResult(processor, joined, { from: '/a.css' })
  is(clean.css, 'a{}\\3c /style>')
})

test('rebases sources of a previous map like lazy result', () => {
  let prev = {
    file: 'a.css',
    mappings: 'AAAA,C,CAACA',
    names: ['x'],
    sources: ['a.scss'],
    sourcesContent: ['a {}'],
    version: 3
  }
  let opts = (map: object): object => ({
    from: 'src/a.css',
    map: { inline: false, prev: JSON.stringify(prev), ...map },
    to: 'dist/a.css'
  })

  let result = postcss([]).process('a{}', opts({})).map.toJSON()
  equal(result.sources, ['../src/a.scss'])
  equal(result.sourcesContent, ['a {}'])
  is(result.mappings, 'AAAA,C,CAACA')

  let noContent = postcss([]).process('a{}', opts({ sourcesContent: false }))
  is(noContent.map.toJSON().sourcesContent, undefined)

  let absolute = postcss([]).process('a{}', opts({ absolute: true }))
  is(absolute.map.toJSON().sources[0], pathToFileURL('src/a.scss').href)
})

test('keeps the rest of a previous map when rebasing sources', () => {
  let prev = {
    ignoreList: [1],
    mappings: 'AAAAA,ACAAC',
    names: ['x', 'y'],
    sources: ['a.scss', 'b.scss', 'c.scss'],
    sourcesContent: ['a', 'b', 'c'],
    version: 3
  }
  let result = postcss([])
    .process('a{}', {
      from: 'src/a.css',
      map: { inline: false, prev: JSON.stringify(prev) },
      to: 'dist/a.css'
    })
    .map.toJSON()
  equal(result.sources, ['../src/a.scss', '../src/b.scss', '../src/c.scss'])
  equal(result.sourcesContent, ['a', 'b', 'c'])
  equal(result.names, ['x', 'y'])
  is(result.mappings, 'AAAAA,ACAAC')
  equal(result.ignoreList, [1])
})

test('resolves sourceRoot of a previous map once', () => {
  let prev = {
    mappings: 'AAAA,CCAA',
    names: [],
    sourceRoot: 'scss',
    sources: ['a.scss', '../a.scss'],
    sourcesContent: ['a', 'parent'],
    version: 3
  }
  let result = postcss([])
    .process('a{}', {
      from: 'src/a.css',
      map: { inline: false, prev: JSON.stringify(prev) },
      to: 'dist/a.css'
    })
    .map.toJSON()
  equal(result.sources, ['../src/scss/a.scss', '../src/a.scss'])
  equal(result.sourcesContent, ['a', 'parent'])
  is(result.mappings, 'AAAA,CCAA')
  is(result.sourceRoot, undefined)
})

test('keeps previous content of a source with the same path as the input', () => {
  let prev = {
    mappings: 'AAAA',
    names: [],
    sources: ['a.css'],
    sourcesContent: ['a { }'],
    version: 3
  }
  let result = postcss([])
    .process('a{}', {
      from: 'src/a.css',
      map: { inline: false, prev: JSON.stringify(prev) },
      to: 'dist/a.css'
    })
    .map.toJSON()
  equal(result.sources, ['../src/a.css'])
  equal(result.sourcesContent, ['a { }'])
})

test('adds missing content of the input next to a previous map', () => {
  let process = (
    sourcesContent: (null | string)[],
    absolute = false
  ): string[] | undefined =>
    postcss([])
      .process('a{}', {
        from: 'src/a.css',
        map: {
          absolute,
          inline: false,
          prev: JSON.stringify({
            mappings: 'AAAA,CCAA',
            names: [],
            sources: ['a.css', 'b.scss'],
            sourcesContent,
            version: 3
          }),
          sourcesContent: true
        },
        to: 'dist/a.css'
      })
      .map.toJSON().sourcesContent
  equal(process([null, null]), ['a{}', null])
  equal(process([null, 'b']), ['a{}', 'b'])
  equal(process(['', 'b']), ['', 'b'])
  equal(process([null, 'b'], true), ['a{}', 'b'])
})

test.run()
