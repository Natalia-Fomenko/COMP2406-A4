const express = require("express");
const router = express.Router();

const { ObjectId } = require("mongodb");
const { requireLogin, privacyToBool } = require("../auth");

/* ======================
   DB/UTILITY HELPERS
====================== */
/* --- Service Helpers --- */
// Get the basic service data needed to render the order form.
async function getBasicServices(db) {
    return await db.collection("services")
        .find({}, { projection: { _id: 0, id: 1, name: 1, serviceFee: 1, minOrder: 1 } })
        .toArray();
}

/* --- Order Helpers --- */
const TAX_RATE = 0.13;

// Convert the client's submitted movie selections into a trusted order.
// Re-fetch services and movies from MongoDB so prices, fees, and minimum-order
// rules come from the database instead of the browser.
// Return a normalized order object ready to store in the orders collection.
async function buildTrustedOrder(db, rawMovies) {
    const trustedMovies = {};
    const fees = {};

    let movieSubtotal = 0;
    let serviceFeeTotal = 0;

    for (const [serviceIdString, clientMovies] of Object.entries(rawMovies)) {
        const serviceId = Number(serviceIdString);

        if (!Number.isInteger(serviceId)) {
            throw new Error("Invalid service ID");
        }

        const service = await db.collection("services").findOne({ id: serviceId });

        if (!service) {
            throw new Error("Service not found");
        }

        const requestedMovieIds = new Set(
            (clientMovies || [])
                .map(m => Number(m.id))
                .filter(Number.isInteger)
        );

        if (requestedMovieIds.size === 0) {
            continue;
        }

        const validMovies = [];
        for (const movieList of Object.values(service.genres || {})) {
            for (const movie of movieList) {
                if (requestedMovieIds.has(movie.id)) {
                    validMovies.push(movie);
                }
            }
        }

        if (validMovies.length !== requestedMovieIds.size) {
            throw new Error(`Invalid movie selection for ${service.name}`);
        }

        const serviceMovieTotal = validMovies.reduce((sum, movie) => {
            return sum + Number(movie.price || 0);
        }, 0);

        if (serviceMovieTotal < Number(service.minOrder || 0)) {
            throw new Error(`Minimum order not met for ${service.name}`);
        }

        trustedMovies[String(service.id)] = validMovies;
        fees[service.name] = Number(service.serviceFee || 0);

        movieSubtotal += serviceMovieTotal;
        serviceFeeTotal += Number(service.serviceFee || 0);
    }

    if (Object.keys(trustedMovies).length === 0) {
        throw new Error("Order cannot be empty");
    }

    const subtotal = Math.round((movieSubtotal + serviceFeeTotal) * 100) / 100;
    const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
    const total = Math.round((subtotal + tax) * 100) / 100;

    return {
        fees,
        subtotal,
        tax,
        total,
        movies: trustedMovies
    };
}

// Build statistics for all services based on the current orders collection.
async function buildStats(db) {
    const orders = await db.collection("orders").find().toArray();
    const services = await db.collection("services").find().toArray();

    let stats = [];

    for (const service of services) {
        let totalMovies = 0;
        let totalRevenue = 0;
        let orderCount = 0;
        let movieCounts = {};

        for (const order of orders) {
            const key = String(service.id);
            if (order.movies && order.movies[key]) {
                const movies = order.movies[key];

                totalMovies += movies.length;
                orderCount++;

                for (const m of movies) {
                    totalRevenue += m.price || 0;

                    if (!movieCounts[m.title]) {
                        movieCounts[m.title] = 0;
                    }
                    movieCounts[m.title]++;
                }
            }
        }

        let mostFreqMovie = null;
        let maxCount = 0;

        for (const title in movieCounts) {
            if (movieCounts[title] > maxCount) {
                maxCount = movieCounts[title];
                mostFreqMovie = title;
            }
        }

        stats.push({
            name: service.name,
            totalMovies,
            totalRevenue,
            avgOrder: orderCount ? totalRevenue / orderCount : 0,
            mostFreqMovie
        });
    }

    return stats;
}

/* ======================
   ROUTES
====================== */
/* ----- PUBLIC / GUEST ----- */
/* --- Home --- */
// Render the home page.
router.get("/", (req, res) => {
    res.render("home", { 
		page: "home",
		pageTitle: "Weekend Movie Planner - Home"
	});
});

