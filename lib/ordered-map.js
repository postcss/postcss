'use strict'

let { SourceMapGenerator } = require('source-map-js')

const BASE64 =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function encodeUnsigned(rest) {
  let result = ''
  while (rest > 31) {
    result += BASE64[(rest & 31) | 32]
    rest >>>= 5
  }
  return result + BASE64[rest]
}

// Most numbers in CSS source maps are small
const SMALL = Array.from({ length: 1024 }, (_, i) => encodeUnsigned(i))

function encode(number) {
  let unsigned = number < 0 ? (-number << 1) | 1 : number << 1
  return unsigned < 1024 ? SMALL[unsigned] : encodeUnsigned(unsigned)
}

function decode(segment) {
  let numbers = []
  let value = 0
  let shift = 0
  for (let char of segment) {
    let digit = BASE64.indexOf(char)
    value |= (digit & 31) << shift
    shift += 5
    if (digit < 32) {
      numbers.push(value & 1 ? -(value >>> 1) : value >>> 1)
      value = 0
      shift = 0
    }
  }
  return numbers
}

function isPosition(number) {
  return number >= 0 && number < 0x3fffffff && (number | 0) === number
}

// PostCSS prints CSS from start to end, so mappings are already sorted and can
// be written to the final string without keeping an object for each of them.
// Any other usage switches to the original SourceMapGenerator.
class OrderedMap extends (SourceMapGenerator || Object) {
  get _mappings() {
    if (this.text !== undefined) this.restoreMappings()
    return this.list
  }

  set _mappings(list) {
    this.list = list
  }

  constructor(opts) {
    super(opts)
    this.text = ''
    this.line = 1
    this.column = 0
    this.source = undefined
    this.sourceIndex = 0
    this.originalLine = 1
    this.originalColumn = 0
  }

  _serializeMappings() {
    if (this.text === undefined) return super._serializeMappings()
    return this.text
  }

  addMapping(mapping) {
    let { generated, name, original, source } = mapping
    if (
      this.text === undefined ||
      name != null ||
      !source ||
      !original ||
      !isPosition(generated.line) ||
      !isPosition(generated.column) ||
      !isPosition(original.line) ||
      !isPosition(original.column) ||
      original.line === 0 ||
      generated.line < this.line ||
      (generated.line === this.line && generated.column < this.column)
    ) {
      super.addMapping(mapping)
      return
    }

    let sourceIndex = this.sourceIndex
    if (source !== this.source) {
      this._sources.add(source)
      sourceIndex = this._sources.indexOf(source)
    }

    let separator = ''
    if (generated.line > this.line) {
      separator = ';'.repeat(generated.line - this.line)
      this.line = generated.line
      this.column = 0
    } else if (this.text !== '') {
      if (
        generated.column === this.column &&
        original.line === this.originalLine &&
        original.column === this.originalColumn &&
        source === this.source
      ) {
        return
      }
      separator = ','
    }

    let segment =
      separator +
      encode(generated.column - this.column) +
      encode(sourceIndex - this.sourceIndex) +
      encode(original.line - this.originalLine) +
      encode(original.column - this.originalColumn)
    this.text += segment

    this.column = generated.column
    this.source = source
    this.sourceIndex = sourceIndex
    this.originalLine = original.line
    this.originalColumn = original.column
  }

  restoreMappings() {
    let lines = this.text.split(';')
    this.text = undefined

    let sources = this._sources.toArray()
    let source = 0
    let original = { column: 0, line: 1 }
    for (let i = 0; i < lines.length; i++) {
      let generated = { column: 0, line: i + 1 }
      if (lines[i] === '') continue
      for (let segment of lines[i].split(',')) {
        let numbers = decode(segment)
        generated.column += numbers[0]
        source += numbers[1]
        original.line += numbers[2]
        original.column += numbers[3]
        super.addMapping({ generated, original, source: sources[source] })
      }
    }
  }
}

module.exports = OrderedMap
