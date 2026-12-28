'use strict'

let { dirname, posix, relative, resolve, sep } = require('path')
let { SourceMapConsumer, SourceMapGenerator } = require('source-map-js')
let { pathToFileURL } = require('url')

let Input = require('./input')

let sourceMapAvailable = Boolean(SourceMapConsumer && SourceMapGenerator)
let pathAvailable = Boolean(dirname && resolve && relative && sep)

// Resolve source from the previous map. Root could be a path or URL.
function join(root, source) {
  if (/^([\w+.-]+:\/\/|data:)/.test(source)) return source
  let [host, scheme] = root.match(/^([\w+.-]+:)\/\/[^/]*/) || ['', '']
  if (source.startsWith('//')) return scheme + source
  if (source.startsWith('/')) return host + source
  return host + posix.join(host && '/', root.slice(host.length), source)
}

class MapGenerator {
  constructor(stringify, root, opts, cssString) {
    this.stringify = stringify
    this.mapOpts = opts.map || {}
    this.root = root
    this.opts = opts
    this.css = cssString
    this.originalCSS = cssString
    this.usesFileUrls = !this.mapOpts.from && this.mapOpts.absolute
    this.origins = new Map()
    this.mapping = {
      generated: { column: 0, line: 0 },
      name: null,
      original: { column: 0, line: 0 },
      source: ''
    }
  }

  // Line and column are 1-based position in the input. Generated column
  // is 0-based like in the source map.
  add(input, line, column, generatedLine, generatedColumn) {
    let mapping = this.mapping
    mapping.generated.line = generatedLine
    mapping.generated.column = generatedColumn
    mapping.name = null
    if (input) {
      let origin = this.origin(input)
      if (origin.prev && line > 0 && column > 0) {
        let found = input.previousPosition(line, column)
        if (found.source !== null) {
          this.addSource(origin, found.source, found.line, found.column, found.name)
          return
        }
      }
      mapping.source = origin.url
      mapping.original.line = line
      mapping.original.column = column - 1
    } else {
      mapping.source = '<no source>'
      mapping.original.line = 1
      mapping.original.column = 0
    }
    this.map.addMapping(mapping)
  }

