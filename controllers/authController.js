const bcrypt = require('bcrypt');
const { db } = require('../db');
const {
    sanitizeInput,
    validateRequired,
    validateEmail,
    validatePassword
} = require('../utils/validators');
const signToken = require('../utils/signToken');

const logAuthEvent = async (event, userId, email, ip) => {
    try {
        const query = `INSERT INTO AUTH_LOGS (EVENT, USER_ID, EMAIL, IP_ADDRESS) VALUES (?, ?, ?, ?)`;
        await db.query(query, [event, userId, email, ip]);
        console.log(event, email, ip);
    } catch (error) {
        console.log('Could not save the security log');
    }
};

const registerUser = async (req, res) => {
    const { username, email, password } = req.body;

    const requiredError = validateRequired(
        { username, email, password },
        ['username', 'email', 'password']
    );

    if (requiredError) {
        return res.status(400).json({
            message: requiredError
        });
    }

    const cleanUsername = username.trim();
    const cleanEmail = sanitizeInput(email);

    if (cleanUsername.length < 2) {
        return res.status(400).json({
            message: 'Name must be at least 2 characters'
        });
    }

    const emailError = validateEmail(cleanEmail);

    if (emailError) {
        return res.status(400).json({
            message: emailError
        });
    }

    const passwordError = validatePassword(password);

    if (passwordError) {
        return res.status(400).json({
            message: passwordError
        });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 12);

        const query = `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE) VALUES (?, ?, ?, ?)`;
        const [result] = await db.query(query, [cleanUsername, cleanEmail, hashedPassword, 'guest']);

        const token = signToken(result.insertId, 'guest');

        res.cookie('jwt', token, {
            httpOnly: true,
            secure: false,
            sameSite: 'strict',
            maxAge: 60 * 60 * 1000
        });

        await logAuthEvent('REGISTER_SUCCESS', result.insertId, cleanEmail, req.ip);

        return res.status(201).json({
            message: 'User registered successfully'
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            await logAuthEvent('REGISTER_FAILED', null, cleanEmail, req.ip);
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        return res.status(500).json({
            message: 'Registration error'
        });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;

    const cleanEmail = sanitizeInput(email);

    if (!cleanEmail || !password) {
        return res.status(400).json({
            message: 'Please provide both email and password.'
        });
    }

    try {
        const query = `SELECT * FROM USERS WHERE EMAIL = ?`;
        const [users] = await db.query(query, [cleanEmail]);

        if (users.length === 0) {
            await logAuthEvent('LOGIN_FAILED', null, cleanEmail, req.ip);
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        const user = users[0];

        const isMatch = await bcrypt.compare(password, user.PASSWORD);

        if (!isMatch) {
            await logAuthEvent('LOGIN_FAILED', user.ID, cleanEmail, req.ip);
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        const token = signToken(user.ID, user.ROLE);

        res.cookie('jwt', token, {
            httpOnly: true,
            secure: false,
            sameSite: 'strict',
            maxAge: 60 * 60 * 1000
        });

        await logAuthEvent('LOGIN_SUCCESS', user.ID, cleanEmail, req.ip);

        return res.status(200).json({
            message: 'User logged in successfully',
            user: {
                id: user.ID,
                username: user.USERNAME,
                email: user.EMAIL,
                role: user.ROLE
            }
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Login error'
        });
    }
};

const logoutUser = async (req, res) => {
    res.clearCookie('jwt', {
        httpOnly: true,
        secure: false,
        sameSite: 'strict'
    });

    await logAuthEvent('LOGOUT', req.user.id, null, req.ip);

    return res.status(200).json({
        message: 'User logged out successfully'
    });
};

const getMe = async (req, res) => {
    try {
        const query = `SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ?`;
        const [users] = await db.query(query, [req.user.id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        return res.status(200).json({
            user: users[0]
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getMe
};
