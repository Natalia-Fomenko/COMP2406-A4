const express = require("express");
const router = express.Router();

const { requireLogin, requireLoggedOut, privacyToBool } = require("../auth");

// Render the login page.
router.get("/login", requireLoggedOut, (req, res) => {
    res.render("login", { 
		error: null, 
		page: "login",
		pageTitle: "Weekend Movie Planner - Login"
	});
});

// Authenticate the user and start a session.
router.post("/login", requireLoggedOut, async (req, res) => {
    const db = req.app.locals.db;
    const { username, password } = req.body;
    const user = await db.collection("users").findOne({ username });

    if (!user || user.password !== password) {
        return res.render("login", {
            error: "Invalid credentials",
            page: "login",
			pageTitle: "Weekend Movie Planner - Login"
        });
    }

    req.session.user = {
        _id: user._id.toString(),
        username: user.username,
        admin: user.admin,
        privacy: user.privacy
    };
    res.redirect("/");
});

// Render the registration page.
router.get("/register", requireLoggedOut, (req, res) => {
    res.render("register", { 
		error: null, 
		page: "login",
		pageTitle: "Weekend Movie Planner - Register"
	});
});

// Creates a new user account if the form is valid and the username is not taken.
router.post("/register", requireLoggedOut, async (req, res) => {
    const db = req.app.locals.db;
    const { username, password, confirmPassword, privacy } = req.body;

    if (!username || !password || !confirmPassword) {
        return res.render("register", {
            error: "All fields are required",
            page: "login",
			pageTitle: "Weekend Movie Planner - Register"
        });
    }

    if (password !== confirmPassword) {
        return res.render("register", {
            error: "Passwords do not match",
            page: "login",
			pageTitle: "Weekend Movie Planner - Register"
        });
    }
    
    const existingUser = await db.collection("users").findOne({ username });
    if (existingUser) {
        return res.render("register", {
            error: "Username already exists",
            page: "login",
			pageTitle: "Weekend Movie Planner - Register"
        });
    }

    const newUser = {
        username,
        password,
        privacy: privacyToBool(privacy),
        admin: false
    };

    const result = await db.collection("users").insertOne(newUser);
    newUser._id = result.insertedId;

    req.session.user = {
        _id: newUser._id.toString(),
        username: newUser.username,
        admin: newUser.admin,
        privacy: newUser.privacy
    };
    res.redirect("/");
});

// End the current session and return to the home page.
router.get("/logout", requireLogin, (req, res) => {
    req.session.destroy(() => res.redirect("/"));
});

module.exports = router;