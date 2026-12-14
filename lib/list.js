'use strict'

const RE_URL_NAME = /(^|[\t\n\f\r "'(),/:;[\]{}])url$/i
const RE_QUOTED = /[\t\n\f\r ]*["']/y

// Returns the index of the `)` that closes an unquoted `url(` opened at
// `open`, or -1 if it is not an unquoted url() or is never closed.
// Like the tokenizer, the contents of an unquoted url() are not parsed.
function unquotedUrlEnd(string, open) {
  if (typeof string !== 'string') return -1
  if (!RE_URL_NAME.test(string.substring(open - 4, open))) return -1
  RE_QUOTED.lastIndex = open + 1
  if (RE_QUOTED.test(string)) return -1
  for (let i = open + 1; i < string.length; i++) {
    if (string[i] === '\\') {
      i += 1
    } else if (string[i] === ')') {
      return i
    }
  }
  return -1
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

    for (let i = 0; i < string.length; i++) {
      let letter = string[i]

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
        let end = unquotedUrlEnd(string, i)
        if (end !== -1) {
          current += string.slice(i, end + 1)
          i = end
          continue
        }
        func += 1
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
