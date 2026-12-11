# Real game records, by encoding

Excerpts of game records collected from public sources, one directory per
encoding. They are what `tests/encoding.test.js` measures encoding detection
against: a file has to parse the same with and without the encoding of its
directory given.

An excerpt is the root node of a record plus the short property values elsewhere
in it that contain non-ASCII text, byte for byte. The moves and long comments
are left out, so what remains is what a record's header says: names, events,
places, results.

Sources: Fox server records (from a public collection on GitHub, where most of
them went through windows-1252 and back), Cyberoro, Sina, flygo.net, the
Guanzipu problem collection, the Dragon Go Server, the Go Teaching Ladder, OGS,
igo-kifu.com, Kogo's Joseki Dictionary, files attached to Sabaki issues, a few
SGF collections on GitHub, and attachments from the Life In 19x19 forum (of
those only the header values with non-ASCII text, and of a player's name only
the words that have such letters).

A file is filed under the encoding its text is in, also when it declares another
one in `CA`; several do.

To add a record, put its excerpt, or the whole file if it's small, into the
directory named after the encoding it is really in (an encoding name iconv-lite
knows). If detection gets it wrong, that's worth fixing; the list of misread
files in the test is for the cases that can't be told apart yet.
