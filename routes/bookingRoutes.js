const express = require('express');
const {
    createBooking,
    retrieveMyBookings,
    retrieveHostRequests,
    cancelBooking,
    respondToBooking
} = require('../controllers/bookingController');

const { verifyToken, verifyHost } = require('../middlewares/authMiddlewares');

const bookingRouter = express.Router();

bookingRouter.post('/', verifyToken, createBooking);
bookingRouter.get('/', verifyToken, retrieveMyBookings);
bookingRouter.get('/requests', verifyHost, retrieveHostRequests);
bookingRouter.patch('/:id/cancel', verifyToken, cancelBooking);
bookingRouter.patch('/:id/respond', verifyHost, respondToBooking);

module.exports = bookingRouter;
