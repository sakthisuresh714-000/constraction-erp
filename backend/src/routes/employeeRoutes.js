const c = require('../controllers/employeeController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('employees', c);

router.get('/:id/overview', authorize('employees', 'r'), c.overview);

module.exports = router;
