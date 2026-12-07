const router = require('express').Router();
const c = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const createRateLimiter = require('../middleware/rateLimit');

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many login attempts. Please try again in 15 minutes.',
});

const passwordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many password change attempts. Please try again later.',
});

router.post('/login', loginLimiter, c.login);
router.get('/me', protect, c.me);
router.put('/change-password', protect, passwordLimiter, c.changePassword);
module.exports = router;
