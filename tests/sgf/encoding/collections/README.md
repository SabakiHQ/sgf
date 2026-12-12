# Real collections

Files with more than one game, or more than one `CA`, as found in the wild. Like
the records in `../real`, they are cut down to what the root node of each game
says about it: no positions, moves or comments.

- `gome-various.sgf`: the 81 problems and games in
  `alternative content/various.sgf` of the Gome app (github.com/gbin/Gome),
  written by CGoban, Jago, GOWrite, Many Faces of Go, Hibiscus, SmartGo,
  goproblems.com and others. 19 of them declare UTF-8, the others nothing.
- `pgd-two-declarations.sgf`: a record from github.com/wangjinzhuo/pgd that
  declares `CA[UTF-8]` and `CA[gb2312]` in the same node.

A collection whose games declare different charsets has not turned up anywhere.
`tests/encoding.test.js` makes those from the records in `../real`.