  addAnnotation() {
    let content

    if (this.isInline()) {
      content =
        'data:application/json;base64,' + this.toBase64(this.map.toString())
    } else if (typeof this.mapOpts.annotation === 'string') {
      content = this.mapOpts.annotation
    } else if (typeof this.mapOpts.annotation === 'function') {
      content = this.mapOpts.annotation(this.opts.to, this.root)
    } else {
      let output = this.outputFile()
      content = (/^\w+:\/\//.test(output) ? output : this.toUrl(output)) + '.map'
    }
    let eol = '\n'
    if (this.css.includes('\r\n')) eol = '\r\n'

    this.css += eol + '/*# sourceMappingURL=' + this.safeComment(content) + ' */'
  }

  addSource(origin, prevSource, line, column, name) {
    let source = origin.sources.get(prevSource)
    if (!source) {
      source = join(origin.root, prevSource)
      origin.sources.set(prevSource, source)
    }
    this.mapping.source = source
    this.mapping.original.line = line
    this.mapping.original.column = column
    this.mapping.name = name
    this.map.addMapping(this.mapping)
  }

  clearAnnotation() {
    if (this.mapOpts.annotation === false) return

    if (this.root) {
      let node
      for (let i = this.root.nodes.length - 1; i >= 0; i--) {
        node = this.root.nodes[i]
        if (node.type !== 'comment') continue
        if (node.text.startsWith('# sourceMappingURL=')) {
          this.root.removeChild(i)
        }
      }
    } else if (this.css) {
      // Single forward pass. Removing every annotation from the whole
      // string separately would be O(n^2) on many annotations.
      let annotation = '/*# sourceMappingURL='
      let css = ''
      let cursor = 0
      let startIndex
      while ((startIndex = this.css.indexOf(annotation, cursor)) !== -1) {
        let endIndex = this.css.indexOf('*/', startIndex + annotation.length)
        if (endIndex === -1) break
        // Keep line breaks that separate tokens after removing the comment.
        if (
          endIndex + 2 === this.css.length ||
          /[\t\n\f\r ]/.test(this.css[endIndex + 2])
        ) {
          while (
            startIndex > cursor &&
            (this.css[startIndex - 1] === '\n' ||
              this.css[startIndex - 1] === '\r')
          ) {
            startIndex--
          }
        }
        css += this.css.slice(cursor, startIndex)
        cursor = endIndex + 2
      }
      if (cursor > 0) this.css = css + this.css.slice(cursor)
    }
  }

  // Without plugins CSS is not parsed
  copyMap() {
    let input = this.input()
    let { prev } = this.origin(input)
    if (prev) {
      prev.file = this.outputFile()
      this.map = SourceMapGenerator.fromSourceMap(prev, {
        ignoreInvalidMapping: true
      })
    } else {
      this.add(input, 1, 1, 1, 0)
    }
  }

  generate() {
    this.clearAnnotation()
    if (pathAvailable && sourceMapAvailable && this.isMap()) {
      return this.generateMap()
    } else {
      let result = ''
      this.stringify(this.root, i => {
        result += i
      })
      return [result]
    }
  }

  generateMap() {
    this.previous = []
    this.map = new SourceMapGenerator({
      file: this.outputFile(),
      ignoreInvalidMapping: true
    })
    if (this.root) {
      this.generateString()
    } else {
      this.copyMap()
    }
    this.setSourcesContent()
    if (this.isAnnotation()) this.addAnnotation()
    return this.isInline() ? [this.css] : [this.css, this.map]
  }

  generateString() {
    let css = ''
    let line = 1
    let column = 0
    this.stringify(this.root, (str, node, type) => {
      css += str
      // Browsers remove BOM and do not count it as a column
      if (str === '\uFEFF') return

      let source = node && node.source

      if (node && type !== 'end') {
        let start = source && source.start
        if (start) this.add(source.input, start.line, start.column, line, column)
        else this.add(null, 1, 1, line, column)
      }

      let last = 0
      let next = str.indexOf('\n')
      while (next !== -1) {
        line += 1
        last = next + 1
        next = str.indexOf('\n', last)
      }
      column = last === 0 ? column + str.length : str.length - last

      if (node && type !== 'start') {
        let p = node.parent || { raws: {} }
        let childless =
          node.type === 'decl' || (node.type === 'atrule' && !node.nodes)
        if (!childless || node !== p.last || p.raws.semicolon) {
          let end = source && source.end
          if (end) this.add(source.input, end.line, end.column, line, column - 1)
          else this.add(null, 1, 1, line, column - 1)
        }
      }
    })
    this.css = css
  }

  input() {
    if (!this.textInput) this.textInput = new Input(this.originalCSS, this.opts)
    return this.textInput
  }

  isAnnotation() {
    if (this.isInline()) {
      return true
    }
    if (typeof this.mapOpts.annotation !== 'undefined') {
      return this.mapOpts.annotation
    }
    if (this.previous.length) {
      return this.previous.some(i => i.annotation)
    }
    return true
  }

  isInline() {
    if (typeof this.mapOpts.inline !== 'undefined') {
      return this.mapOpts.inline
    }

    let annotation = this.mapOpts.annotation
    if (typeof annotation !== 'undefined' && annotation !== true) {
      return false
    }

    if (this.previous.length) {
      return this.previous.some(i => i.inline)
    }
    return true
  }

  isMap() {
    if (typeof this.opts.map !== 'undefined') return !!this.opts.map
    if (!this.root) return !!this.input().map
    let found = false
    this.root.walk(node => {
      found = !!(node.source && node.source.input.map)
      return !found
    })
    return found
  }

  // How positions of this input will be named in the map
  origin(input) {
    let origin = this.origins.get(input)
    if (!origin) {
      let prev = input.map
      origin = { sources: new Map(), url: this.sourceUrl(input.from) }
      if (prev) {
        this.previous.push(prev)
        let root = prev.root || dirname(prev.file)
        origin.prev = prev.consumer()
        origin.root = this.usesFileUrls
          ? this.toFileUrl(root)
          : this.toUrl(this.path(root))
      }
      this.origins.set(input, origin)
    }
    return origin
  }

  outputFile() {
    if (this.opts.to) {
      return this.path(this.opts.to)
    } else if (this.opts.from) {
      return this.path(this.opts.from)
    } else {
      return 'to.css'
    }
  }

  path(file) {
    if (this.mapOpts.absolute) return file
    if (file.charCodeAt(0) === 60 /* `<` */) return file
    if (/^\w+:\/\//.test(file)) return file
    let from = this.opts.to ? dirname(this.opts.to) : '.'

    if (typeof this.mapOpts.annotation === 'string') {
      from = dirname(resolve(from, this.mapOpts.annotation))
    }

    return relative(from, file)
  }

  safeComment(content) {
    return content.replace(/\*\//g, '%2A/').replace(/</g, '%3C')
  }

  setSourcesContent() {
    let option = this.mapOpts.sourcesContent
    if (option === false) return
    if (option || !this.previous.length || this.previous.some(i => i.withContent())) {
      for (let [input, { url }] of this.origins) {
        this.map.setSourceContent(url, input.css)
      }
    }
    for (let { prev, root } of this.origins.values()) {
      if (!prev) continue
      for (let source of prev.sources) {
        let content = prev.sourceContentFor(source, true)
        if (content !== null) {
          this.map.setSourceContent(join(root, source), content)
        }
      }
    }
  }

  sourceUrl(file) {
    if (this.mapOpts.from) {
      return this.toUrl(this.mapOpts.from)
    } else if (this.usesFileUrls) {
      return this.toFileUrl(file)
    } else {
      return this.toUrl(this.path(file))
    }
  }

  toBase64(str) {
    if (Buffer) {
      return Buffer.from(str).toString('base64')
    } else {
      return window.btoa(unescape(encodeURIComponent(str)))
    }
  }

  toFileUrl(path) {
    if (/^\w+:\/\//.test(path)) return this.toUrl(path)
    if (pathToFileURL) return pathToFileURL(path).toString()
    throw new Error(
      '`map.absolute` option is not available in this PostCSS build'
    )
  }

  toUrl(path) {
    if (sep === '\\') path = path.replace(/\\/g, '/')
    return encodeURI(path).replace(/[#?]/g, encodeURIComponent)
  }
}

module.exports = MapGenerator
