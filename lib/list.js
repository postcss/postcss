'use strict'

function trimValue(value, escapedEnd) {
  if (escapedEnd <= 0) return value.trim()
  let end = Math.max(escapedEnd, value.trimEnd().length)
  return value.slice(0, end).trimStart()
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
    let start = 0

    let func = 0
    let inQuote = false
    let prevQuote = ''
    let escape = false
    let escapedEnd = 0
    let inComment = false

    for (let i = 0; i < string.length; i++) {
      let letter = string[i]

      if (inComment) {
        if (letter === '*' && string[i + 1] === '/') {
          i += 1
          inComment = false
        }
        continue
      }

      if (escape) {
        escape = false
        escapedEnd = i + 1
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
        i += 1
        inComment = true
      } else if (letter === '(') {
        func += 1
      } else if (letter === ')') {
        if (func > 0) func -= 1
      } else if (func === 0 && separators.includes(letter)) {
        let value = trimValue(string.slice(start, i), escapedEnd - start)
        if (last || value !== '') array.push(value)
        start = i + 1
      }
    }

    let value = trimValue(string.slice(start), escapedEnd - start)
    if (last || value !== '') array.push(value)
    return array
  }
}

module.exports = list
list.default = list
