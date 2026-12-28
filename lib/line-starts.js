'use strict'

// CSS Syntax treats LF, CR, FF and CRLF as a single line break each
const LINE_BREAK = /\r\n?|[\n\f]/g

function lineStarts(css) {
  let starts = [0]
  LINE_BREAK.lastIndex = 0
  while (LINE_BREAK.test(css)) starts.push(LINE_BREAK.lastIndex)
  return starts
}

module.exports = lineStarts
