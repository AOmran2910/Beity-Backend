const express = require('express');
const {
    retrieveAllListings,
    getLastViewedListing,
    retrieveMyListings,
    retrievePendingListings,
    retrieveListingById,
    checkAvailability,
    createListing,
    deleteListing,
    reviewListing
} = require('../controllers/listingController');

const { verifyHost, verifyAdmin } = require('../middlewares/authMiddlewares');

const listingRouter = express.Router();

listingRouter.get('/', retrieveAllListings);
listingRouter.get('/last-viewed', getLastViewedListing);
listingRouter.get('/mine', verifyHost, retrieveMyListings);
listingRouter.get('/pending', verifyAdmin, retrievePendingListings);
listingRouter.get('/:id', retrieveListingById);
listingRouter.get('/:id/availability', checkAvailability);
listingRouter.post('/', verifyHost, createListing);
listingRouter.delete('/:id', verifyHost, deleteListing);
listingRouter.patch('/:id/status', verifyAdmin, reviewListing);

module.exports = listingRouter;
