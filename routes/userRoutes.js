const express = require('express');
const {
  retrieveAllUsers,
  createUser,
  retrieveAuthLogs,
  retrieveUserById,
  updateUserById,
  deleteUserById
} = require('../controllers/userController');

const { verifyAdmin } = require('../middlewares/authMiddlewares');

const userRouter = express.Router();

userRouter.use(verifyAdmin);

userRouter.get('/', retrieveAllUsers);
userRouter.post('/', createUser);
userRouter.get('/logs', retrieveAuthLogs);
userRouter.get('/:id', retrieveUserById);
userRouter.put('/:id', updateUserById);
userRouter.delete('/:id', deleteUserById);

module.exports = userRouter;
