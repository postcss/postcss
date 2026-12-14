'use strict'

const RE_URL_NAME = /(^|[\t\n\f\r "'(),/:;[\]{}])url$/i
const RE_QUOTED = /[\t\n\f\r ]*["']/y

// Checks if the `(` at `open` opens an unquoted `url(`. Like the tokenizer,
// split() does not parse the contents of an unquoted url(), see `inUrl`.
// This only looks at the name before `open` and the spaces after it, so it
// never scans ahead for the closing `)`.
function isUnquotedUrl(string, open) {
  if (!RE_URL_NAME.test(string.substring(open - 4, open))) return false
  RE_QUOTED.lastIndex = open + 1
  return !RE_QUOTED.test(string)
}

let list = {
  comma(string) {
    return list.split(string, [','], true)
  },

  space(string) {
    let spaces = [' ', '\n', '\t', '\r', '\f']
    return list.split(string, spaces)
  },

  split(string, separators, last) {
    if (typeof string !== 'string') return []
    let array = []
    let current = ''
    let split = false

    let func = 0
    let inQuote = false
    let prevQuote = ''
    let escape = false
    let inComment = false
    let inUrl = false

    for (let i = 0; i < string.length; i++) {
      let letter = string[i]

      if (inUrl) {
        // Like the tokenizer, copy an unquoted url() as is up to the first
        // unescaped `)`
        if (letter === '\\') {
          current += string.slice(i, i + 2)
          i += 1
        } else {
          current += letter
          if (letter === ')') inUrl = false
        }
        continue
      }

      if (inComment) {
        current += letter
        if (letter === '*' && string[i + 1] === '/') {
          current += '/'
          i += 1
          inComment = false
        }
        continue
      }

      if (escape) {
        escape = false
      } else if (letter === '\\') {
        escape = true
      } else if (inQuote) {
        if (letter === prevQuote) {
          inQuote = false
        }
      } else if (letter === '"' || letter === "'") {
        inQuote = true
        prevQuote = letter
      } else if (letter === '/' && string[i + 1] === '*') {
        current += '/*'
        i += 1
        inComment = true
        continue
      } else if (letter === '(') {
        if (isUnquotedUrl(string, i)) {
          inUrl = true
        } else {
          func += 1
        }
      } else if (letter === ')') {
        if (func > 0) func -= 1
      } else if (func === 0) {
        if (separators.includes(letter)) split = true
      }

      if (split) {
        let value = current.trim()
        if (last || value !== '') array.push(value)
        current = ''
        split = false
      } else {
        current += letter
      }
    }

    let value = current.trim()
    if (last || value !== '') array.push(value)
    return array
  }
}

module.exports = list
list.default = list
