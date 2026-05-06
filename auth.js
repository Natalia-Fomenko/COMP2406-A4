/* ======================
   AUTH HELPERS
====================== */

// Allow access only to logged-in users.
function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    next();
}

// Allow access only to logged-in admin users.
function requireAdmin(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }
    if (!req.session.user.admin) {
        return res.status(403).send("Forbidden");
    }
    next();
}

// Allow access only to users who are not logged in.
function requireLoggedOut(req, res, next) {
    if (req.session.user) {
        return res.redirect("/");
    }
    next();
}

// Converts the privacy value from the form into a true or false boolean.
function privacyToBool(privacy) {
    return privacy === true || privacy === "true" || privacy === "on";
}

/* ======================
   EXPORTS
====================== */
module.exports = {
    requireLogin,
    requireAdmin,
    requireLoggedOut,
    privacyToBool
};