/* ----- LOGGED-IN USERS ----- */
/* --- Orders and Stats --- */
// Render the order form using the basic service data from the database.
router.get("/order", requireLogin, async (req, res) => {
    const db = req.app.locals.db;
    const basicServices = await getBasicServices(db);

    res.render("orderForm", {
        basicServices,
		page: "order",
		pageTitle: "Weekend Movie Planner - Order Form"
    });
});

// Render statistics for all services based on the orders collection.
router.get("/stats", requireLogin, async (req, res) => {
    const db = req.app.locals.db;
    const stats = await buildStats(db);

    res.render("stats", {
        stats,
        page: "stats",
		pageTitle: "Weekend Movie Planner - Statistics"
    });
});

// Validate the submitted order, save it, and then render updated statistics.
router.post("/submit-order", requireLogin, async (req, res) => {
    const db = req.app.locals.db;

    try {
        const rawMovies = JSON.parse(req.body.movies || "{}");
        const trustedOrder = await buildTrustedOrder(db, rawMovies);

        await db.collection("orders").insertOne({
            ...trustedOrder,
            user: new ObjectId(req.session.user._id)
        });

        const stats = await buildStats(db);

        res.render("stats", {
            stats,
            page: "stats",
			pageTitle: "Weekend Movie Planner - Statistics"
        });
    } catch (err) {
        console.error("Submit order error:", err);
        res.status(400).send(err.message || "Failed to submit order");
    }
});

/* --- Service Details --- */
// Show one service page or return that service as JSON.
router.get("/services/:sID", requireLogin, async (req, res) => {
    const db = req.app.locals.db;
    const sID = Number(req.params.sID);

    if (isNaN(sID)) {
        return res.status(400).send("Invalid service ID");
    }

    const service = await db.collection("services").findOne({ id: sID });

    if (!service) {
        return res.status(404).send("Service not found");
    }

    const wantsJSON = req.get("Accept")?.includes("application/json");

    if (wantsJSON) {
        return res.json(service);
    }

    res.render("serviceInfo", {
		service,
		page: "services",
		pageTitle: "Weekend Movie Planner - Service Info"
	});
});

/* --- User Profiles --- */
// Show a user's profile page and order history when access is allowed.
router.get("/users/:uID", requireLogin, async (req, res) => {
    const db = req.app.locals.db;
    let userId;

    try {
        userId = new ObjectId(req.params.uID);
    } catch {
        return res.status(400).send("Invalid user ID");
    }

    const profile = await db.collection("users").findOne({ _id: userId });

    if (!profile) {
        return res.status(404).send("User not found");
    }

    const isOwner = req.session.user._id === profile._id.toString();
    const isAdmin = req.session.user.admin === true;

    if (!(isOwner || isAdmin)) {
        return res.status(403).send("Forbidden");
    }
	
    if (!isOwner && profile.privacy) {
        return res.redirect("/users");
    }

    const orders = await db.collection("orders")
        .find({ user: userId })
        .toArray();

    res.render("userProfile", {
        profile,
        orders,
        page: "profile",
		pageTitle: "Weekend Movie Planner - Profile",
        isOwner,
        isAdmin,
		displayPassword: profile.password
    });
});

// Update the current user's profile information and privacy setting.
router.put("/users/:uID", requireLogin, async (req, res) => {
    const db = req.app.locals.db;
    let userId;

    try {
        userId = new ObjectId(req.params.uID);
    } catch {
        return res.status(400).send("Invalid user ID");
    }

    const targetUser = await db.collection("users").findOne({ _id: userId });

    if (!targetUser) {
        return res.status(404).send("User not found");
    }

    const isOwner = req.session.user._id === req.params.uID;
    const isAdmin = req.session.user.admin;

    if (!isOwner && !isAdmin) {
        return res.status(403).send("Forbidden");
    }
	
	if (!isOwner && targetUser.privacy) {
		return res.redirect(303, "/users");
	}

    const username = req.body.username?.trim();
    const password = req.body.password;
    const privacyValue = privacyToBool(req.body.privacy);

    if (!username || !password || typeof req.body.privacy === "undefined") {
        return res.status(400).send("Missing fields");
    }

    const existingUser = await db.collection("users").findOne({
        username,
        _id: { $ne: userId }
    });

    if (existingUser) {
        return res.status(400).send("Username already exists");
    }

    await db.collection("users").updateOne(
        { _id: userId },
        { $set: { username, password, privacy: privacyValue } }
    );

    if (isOwner) {
        req.session.user.username = username;
        req.session.user.privacy = privacyValue;
    }

    return res.sendStatus(200);
});

module.exports = router;