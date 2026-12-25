const fs = require('fs')

const Peekable = require('./peekable')
const {tokenizeIter, tokenizeBufferIter} = require('./tokenize')
const {unescapeString} = require('./helper')

function _parseTokens(peekableTokens, parentId, options) {
  let {getId, dictionary, onProgress, onNodeCreated} = options

  let anchor = null
  let node, identifier

  while (!peekableTokens.peek().done) {
    let {type, value, row, col, progress} = peekableTokens.peek().value

    if (type === 'parenthesis' && value === '(') break
    if (type === 'parenthesis' && value === ')') {
      if (node != null) onNodeCreated({node})
      onProgress({progress})
      return anchor
    }

    if (type === 'semicolon' || node == null) {
      // Prepare new node

      let lastNode = node

      node = {
        id: getId(),
        data: {},
        parentId: lastNode == null ? parentId : lastNode.id,
        children: [],
      }

      identifier = null

      if (dictionary != null) dictionary[node.id] = node

      if (lastNode != null) {
        onNodeCreated({node: lastNode})
        lastNode.children.push(node)
      } else {
        anchor = node
      }
    }

    if (type === 'semicolon') {
      // Work is already done
    } else if (type === 'prop_ident') {
      // The property itself is created with its first value.
      identifier =
        value === value.toUpperCase()
          ? value
          : value
              .split('')
              .filter((x) => x.toUpperCase() === x)
              .join('')
    } else if (type === 'c_value_type') {
      if (identifier != null && identifier !== '') {
        if (!(identifier in node.data)) node.data[identifier] = []
        node.data[identifier].push(unescapeString(value.slice(1, -1)))
      }
    } else if (type === 'invalid') {
      throw new Error(`Unexpected token at ${row + 1}:${col + 1}`)
    } else {
      throw new Error(
        `Unexpected token type '${type}' at ${row + 1}:${col + 1}`,
      )
    }

    peekableTokens.next()
  }

  if (node == null) {
    anchor = node = {
      id: null,
      data: {},
      parentId: null,
      children: [],
    }
  } else {
    onNodeCreated({node})
  }

  while (!peekableTokens.peek().done) {
    let {type, value, progress} = peekableTokens.peek().value

    if (type === 'parenthesis' && value === '(') {
      peekableTokens.next()

      let child = _parseTokens(peekableTokens, node.id ?? parentId, options)

      if (child != null) {
        // A tree without nodes of its own passes its variations on.
        for (let x of child.id == null ? child.children : [child]) {
          node.children.push(x)
        }
      }
    } else if (type === 'parenthesis' && value === ')') {
      onProgress({progress})
      break
    }

    peekableTokens.next()
  }

  return anchor
}

exports.parseTokens = function (
  tokens,
  {
    getId = (
      (id) => () =>
        id++
    )(0),
    dictionary = null,
    onProgress = () => {},
    onNodeCreated = () => {},
  } = {},
) {
  let node = _parseTokens(new Peekable(tokens), null, {
    getId,
    dictionary,
    onProgress,
    onNodeCreated,
  })

  if (node == null) return []

  return node.id == null ? node.children : [node]
}

exports.parse = function (contents, options = {}) {
  return exports.parseTokens(tokenizeIter(contents), options)
}

exports.parseBuffer = function (buffer, options = {}) {
  return exports.parseTokens(
    tokenizeBufferIter(buffer, {encoding: options.encoding}),
    options,
  )
}

exports.parseFile = function (filename, options = {}) {
  return exports.parseBuffer(fs.readFileSync(filename), options)
}
