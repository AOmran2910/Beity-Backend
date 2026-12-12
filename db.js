const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
dotenv.config();

const db = mysql.createPool({
    host: "localhost",
    port: 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

const createUserTable = `CREATE TABLE IF NOT EXISTS USERS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        USERNAME VARCHAR(255) NOT NULL,
        EMAIL VARCHAR(255) UNIQUE NOT NULL,
        PASSWORD VARCHAR(255) NOT NULL,
        ROLE ENUM('guest', 'host', 'admin') NOT NULL DEFAULT 'guest'
)`;

const createListingTable = `CREATE TABLE IF NOT EXISTS LISTINGS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        HOST_ID INT NOT NULL,
        TITLE VARCHAR(120) NOT NULL,
        LOCATION VARCHAR(100) NOT NULL,
        DESCRIPTION TEXT NOT NULL,
        MAX_GUESTS INT NOT NULL CHECK (MAX_GUESTS BETWEEN 1 AND 20),
        BEDROOMS INT NOT NULL CHECK (BEDROOMS BETWEEN 0 AND 20),
        PRICE_PER_NIGHT INT NOT NULL CHECK (PRICE_PER_NIGHT > 0),
        LICENSE_NUMBER VARCHAR(30) UNIQUE NOT NULL,
        STATUS ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        FOREIGN KEY (HOST_ID) REFERENCES USERS(ID)
)`;

const createBookingTable = `CREATE TABLE IF NOT EXISTS BOOKINGS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        LISTING_ID INT NOT NULL,
        GUEST_ID INT NOT NULL,
        CHECK_IN VARCHAR(10) NOT NULL,
        CHECK_OUT VARCHAR(10) NOT NULL,
        GUESTS INT NOT NULL CHECK (GUESTS >= 1),
        TOTAL_PRICE INT NOT NULL CHECK (TOTAL_PRICE > 0),
        STATUS ENUM('pending', 'confirmed', 'declined', 'cancelled') NOT NULL DEFAULT 'pending',
        FOREIGN KEY (LISTING_ID) REFERENCES LISTINGS(ID),
        FOREIGN KEY (GUEST_ID) REFERENCES USERS(ID),
        CHECK (CHECK_OUT > CHECK_IN)
)`;

const createAuthLogTable = `CREATE TABLE IF NOT EXISTS AUTH_LOGS (
        ID INT AUTO_INCREMENT PRIMARY KEY,
        EVENT VARCHAR(50) NOT NULL,
        USER_ID INT NULL,
        EMAIL VARCHAR(255) NULL,
        IP_ADDRESS VARCHAR(45) NOT NULL,
        CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
)`;

module.exports = {
    db,
    createUserTable,
    createListingTable,
    createBookingTable,
    createAuthLogTable
}
