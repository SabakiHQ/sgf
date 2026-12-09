const {test} = require('node:test')
const assert = require('node:assert/strict')
const {stringify} = require('..')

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
