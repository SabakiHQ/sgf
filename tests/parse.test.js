const {test} = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const sgf = require('..')

function getJSON(tree) {
  return JSON.parse(
    JSON.stringify(tree, (key, value) => {
      if (key === 'id' || key === 'parentId') {
        return undefined
      } else if (key == 'children') {
        return value.map(getJSON)
      }

      return value
    }),
  )
}

test('should parse multiple nodes', () => {
  assert.deepEqual(
    getJSON(sgf.parse('(;B[aa]SZ[19];AB[cc][dd:ee])')[0]),
    getJSON({
      data: {B: ['aa'], SZ: ['19']},
      children: [
        {
          data: {AB: ['cc', 'dd:ee']},
          children: [],
        },
      ],
    }),
  )
})

test('should not omit CA property', () => {
  assert.deepEqual(
    getJSON(sgf.parse('(;B[aa]CA[UTF-8])', {encoding: 'ISO-8859-1'})[0]),
    getJSON({
      data: {B: ['aa'], CA: ['UTF-8']},
      children: [],
    }),
  )
})

test('should parse variations', () => {
  assert.deepEqual(
    getJSON(sgf.parse('(;B[hh](;W[ii])(;W[hi]C[h]))')[0]),
    getJSON({
      data: {B: ['hh']},
      children: [
        {
          data: {W: ['ii']},
          children: [],
        },
        {
          data: {W: ['hi'], C: ['h']},
          children: [],
        },
      ],
    }),
  )
})

test('should emit onNodeCreated correctly', () => {
  let nodes = []

  sgf.parse('(;B[hh](;W[ii])(;W[hi];C[h]))', {
    onNodeCreated({node}) {
      nodes.push(JSON.parse(JSON.stringify(node)))
    },
  })

  assert.deepEqual(nodes, [
    {
      children: [],
      data: {B: ['hh']},
      id: 0,
      parentId: null,
    },
    {
      children: [],
      data: {W: ['ii']},
      id: 1,
      parentId: 0,
    },
    {
      children: [],
      data: {W: ['hi']},
      id: 2,
      parentId: 0,
    },
    {
      children: [],
      data: {C: ['h']},
      id: 3,
      parentId: 2,
    },
  ])
})

test('should convert lower case properties', () => {
  assert.deepEqual(
    getJSON(
      sgf.parse('(;CoPyright[hello](;White[ii])(;White[hi]Comment[h]))')[0],
    ),
    getJSON({
      data: {CP: ['hello']},
      children: [
        {
          data: {W: ['ii']},
          children: [],
        },
        {
          data: {W: ['hi'], C: ['h']},
          children: [],
        },
      ],
    }),
  )
})

test('should parse a relatively complex file', () => {
  let trees = sgf.parseFile(path.resolve(__dirname, 'sgf/complex.sgf'))

  assert.equal(trees.length, 1)
})

test('should be able to parse nodes outside a game', () => {
  let trees1 = sgf.parse(';B[hh];W[ii]')
  let trees2 = sgf.parse('(;B[hh];W[ii])')

  assert.deepEqual(trees1, trees2)
})

test('should be able to correctly parse a game that misses initial ;', () => {
  let trees1 = sgf.parse('B[hh];W[ii]')
  let trees2 = sgf.parse('(B[hh];W[ii])')
  let trees3 = sgf.parse('(;B[hh];W[ii])')

  assert.deepEqual(trees1, trees3)
  assert.deepEqual(trees2, trees3)
})

test('should report progress for every game tree and variation', () => {
  let progress = []
  let onProgress = (evt) => progress.push(evt.progress)

  // No variations: nothing used to be reported at all.
  sgf.parse('(;B[aa];W[bb])(;B[cc])(;B[dd])', {onProgress})

  assert.equal(progress.length, 3)
  assert.ok(progress.every((x, i) => i === 0 || x > progress[i - 1]))
  assert.ok(progress[0] > 0)
  assert.equal(progress[2], 1)

  progress = []
  sgf.parse('(;B[aa](;W[bb])(;W[cc]))', {onProgress})

  assert.equal(progress.length, 3)
  assert.equal(progress[2], 1)
})

test('should fill the dictionary and use getId', () => {
  let dictionary = {}
  let id = 10
  let [root] = sgf.parse('(;B[aa];W[bb](;B[cc])(;B[dd]))', {
    dictionary,
    getId: () => `n${id++}`,
  })

  assert.deepEqual(Object.keys(dictionary), ['n10', 'n11', 'n12', 'n13'])
  assert.equal(dictionary.n10, root)
  assert.equal(dictionary.n11, root.children[0])
  assert.deepEqual(dictionary.n13.data, {B: ['dd']})
  assert.equal(dictionary.n13.parentId, 'n11')
  assert.equal(root.parentId, null)
})

test('should collect the values of a repeated property', () => {
  assert.deepEqual(sgf.parse('(;AB[aa]AW[bb]AB[cc][dd])')[0].data, {
    AB: ['aa', 'cc', 'dd'],
    AW: ['bb'],
  })
})

test('should unescape property values', () => {
  assert.deepEqual(sgf.parse('(;C[a\\]b\\\\c\\\nd])')[0].data, {
    C: ['a]b\\cd'],
  })
})

