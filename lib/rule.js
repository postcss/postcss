'use strict'

let Container = require('./container')
let list = require('./list')

class Rule extends Container {
  get selectors() {
    return list.comma(this.selector)
  }

  set selectors(values) {
    let match
    if (this.selector && this.selector.includes(',')) {
      let first = this.selectors[0]
      let rest = this.selector.slice(this.selector.indexOf(first) + first.length)
      match = rest.match(/^\s*(,\s*)/)
    }
    let sep = match ? match[1] : ',' + this.raw('between', 'beforeOpen')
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
