# Beity Backend

Beity is a booking website for licensed holiday homes in Egypt. Guests can search for homes, check if their dates are free and send a booking request. Hosts add their homes with a tourism licence number and accept or decline booking requests. An admin checks the licence number of every home before guests can see it, manages the users and reads the security log.

This is the backend (the API). It is built with Node.js, Express and MySQL on top of the lab project web-backend-base. It sends and receives JSON, keeps the login in a secure cookie and saves every sign up, log in and log out in a security log.

## 3rd party packages

All packages come from web-backend-base with the same versions:

- express 5.3.0 - creates the server and the routes
- mysql2 3.24.6 - connects Node.js to MySQL
- bcrypt 6.0.0 - hashes the passwords
- jsonwebtoken 9.0.3 - creates and checks the login token (JWT)
- cookie-parser 1.4.7 - reads the cookies that the browser sends
- cors 2.8.6 - lets only the frontend call the API with cookies
- express-rate-limit 8.7.4 - limits how many requests one IP can send
- dotenv 18.0.9 - reads the settings from the .env file

## How to run

1. Install Node.js and MySQL 8.
2. In MySQL Workbench run: `CREATE DATABASE beity;`
3. Copy `.env.example` to `.env` and fill in your MySQL user, password and a long JWT secret.
4. Run `npm install`
5. Run `node server.js`. The tables are created and the API runs on http://127.0.0.1:5000
6. Sign up on the website with `admin@beity.test` (or send request 0.1 in Postman), then run this in MySQL:
   `UPDATE USERS SET ROLE = 'admin' WHERE EMAIL = 'admin@beity.test';`
7. Log in as the admin and add a host from the Admin Panel.

## Postman

Import `Beity.postman_collection.json` into Postman. Send request 0.1 once, make that account an admin (step 6), then run folders 1 to 5 in order with the Collection Runner. The booking requests use dates in September 2027.
