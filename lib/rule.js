'use strict'

let Container = require('./container')
let list = require('./list')

class Rule extends Container {
  get selectors() {
    return list.comma(this.selector)
  }

  set selectors(values) {
    // Use the same split as the getter so commas inside strings, functions,
    // comments, and escaped identifiers are not treated as separators.
    let selectors = this.selector ? list.comma(this.selector) : []
    let sep
    if (selectors.length > 1) {
      let first = selectors[0]
      let start = first ? this.selector.indexOf(first) + first.length : 0
      let comma = this.selector.indexOf(',', start)
      sep = this.selector.slice(comma).match(/^,\s*/)[0]
    } else {
      sep = ',' + this.raw('between', 'beforeOpen')
    }
    this.selector = values.join(sep)
  }

  constructor(defaults) {
    super(defaults)
    this.type = 'rule'
    if (!this.nodes) this.nodes = []
  }
}

module.exports = Rule
Rule.default = Rule

Container.registerRule(Rule)
