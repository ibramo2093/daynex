// Ensure Vercel NFT traces native/binary dependencies
require('@prisma/client');
require('argon2');

const handler = require('./bundle.cjs').default;
module.exports = handler;