test('should throw on unexpected tokens with their position', () => {
  assert.throws(() => sgf.parse('(;B[aa]\n ;W[bb] 1)'), {
    message: 'Unexpected token at 2:9',
  })
  assert.throws(() => sgf.parse('(;C[never closed'), {
    message: 'Unexpected token at 1:4',
  })
})

test('should use the given encoding for buffers', () => {
  let buffer = Buffer.from([0x28, 0x3b, 0x43, 0x5b, 0xe9, 0x5d, 0x29])

  for (let [encoding, text] of [
    ['latin1', 'é'],
    ['koi8-r', 'И'],
  ]) {
    assert.deepEqual(sgf.parseBuffer(buffer, {encoding})[0].data, {C: [text]})
    assert.equal(sgf.tokenizeBuffer(buffer, {encoding})[3].value, `[${text}]`)
  }
})

test('should read UTF-8 without a CA property as UTF-8', () => {
  // Two bytes are too little for any statistics, but they are valid UTF-8.
  let buffer = Buffer.from('(;PB[é])')

  assert.deepEqual(sgf.parseBuffer(buffer)[0].data, {PB: ['é']})
})

test('should not throw on a closing parenthesis without a game', () => {
  assert.deepEqual(sgf.parse(')'), [])
  assert.deepEqual(sgf.parse(')(;B[aa])'), [])
})

test('should ignore a value without a property identifier', () => {
  // It used to be added to the last property of the previous node.
  assert.deepEqual(
    getJSON(sgf.parse('(;B[aa];[bb]C[cc])')[0]),
    getJSON({
      data: {B: ['aa']},
      children: [{data: {C: ['cc']}, children: []}],
    }),
  )
})

test('should ignore a property identifier without a value', () => {
  // SGF has no properties without values; `B[]` is a pass, `B` is nothing.
  assert.deepEqual(
    getJSON(sgf.parse('(;B;W[aa]KO;AB)')[0]),
    getJSON({
      data: {},
      children: [{data: {W: ['aa']}, children: [{data: {}, children: []}]}],
    }),
  )

  assert.deepEqual(sgf.parse('(;B[]KO[])')[0].data, {B: [''], KO: ['']})
})

test('should ignore empty variations', () => {
  assert.deepEqual(
    getJSON(sgf.parse('(;B[hh]()(;W[ii])()(;W[hi]C[h]))')[0]),
    getJSON({
      data: {B: ['hh']},
      children: [
        {
          data: {W: ['ii']},
          children: [],
        },
        {
          data: {W: ['hi'], C: ['h']},
          children: [],
        },
      ],
    }),
  )
})

test('should ignore game trees and variations without nodes', () => {
  assert.deepEqual(sgf.parse('('), [])
  assert.deepEqual(sgf.parse('(())'), [])
  assert.equal(sgf.parse('(;B[aa])(').length, 1)
  assert.deepEqual(sgf.parse('a(')[0].children, [])
  assert.deepEqual(sgf.parse('(;B[aa](')[0].children, [])
})

test('should attach variations of a tree without nodes to the parent', () => {
  let [root] = sgf.parse('(;B[aa]((;W[bb])(;W[cc])))')

  assert.deepEqual(
    root.children.map(({data, parentId}) => ({data, parentId})),
    [
      {data: {W: ['bb']}, parentId: root.id},
      {data: {W: ['cc']}, parentId: root.id},
    ],
  )

  let rootNodes = sgf.parse('(((;B[aa])(;B[bb])))')

  assert.deepEqual(
    rootNodes.map(({data, parentId}) => ({data, parentId})),
    [
      {data: {B: ['aa']}, parentId: null},
      {data: {B: ['bb']}, parentId: null},
    ],
  )
})

let languageMap = {
  chinese: '围棋',
  japanese: '囲碁',
  korean: '바둑',
}

for (let language in languageMap) {
  test('should be able to decode non-UTF-8 text nodes', () => {
    assert.equal(
      sgf.parseFile(path.resolve(__dirname, `sgf/${language}.sgf`))[0]
        .children[0].children[0].data.C[0],
      `${languageMap[language]} is fun`,
    )
  })
}

test('should be able to go back and re-parse attributes set before CA', () => {
  let gameTrees = sgf.parseFile(path.resolve(__dirname, 'sgf/chinese.sgf'))

  assert.equal(gameTrees[0].data.PW[0], '柯洁')
  assert.equal(gameTrees[0].data.PB[0], '古力')
})

test('should ignore unknown encodings', () => {
  assert.notEqual(
    sgf.parseFile(path.resolve(__dirname, 'sgf/japanese_bad.sgf'))[0]
      .children[0].children[0].data.C[0],
    `${languageMap['japanese']} is fun`,
  )
})

test('should ignore BOM markers', () => {
  assert.doesNotThrow(() => {
    sgf.parseFile(path.resolve(__dirname, 'sgf/utf8bom.sgf'))
  })
})

test('should parse a UTF-16 LE file correctly', () => {
  assert.doesNotThrow(() => {
    sgf.parseFile(path.resolve(__dirname, 'sgf/utf16le.sgf'))
  })
})

test('should detect encoding automatically', () => {
  assert.ok(
    sgf
      .parseFile(path.resolve(__dirname, 'sgf/no-ca.sgf'))[0]
      .data.C[0].startsWith('【第三型】'),
  )
})
