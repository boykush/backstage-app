'use strict';

// techdocs-node checks responses with `instanceof NotFound`; nothing here ever returns one.
class NotFound {}

module.exports = { NotFound };
