const jwt = require('jsonwebtoken');
const { User } = require('./models');
const prod = process.env.NODE_ENV === 'production';
if (prod && !process.env.JWT_SECRET) throw new Error('JWT_SECRET is required in production');
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';

const sign = (res, user) => {
  const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('tf_token', token, { httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 7 * 864e5 });
};
const auth = async (req, res, next) => {
  try {
    const { id } = jwt.verify(req.cookies.tf_token, JWT_SECRET);
    const u = await User.findById(id);
    if (!u) throw new Error('no user');
    req.user = u; next();
  } catch { res.status(401).json({ error: 'Please log in to continue' }); }
};
module.exports = { JWT_SECRET, sign, auth };
