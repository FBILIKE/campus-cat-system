const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const authMiddleware = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');

        if (!token) {
            throw new Error();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'campus-cat-system-secret-key');
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE id = ? AND status = ?',
            [decoded.userId, 'active']
        );

        if (users.length === 0) {
            throw new Error();
        }

        req.user = users[0];
        req.token = token;
        next();
    } catch (error) {
        res.status(401).json({
            code: 401,
            message: '请先登录'
        });
    }
};

module.exports = { authMiddleware };