const express = require("express");
const router = express.Router();

const { ObjectId } = require("mongodb");
const { requireAdmin } = require("../auth");

/* ======================
   DB/UTILITY HELPERS
====================== */
/* --- Service Helpers --- */
// Get one service document by its numeric service ID.
async function getServiceById(db, id) {
     return await db.collection("services").findOne({ id: parseInt(id) });
}

// Update one service document by its numeric service ID.
async function updateService(db, id, updateData) {
    return await db.collection("services").updateOne(
        { id: parseInt(id) },
        { $set: updateData }
    );
}

/* ======================
   ROUTES
====================== */
/* ----- ADMIN ONLY ----- */
/* --- Manage Services --- */
// Render the services management page or return the services list as JSON.
router.get("/services", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const services = await db.collection("services").find().toArray();
    
    if (req.headers.accept && req.headers.accept.includes("application/json")) {
        return res.json({
            count: services.length,
            services: services.map(s => ({
                id: s.id,
                name: s.name
            }))
        });
    }

    res.render("services", { 
		services, 
		page: "services",
		pageTitle: "Weekend Movie Planner - Services"
	});
});

// Render the services management page or return the services list as JSON.
router.post("/services", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const name = req.body.name?.trim();

    if (!name) {
        return res.status(400).send("Service name must not be blank");
    }

    const allServices = await db.collection("services").find().toArray();

    const duplicateService = allServices.find(
        service => service.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicateService) {
        return res.status(400).send("Service name already exists");
    }

    const lastService = await db.collection("services")
        .find()
        .sort({ id: -1 })
        .limit(1)
        .toArray();

    const nextId = lastService.length > 0 ? lastService[0].id + 1 : 1;

    const service = {
        id: nextId,
        name,
        serviceFee: Number(req.body.serviceFee) || 0,
        minOrder: Number(req.body.minOrder) || 0,
        genres: {},
    };

    await db.collection("services").insertOne(service);
    res.json({ id: service.id });
});

// Delete one service from the database.
router.delete("/services/:sID", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const serviceId = Number(req.params.sID);

    if (!Number.isInteger(serviceId)) {
        return res.status(400).send("Invalid service ID");
    }

    const result = await db.collection("services").deleteOne({ id: serviceId });

    if (result.deletedCount === 0) {
        return res.status(404).send("Service not found");
    }

    res.sendStatus(200);
});

// Update the basic information for one service.
router.put("/services/:sID/info", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const serviceId = Number(req.params.sID);
    const name = req.body.name?.trim();
    const serviceFee = Number(req.body.serviceFee);
    const minOrder = Number(req.body.minOrder);

    if (!Number.isInteger(serviceId)) {
        return res.status(400).send("Invalid service ID");
    }

    if (!name) {
        return res.status(400).send("Service name must not be blank");
    }

    if (!Number.isFinite(serviceFee) || serviceFee < 0) {
        return res.status(400).send("Service fee must be a non-negative number");
    }

    if (!Number.isFinite(minOrder) || minOrder < 0) {
        return res.status(400).send("Minimum order must be a non-negative number");
    }

    const result = await updateService(db, serviceId, {
        name,
        serviceFee,
        minOrder
    });

    if (result.matchedCount === 0) {
        return res.status(404).send("Service not found");
    }

    res.sendStatus(200);
});

// Add a new genre to one service.
router.post("/services/:sID/genres", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const service = await getServiceById(db, req.params.sID);
    if (!service) return res.sendStatus(404);

    const name = req.body.name?.trim();
    if (!name) return res.status(400).send("Missing genre name");

    if (!service.genres) {
        service.genres = {};
    }

    const duplicateGenre = Object.keys(service.genres).find(
        genreName => genreName.toLowerCase() === name.toLowerCase()
    );

    if (duplicateGenre) {
        return res.status(400).send("Genre already exists");
    }

    service.genres[name] = [];

    await db.collection("services").updateOne(
        { id: Number(req.params.sID) },
        { $set: { genres: service.genres } }
    );

    res.send("Genre added");
});

