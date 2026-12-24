'use strict'

let Stringifier = require('./stringifier')

const DANGEROUS = /(<)(\/?style\b|!--)/gi

const EXCLAMATION = 33 // !
const DASH = 45 // -
const SLASH = 47 // /
const LOWER_S = 115 // s
const LOWER_T = 116 // t
const LOWER_Y = 121 // y
const LOWER_L = 108 // l
const LOWER_E = 101 // e
// Setting bit 5 (32 / 0x20) folds ASCII A-Z (65-90) to a-z (97-122)
// without colliding with any other UTF-16 code unit for lowercase ASCII letters.
const ASCII_LOWER_BIT = 32

function escapeHTMLInCSS(str) {
  let pos = str.indexOf('<')
  while (pos !== -1) {
    let next = str.charCodeAt(pos + 1)
    if (next === EXCLAMATION) {
      if (
        str.charCodeAt(pos + 2) === DASH &&
        str.charCodeAt(pos + 3) === DASH
      ) {
        return str.replace(DANGEROUS, '\\3c $2')
      }
    } else if (next === SLASH || (next | ASCII_LOWER_BIT) === LOWER_S) {
      let i = next === SLASH ? pos + 2 : pos + 1
      if (
        (str.charCodeAt(i) | ASCII_LOWER_BIT) === LOWER_S &&
        (str.charCodeAt(i + 1) | ASCII_LOWER_BIT) === LOWER_T &&
        (str.charCodeAt(i + 2) | ASCII_LOWER_BIT) === LOWER_Y &&
        (str.charCodeAt(i + 3) | ASCII_LOWER_BIT) === LOWER_L &&
        (str.charCodeAt(i + 4) | ASCII_LOWER_BIT) === LOWER_E
      ) {
        return str.replace(DANGEROUS, '\\3c $2')
      }
    }
    pos = str.indexOf('<', pos + 1)
  }
  return str
}

function cutEscaped(chunks, css, escaped) {
  let parts = []
  let at = 0
  let into = 0
  for (let i = 0; i < chunks.length; i += 3) {
    let from = into
    let end = at + chunks[i].length
    while (at < end) {
      if (css[at] === escaped[into]) {
        at += 1
        into += 1
      } else {
        // The `<` of this pair was replaced by the `\3c ` in front of it
        at += 1
        into += 4
      }
    }
    parts.push(escaped.slice(from, into))
  }
  return parts
}

class SafeStringifier extends Stringifier {
  escapeHTML(print) {
    let builder = this.builder
    let chunks, css
    this.builder = (str, child, type) => {
      if (chunks) {
        css += str
        chunks.push(str, child, type)
      } else if (str.includes('<')) {
        // Dangerous sequences start with `<`, so everything before
        // the first `<` is safe to pass through. The rest is buffered
        // to escape it as a whole.
        css = str
        chunks = [str, child, type]
      } else {
        builder(str, child, type)
      }
    }
    print()
    this.builder = builder
    if (!chunks) return

    let escaped = escapeHTMLInCSS(css)
    if (escaped === css) {
      // Keep the chunks to get a precise source map
      for (let i = 0; i < chunks.length; i += 3) {
        builder(chunks[i], chunks[i + 1], chunks[i + 2])
      }
    } else {
      let parts = cutEscaped(chunks, css, escaped)
      for (let i = 0; i < chunks.length; i += 3) {
        builder(parts[i / 3], chunks[i + 1], chunks[i + 2])
      }
    }
  }

  root(node) {
    if (node.parent && node.parent.type === 'document') {
      // Document raws around the Root hold markup and are kept as is since CSS in Document can be marked with <style>
      this.escapeHTML(() => this.body(node))
      if (node.raws.after) this.builder(node.raws.after)
    } else {
      this.escapeHTML(() => super.root(node))
    }
  }
}

function stringify(node, builder) {
  let str = new SafeStringifier(builder)
  // Root escapes its own output and keeps markup in Document raws
  if (node.type === 'root' || node.type === 'document') {
    str.stringify(node)
  } else {
    str.escapeHTML(() => str.stringify(node))
  }
}

module.exports = stringify
stringify.default = stringify
stringify.escapeHTML = escapeHTMLInCSS
