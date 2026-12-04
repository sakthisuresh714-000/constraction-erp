module.exports = require('../utils/makeRouter')('stock', require('../controllers/stockController'), { skip: ['update', 'remove'] });
