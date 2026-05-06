COMP2406A Assignment 4 - Weekend Movie Planner

Name: Natalia Fomenko
Course: COMP2406A
Date: 2026-04-08

========================================
OVERVIEW
========================================

This app allows users to order movies from different streaming services.
It uses Express, Pug, MongoDB, express-session, and connect-mongo
for user authentication, registration, session support, profile management,
order history, user privacy, and admin tools.

========================================
HOW TO RUN
========================================

1. Open Command Prompt in the project folder.

2. Install dependencies:

   npm install

   If needed, you may also use:

   npm install express pug express-session mongodb@4 connect-mongo@4

3. Start MongoDB in a separate Command Prompt window.

   Example:
   cd C:\Program Files\MongoDB\Server\8.2\bin
   mongod --dbpath=C:\data\db

   Adjust the path if MongoDB is installed elsewhere.

4. Initialize the database from the same folder as server.js:

   node initializeDatabase.js

5. Start the server:

   node server.js

6. Open the application in your browser:

   http://localhost:3000

Note:
- MongoDB must be running before the server starts.
- Run node initializeDatabase.js before testing.
- node_modules is not included in the submission zip.

----------------------------------------
LOGIN INFORMATION
----------------------------------------

Admin Account:
Username: admin
Password: admin

Regular User Example:
Username: Jen
Password: Jen

All initialized users have password equal to username.

New users can register from the Login page.

========================================
QUICK TEST CHECKLIST
========================================

1. Open http://localhost:3000
2. Confirm logged-out navigation shows Home and Login
3. Log in as admin/admin
4. Confirm admin can access Services, Users, and Profile
5. Test service management features
6. Test user deletion from the Users page
7. Log out and log in as a regular user such as Jen/Jen
8. Place an order from Order Form
9. Confirm the order appears in Profile order history
10. Open Statistics and confirm data updates
11. Test authorization by manually trying protected routes

========================================
DESIGN DECISIONS
========================================

Profile access design decision (per instructor email):
- Non-admin users can access only their own profile.
- Admin users can access and edit non-private user profiles.
- Admin users cannot access private user profiles.

========================================
AI DISCLOSURE
========================================

AI assistance (ChatGPT) was used for:
- debugging assistance
- explanation of errors
- CSS formatting and style suggestions

I made the final design decisions and implemented the code.

========================================
END OF FILE
========================================