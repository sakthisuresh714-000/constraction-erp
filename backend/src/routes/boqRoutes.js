const c = require('../controllers/boqController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('boq', c);

router.post('/:id/revise', authorize('boq', 'c'), c.revise);
router.get('/budget-comparison/:projectId', authorize('boq', 'r'), c.budgetComparison);

module.exports = router;
