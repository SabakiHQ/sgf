const {test} = require('node:test')
const assert = require('node:assert/strict')
const {parse, stringify} = require('..')

let gametrees = [
  {
    data: {B: ['aa'], SZ: ['19']},
    children: [
      {
        data: {AB: ['cc', 'dd:ee']},
        children: [],
      },
    ],
  },
  {
    data: {CP: ['Copyright']},
    children: [
      {
        data: {B: ['ab']},
        children: [],
      },
      {
        data: {W: ['ac']},
        children: [],
      },
    ],
  },
]

test('should stringify single game tree with parenthesis', () => {
  assert.equal(
    stringify(gametrees.slice(0, 1)),
    '(\n  ;B[aa]SZ[19]\n  ;AB[cc][dd:ee]\n)\n',
  )
})

test('should stringify multiple game trees with correct indentation', () => {
  assert.equal(
    stringify(gametrees),
    '(\n  ;B[aa]SZ[19]\n  ;AB[cc][dd:ee]\n)(\n  ;CP[Copyright]\n  (\n    ;B[ab]\n  )(\n    ;W[ac]\n  )\n)\n',
  )
})

test('should respect line break option', () => {
  assert.equal(
    stringify(gametrees, {linebreak: ''}),
    '(;B[aa]SZ[19];AB[cc][dd:ee])(;CP[Copyright](;B[ab])(;W[ac]))',
  )
})

test('should ignore mixed case node properties', () => {
  assert.equal(
    stringify({
      data: {B: ['ab'], board: 'should ignore'},
      children: [],
    }),
    ';B[ab]\n',
  )
})

test('should escape property values', () => {
  let node = {data: {C: ['a]b\\c', '[d]']}, children: []}

  assert.equal(stringify(node), ';C[a\\]b\\\\c][[d\\]]\n')
  assert.deepEqual(parse(stringify([node]))[0].data, node.data)
})

test('should respect indent option', () => {
  assert.equal(
    stringify(gametrees, {indent: '\t'}),
    '(\n\t;B[aa]SZ[19]\n\t;AB[cc][dd:ee]\n)(\n\t;CP[Copyright]\n\t(\n\t\t;B[ab]\n\t)(\n\t\t;W[ac]\n\t)\n)\n',
  )

  assert.equal(
    stringify(gametrees, {indent: ''}),
    '(\n;B[aa]SZ[19]\n;AB[cc][dd:ee]\n)(\n;CP[Copyright]\n(\n;B[ab]\n)(\n;W[ac]\n)\n)\n',
  )

  assert.equal(
    stringify(gametrees[1], {indent: ' '}),
    ';CP[Copyright]\n(\n ;B[ab]\n)(\n ;W[ac]\n)\n',
  )
})

test('should stringify long games without variations', () => {
  // One stack frame per node used to overflow at a few thousand moves.
  let root = {data: {GM: ['1']}, children: []}
  let node = root

  for (let i = 0; i < 50000; i++) {
    let child = {data: {[i % 2 === 0 ? 'B' : 'W']: ['aa']}, children: []}

    node.children.push(child)
    node = child
  }

  let output = stringify([root], {linebreak: ''})

  assert.equal(output.length, '(;GM[1]'.length + 50000 * ';B[aa]'.length + 1)
  assert.ok(output.startsWith('(;GM[1];B[aa];W[aa];B[aa]'))
  assert.ok(output.endsWith(';W[aa])'))
})
