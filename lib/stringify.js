'use strict'

let Stringifier = require('./stringifier')

const DANGEROUS = /(<)(\/?style\b|!--)/gi

function escapeHTMLInCSS(str) {
  let pos = str.indexOf('<')
  while (pos !== -1) {
    let next = str.charCodeAt(pos + 1)
    if (next === 33) {
      if (str.charCodeAt(pos + 2) === 45 && str.charCodeAt(pos + 3) === 45) {
        return str.replace(DANGEROUS, '\\3c $2')
      }
    } else if (next === 47 || (next | 32) === 115) {
      let i = next === 47 ? pos + 2 : pos + 1
      if (
        (str.charCodeAt(i) | 32) === 115 &&
        (str.charCodeAt(i + 1) | 32) === 116 &&
        (str.charCodeAt(i + 2) | 32) === 121 &&
        (str.charCodeAt(i + 3) | 32) === 108 &&
        (str.charCodeAt(i + 4) | 32) === 101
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
