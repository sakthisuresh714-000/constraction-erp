const express = require('express');
const { protect, authorize } = require('../middleware/auth');

/**
 * Builds a standard REST router for a module and wires RBAC on every route.
 * options.skip = ['update','remove'] to disable endpoints (e.g. immutable ledgers)
 */
module.exports = (moduleKey, c, options = {}) => {
  const skip = options.skip || [];
  const router = express.Router();
  router.use(protect, (req, res, next) => { req.notificationModule = moduleKey; next(); });

  const root = router.route('/');
  root.get(authorize(moduleKey, 'r'), c.list);
  if (!skip.includes('create')) root.post(authorize(moduleKey, 'c'), c.create);

  const one = router.route('/:id');
  one.get(authorize(moduleKey, 'r'), c.getOne);
  if (!skip.includes('update')) one.put(authorize(moduleKey, 'u'), c.update);
  if (!skip.includes('remove')) one.delete(authorize(moduleKey, 'd'), c.remove);
  return router;
};
