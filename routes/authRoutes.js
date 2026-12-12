const express = require('express');
const {
    registerUser,
    loginUser,
    logoutUser,
    getMe
} = require('../controllers/authController');

const { verifyToken } = require('../middlewares/authMiddlewares');

const authRouter = express.Router();

authRouter.post('/register', registerUser);
authRouter.post('/login', loginUser);
authRouter.post('/logout', verifyToken, logoutUser);
authRouter.get('/me', verifyToken, getMe);

module.exports = authRouter;