// Add a new genre to one service.
router.post("/services/:sID/movies", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const service = await getServiceById(db, req.params.sID);
    if (!service) return res.sendStatus(404);

    const { genre, movie } = req.body;

    const title = movie?.title?.trim();
    const description = movie?.description?.trim();
    const year = Number(movie?.year);
    const price = Number(movie?.price);

    if (!genre || !title || !description || movie?.year === undefined || movie?.price === undefined) {
        return res.status(400).send("Missing movie fields");
    }

    if (!Number.isInteger(year) || year < 1880) {
        return res.status(400).send("Year must be an integer that is 1880 or later");
    }

    if (!Number.isFinite(price) || price < 0) {
        return res.status(400).send("Price must be a non-negative number");
    }

    if (!service.genres || !service.genres[genre]) {
        return res.status(400).send("Invalid genre");
    }

    const allServices = await db.collection("services").find().toArray();

    const allMovies = [];
    for (const oneService of allServices) {
        for (const movieList of Object.values(oneService.genres || {})) {
            for (const oneMovie of movieList) {
                allMovies.push(oneMovie);
            }
        }
    }

    const nextId = allMovies.length > 0
        ? Math.max(...allMovies.map(m => m.id)) + 1
        : 1;

    const newMovie = {
        id: nextId,
        title,
        description,
        year,
        price
    };

    service.genres[genre].push(newMovie);

    await db.collection("services").updateOne(
        { id: Number(req.params.sID) },
        { $set: { genres: service.genres } }
    );

    res.send("Movie added");
});

// Delete one movie from one service.
router.delete("/services/:sID/movies/:mID", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const service = await getServiceById(db, req.params.sID);
    if (!service) return res.status(404).send("Service not found");

    const movieId = Number(req.params.mID);
    if (!Number.isInteger(movieId)) {
        return res.status(400).send("Invalid movie ID");
    }

    let foundMovie = false;

    for (const genre in service.genres) {
        const beforeLength = service.genres[genre].length;
        service.genres[genre] = service.genres[genre].filter(m => m.id !== movieId);

        if (service.genres[genre].length !== beforeLength) {
            foundMovie = true;
        }
    }

    if (!foundMovie) {
        return res.status(404).send("Movie not found");
    }

    await db.collection("services").updateOne(
        { id: Number(req.params.sID) },
        { $set: { genres: service.genres } }
    );

    res.send("Movie deleted");
});

/* --- Manage Users --- */
// Delete one movie from one service.
router.get("/users", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    const usersRaw = await db.collection("users")
        .find({}, { projection: { username: 1, privacy: 1, admin: 1 } })
        .toArray();
    
    const users = usersRaw.map(u => ({
        id: u._id.toString(),
        username: u.username,
        privacy: u.privacy,
        admin: u.admin
    }));

    if (req.headers.accept && req.headers.accept.includes("application/json")) {
        return res.json(users.map(u => ({
            id: u.id,
            username: u.username,
            privacy: u.privacy
        })));
    }

    res.render("users", { 
		users, 
		page: "users",
		pageTitle: "Weekend Movie Planner - Users"
	});

});

// Render the users management page or return the users list as JSON.
router.delete("/users/:uID", requireAdmin, async (req, res) => {
    const db = req.app.locals.db;
    let id;

    try {
        id = new ObjectId(req.params.uID);
    } catch {
        return res.status(400).send("Invalid ID");
    }

    const user = await db.collection("users").findOne({ _id: id });

    if (!user) {
        return res.status(404).send("User not found");
    }

    const result = await db.collection("users").deleteOne({ _id: id });

    if (result.deletedCount === 0) {
        return res.status(404).send("User not found");
    }

    res.sendStatus(200);
});

module.exports = router;