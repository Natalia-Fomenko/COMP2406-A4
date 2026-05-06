/* ======================
   SETUP
====================== */
const express = require("express");
const path = require("path");

const session = require("express-session");
const MongoStore = require("connect-mongo");

const { connectToDatabase } = require("./mwpDB");

const authRoutes = require("./routes/auth.routes");
const appRoutes = require("./routes/app.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use(session({
    secret: "secret-key",
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: "mongodb://127.0.0.1:27017/mwp"
    })
}));

// Make the logged-in user available in all Pug templates
// so shared views like the header can access session state.
app.use((req, res, next) => {
    res.locals.user = req.session.user;
    next();
});

let db;

/* ======================
   ROUTES
====================== */
app.use("/", authRoutes);
app.use("/", appRoutes);
app.use("/", adminRoutes);

/* ======================
   STARTUP
====================== */
// Starts the server, connects to the database,
// prints the database contents for checking,
// and begins listening on port 3000.
async function startServer() {
    try {
        db = await connectToDatabase();
        app.locals.db = db;
    } catch (err) {
        console.error("Database connection failed:", err);
        process.exit(1);
    }

    let cursor = await db.collection("services").find();
    console.log("Here are the streaming services in the database:");
    for await (const doc of cursor) console.log(doc);

    cursor = await db.collection("users").find();
    console.log("Here are the users in the database:");
    for await (const doc of cursor) console.log(doc);

    cursor = await db.collection("orders").find();
    console.log("Here are the orders in the database:");
    for await (const doc of cursor) console.log(doc);

    app.listen(3000, () => console.log("Server running on http://localhost:3000"));
}

startServer();