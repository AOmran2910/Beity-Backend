const { db } = require('../db');
const { validateRequired } = require('../utils/validators');

const retrieveAllListings = async (req, res) => {
    const location = req.query.location;

    try {
        let query = "SELECT * FROM LISTINGS WHERE STATUS = 'approved'";
        let values = [];

        if (location) {
            query = "SELECT * FROM LISTINGS WHERE STATUS = 'approved' AND LOCATION = ?";
            values = [location];
        }

        const [listings] = await db.query(query, values);

        return res.status(200).json({
            status: "success",
            results: listings.length,
            data: listings
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveListingById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid home ID"
        });
    }

    try {
        const query = `SELECT LISTINGS.*, USERS.USERNAME AS HOST_NAME
            FROM LISTINGS
            INNER JOIN USERS ON LISTINGS.HOST_ID = USERS.ID
            WHERE LISTINGS.ID = ? AND LISTINGS.STATUS = 'approved'`;
        const [listings] = await db.query(query, [id]);

        if (listings.length === 0) {
            return res.status(404).json({
                message: "Home not found"
            });
        }

        res.cookie('lastViewedListing', String(id), {
            maxAge: 24 * 60 * 60 * 1000,
            httpOnly: true,
            secure: false,
            sameSite: 'lax'
        });

        return res.status(200).json({
            data: listings[0]
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const getLastViewedListing = async (req, res) => {
    const id = Number(req.cookies.lastViewedListing);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(404).json({
            message: "No last viewed home"
        });
    }

    try {
        const query = `SELECT LISTINGS.*, USERS.USERNAME AS HOST_NAME
            FROM LISTINGS
            INNER JOIN USERS ON LISTINGS.HOST_ID = USERS.ID
            WHERE LISTINGS.ID = ? AND LISTINGS.STATUS = 'approved'`;
        const [listings] = await db.query(query, [id]);

        if (listings.length === 0) {
            return res.status(404).json({
                message: "Home not found"
            });
        }

        return res.status(200).json({
            data: listings[0]
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const checkAvailability = async (req, res) => {
    const id = Number(req.params.id);
    const { checkIn, checkOut } = req.query;
    const guests = Number(req.query.guests);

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

    if (!Number.isSafeInteger(guests) || guests < 1) {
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

        const query = "SELECT * FROM LISTINGS WHERE ID = ? AND STATUS = 'approved'";
        const [listings] = await db.query(query, [id]);

        if (listings.length === 0) {
            return res.status(404).json({
                message: "Home not found"
            });
        }

        const listing = listings[0];

        if (guests > listing.MAX_GUESTS) {
            return res.status(400).json({
                message: `This home allows up to ${listing.MAX_GUESTS} guests`
            });
        }

        const clashQuery = `SELECT ID FROM BOOKINGS
            WHERE LISTING_ID = ? AND STATUS IN ('pending', 'confirmed')
            AND CHECK_IN < ? AND CHECK_OUT > ?`;
        const [clashes] = await db.query(clashQuery, [id, checkOut, checkIn]);

        if (clashes.length > 0) {
            return res.status(200).json({
                available: false,
                message: "Sorry, these dates are already booked."
            });
        }

        return res.status(200).json({
            available: true,
            nights: nights,
            pricePerNight: listing.PRICE_PER_NIGHT,
            totalPrice: nights * listing.PRICE_PER_NIGHT
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const createListing = async (req, res) => {
    const { title, location, description, maxGuests, bedrooms, pricePerNight, licenseNumber } = req.body;

    const requiredError = validateRequired(
        { title, location, description, licenseNumber },
        ['title', 'location', 'description', 'licenseNumber']
    );

    if (requiredError) {
        return res.status(400).json({
            message: requiredError
        });
    }

    const guests = Number(maxGuests);
    const rooms = Number(bedrooms);
    const price = Number(pricePerNight);

    if (title.trim().length < 5) {
        return res.status(400).json({
            message: "Title must be at least 5 characters"
        });
    }

    if (!Number.isSafeInteger(guests) || guests < 1 || guests > 20) {
        return res.status(400).json({
            message: "Max guests must be a number from 1 to 20"
        });
    }

    if (!Number.isSafeInteger(rooms) || rooms < 0 || rooms > 20) {
        return res.status(400).json({
            message: "Bedrooms must be a number from 0 to 20"
        });
    }

    if (!Number.isSafeInteger(price) || price < 1) {
        return res.status(400).json({
            message: "Price per night must be a whole number above 0"
        });
    }

    const licenseRegex = /^[A-Za-z0-9-]{5,30}$/;
    if (!licenseRegex.test(licenseNumber.trim())) {
        return res.status(400).json({
            message: "Licence number must be 5 to 30 letters, numbers or dashes"
        });
    }

    try {
        const query = `INSERT INTO LISTINGS
            (HOST_ID, TITLE, LOCATION, DESCRIPTION,
            MAX_GUESTS, BEDROOMS, PRICE_PER_NIGHT, LICENSE_NUMBER)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await db.query(query, [
            req.user.id,
            title.trim(),
            location.trim(),
            description.trim(),
            guests,
            rooms,
            price,
            licenseNumber.trim()
        ]);

        return res.status(201).json({
            message: "Home sent for review",
            data: {
                id: result.insertId,
                status: "pending"
            }
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: "This licence number is already used by another home"
            });
        }

        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrieveMyListings = async (req, res) => {
    try {
        const query = "SELECT * FROM LISTINGS WHERE HOST_ID = ?";
        const [listings] = await db.query(query, [req.user.id]);

        return res.status(200).json({
            status: "success",
            results: listings.length,
            data: listings
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const deleteListing = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid home ID"
        });
    }

    try {
        const query = "DELETE FROM LISTINGS WHERE ID = ? AND HOST_ID = ?";
        const [result] = await db.query(query, [id, req.user.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Home not found"
            });
        }

        return res.status(200).json({
            message: "Home deleted successfully"
        });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                message: "This home has bookings and cannot be deleted"
            });
        }

        return res.status(500).json({
            message: "Database error"
        });
    }
};

const retrievePendingListings = async (req, res) => {
    try {
        const query = `SELECT LISTINGS.*, USERS.USERNAME AS HOST_NAME, USERS.EMAIL AS HOST_EMAIL
            FROM LISTINGS
            INNER JOIN USERS ON LISTINGS.HOST_ID = USERS.ID
            WHERE LISTINGS.STATUS = 'pending'`;
        const [listings] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: listings.length,
            data: listings
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const reviewListing = async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid home ID"
        });
    }

    if (status !== 'approved' && status !== 'rejected') {
        return res.status(400).json({
            message: "Status must be approved or rejected"
        });
    }

    try {
        const query = "UPDATE LISTINGS SET STATUS = ? WHERE ID = ?";
        const [result] = await db.query(query, [status, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Home not found"
            });
        }

        return res.status(200).json({
            message: `Home ${status}`
        });
    } catch (error) {
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    retrieveAllListings,
    retrieveListingById,
    getLastViewedListing,
    checkAvailability,
    createListing,
    retrieveMyListings,
    deleteListing,
    retrievePendingListings,
    reviewListing
};
