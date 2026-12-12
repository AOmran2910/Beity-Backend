const { db } = require('../db');

const createBooking = async (req, res) => {
    const { listingId, checkIn, checkOut, guests } = req.body;
    const id = Number(listingId);
    const guestCount = Number(guests);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid home ID"
        });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(checkIn) || !dateRegex.test(checkOut)) {
        return res.status(400).json({
            message: "Dates must be in YYYY-MM-DD format"
        });
    }

    if (!Number.isSafeInteger(guestCount) || guestCount < 1) {
        return res.status(400).json({
            message: "Guests must be at least 1"
        });
    }

    try {
        const dateQuery = "SELECT DATEDIFF(?, ?) AS NIGHTS, DATEDIFF(?, CURDATE()) AS DAYS_AWAY";
        const [dates] = await db.query(dateQuery, [checkOut, checkIn, checkIn]);
        const nights = dates[0].NIGHTS;

        if (nights === null || dates[0].DAYS_AWAY === null) {
            return res.status(400).json({
                message: "Invalid dates"
            });
        }

        if (dates[0].DAYS_AWAY < 0) {
            return res.status(400).json({
                message: "Check-in cannot be in the past"
            });
        }

        if (nights < 1) {
            return res.status(400).json({
                message: "Check-out must be after check-in"
            });
        }

        if (nights > 30) {
            return res.status(400).json({
                message: "A stay cannot be more than 30 nights"
            });
        }

        const listingQuery = "SELECT * FROM LISTINGS WHERE ID = ? AND STATUS = 'approved'";
        const [listings] = await db.query(listingQuery, [id]);

        if (listings.length === 0) {
            return res.status(404).json({
                message: "Home not found"
            });
        }

        const listing = listings[0];

        if (listing.HOST_ID === req.user.id) {
            return res.status(400).json({
                message: "You cannot book your own home"
            });
        }

        if (guestCount > listing.MAX_GUESTS) {
            return res.status(400).json({
                message: `This home allows up to ${listing.MAX_GUESTS} guests`
            });
        }

        const clashQuery = `SELECT ID FROM BOOKINGS
            WHERE LISTING_ID = ? AND STATUS IN ('pending', 'confirmed')
            AND CHECK_IN < ? AND CHECK_OUT > ?`;
        const [clashes] = await db.query(clashQuery, [id, checkOut, checkIn]);

        if (clashes.length > 0) {
            return res.status(409).json({
                message: "These dates are already booked"
            });
        }

        const totalPrice = nights * listing.PRICE_PER_NIGHT;

        const query = `INSERT INTO BOOKINGS
            (LISTING_ID, GUEST_ID, CHECK_IN, CHECK_OUT, GUESTS, TOTAL_PRICE)
            VALUES (?, ?, ?, ?, ?, ?)`;
        const [result] = await db.query(query, [id, req.user.id, checkIn, checkOut, guestCount, totalPrice]);

        return res.status(201).json({
            message: "Booking request sent to the host",
            data: {
                id: result.insertId,
                status: "pending",
                nights: nights,
                totalPrice: totalPrice
            }
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveMyBookings = async (req, res) => {
    try {
        const query = `SELECT BOOKINGS.*, LISTINGS.TITLE, LISTINGS.LOCATION
            FROM BOOKINGS
            INNER JOIN LISTINGS ON BOOKINGS.LISTING_ID = LISTINGS.ID
            WHERE BOOKINGS.GUEST_ID = ?`;
        const [bookings] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: bookings.length,
            data: bookings
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const cancelBooking = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid booking ID"
        });
    }

    try {
        const query = `UPDATE BOOKINGS SET STATUS = 'cancelled'
            WHERE ID = ? AND GUEST_ID = ?
            AND STATUS IN ('pending', 'confirmed') AND CHECK_IN > CURDATE()`;
        const [result] = await db.query(query, [id, req.user.id]);

        if (result.affectedRows === 0) {
            return res.status(400).json({
                message: "This booking cannot be cancelled"
            });
        }

        return res.status(200).json({
            message: "Booking cancelled"
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveHostRequests = async (req, res) => {
    try {
        const query = `SELECT BOOKINGS.*, LISTINGS.TITLE, USERS.USERNAME AS GUEST_NAME
            FROM BOOKINGS
            INNER JOIN LISTINGS ON BOOKINGS.LISTING_ID = LISTINGS.ID
            INNER JOIN USERS ON BOOKINGS.GUEST_ID = USERS.ID
            WHERE LISTINGS.HOST_ID = ?`;
        const [bookings] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: bookings.length,
            data: bookings
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const respondToBooking = async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid booking ID"
        });
    }

    if (status !== 'confirmed' && status !== 'declined') {
        return res.status(400).json({
            message: "Status must be confirmed or declined"
        });
    }

    try {
        const selectQuery = `SELECT BOOKINGS.STATUS FROM BOOKINGS
            INNER JOIN LISTINGS ON BOOKINGS.LISTING_ID = LISTINGS.ID
            WHERE BOOKINGS.ID = ? AND LISTINGS.HOST_ID = ?`;
        const [bookings] = await db.query(selectQuery, [id, req.user.id]);

        if (bookings.length === 0) {
            return res.status(404).json({
                message: "Booking not found"
            });
        }

        if (bookings[0].STATUS !== 'pending') {
            return res.status(400).json({
                message: "Only pending requests can be answered"
            });
        }

        const query = "UPDATE BOOKINGS SET STATUS = ? WHERE ID = ?";
        await db.query(query, [status, id]);

        return res.status(200).json({
            message: `Booking ${status}`
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    createBooking,
    retrieveMyBookings,
    cancelBooking,
    retrieveHostRequests,
    respondToBooking
};
