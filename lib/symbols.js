'use strict'

module.exports.isClean = Symbol('isClean')

module.exports.my = Symbol('my')

// Synchronous walk callbacks track exact nodes inserted by replaceWith().
module.exports.walkReplacementContext = {}
