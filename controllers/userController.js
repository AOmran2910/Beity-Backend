const { db } = require('../db');
const bcrypt = require('bcrypt');
const {
    sanitizeInput,
    validateRequired,
    validateEmail,
    validatePassword
} = require('../utils/validators');

const roles = ['guest', 'host', 'admin'];

const retrieveAllUsers = async (req, res) => {
    try {
        const query = "SELECT ID, USERNAME, EMAIL, ROLE FROM USERS";
        const [users] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: users.length,
            data: users
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const createUser = async (req, res) => {
    const { username, email, password, role } = req.body;

    const requiredError = validateRequired(
        { username, email, password, role },
        ['username', 'email', 'password', 'role']
    );

    if (requiredError) {
        return res.status(400).json({
            message: requiredError
        });
    }

    if (!roles.includes(role)) {
        return res.status(400).json({
            message: "Role must be guest, host or admin"
        });
    }

    const cleanUsername = username.trim();
    const cleanEmail = sanitizeInput(email);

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
        const [result] = await db.query(query, [cleanUsername, cleanEmail, hashedPassword, role]);

        return res.status(201).json({
            message: "User created successfully",
            data: {
                id: result.insertId,
                username: cleanUsername,
                email: cleanEmail,
                role: role
            }
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveUserById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    try {
        const query = `SELECT ID, USERNAME, EMAIL, ROLE FROM USERS WHERE ID = ?`;
        const [users] = await db.query(query, [id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            status: "success",
            data: users[0]
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const updateUserById = async (req, res) => {
    const id = Number(req.params.id);
    const { role } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    if (!roles.includes(role)) {
        return res.status(400).json({
            message: "Role must be guest, host or admin"
        });
    }

    try {
        const query = `UPDATE USERS SET ROLE = ? WHERE ID = ?`;
        const [result] = await db.query(query, [role, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "User role updated"
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const deleteUserById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    if (id === req.user.id) {
        return res.status(400).json({
            message: "You cannot delete your own account"
        });
    }

    try {
        const query = `DELETE FROM USERS WHERE ID = ?`;
        const [result] = await db.query(query, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "User deleted successfully"
        });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: "This user has homes or bookings and cannot be deleted"
            });
        }

        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveAuthLogs = async (req, res) => {
    try {
        const query = "SELECT * FROM AUTH_LOGS";
        const [logs] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: logs.length,
            data: logs
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    retrieveAllUsers,
    createUser,
    retrieveUserById,
    updateUserById,
    deleteUserById,
    retrieveAuthLogs
};
