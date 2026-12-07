const c = require('../controllers/projectController');
const { authorize } = require('../middleware/auth');
const router = require('../utils/makeRouter')('projects', c);

router.get('/:id/overview', authorize('projects', 'r'), c.overview);
router.put('/:id/milestones', authorize('projects', 'u'), c.updateMilestones);
router.put('/:id/team', authorize('projects', 'u'), c.updateTeam);

module.exports = router;
