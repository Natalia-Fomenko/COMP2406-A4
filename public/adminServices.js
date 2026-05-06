/* ======================
   ADMIN SERVICES PAGE
====================== */

// Handles fetch errors and returns the response data.
async function readResponse(res) {
    if (!res.ok) {
        const message = await res.text();
        throw new Error(message || "Request failed");
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
        return res.json();
    }

    return res.text();
}

// Sends a request to delete a service and reloads the page on success.
function deleteService(serviceId) {
    fetch(`/services/${serviceId}`, { method: "DELETE" })
        .then(readResponse)
        .then(() => {
            alert("Service deleted successfully");
            location.reload();
        })
        .catch(err => alert(err.message || "Failed to delete service"));
}

// Sends a request to add a new service from the admin page.
function addService() {
    const serviceNameInput = document.getElementById("newServiceName");
    const serviceName = serviceNameInput ? serviceNameInput.value.trim() : "";

    if (!serviceName) {
        return alert("Service name must not be blank");
    }

    fetch("/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: serviceName })
    })
        .then(readResponse)
        .then(() => {
            alert("Service added successfully");
            location.reload();
        })
        .catch(err => alert(err.message || "Failed to add service"));
}

// Sends updated service information to the server.
function saveChangesAdmin(serviceId) {
    const serviceName = document.getElementById("name")?.value.trim() || "";
    const serviceFee = Number(document.getElementById("fee")?.value);
    const minOrder = Number(document.getElementById("min")?.value);

    if (!serviceName) {
        return alert("Service name must not be blank");
    }

    if (!Number.isFinite(serviceFee) || serviceFee < 0) {
        return alert("Service fee must be a non-negative number");
    }

    if (!Number.isFinite(minOrder) || minOrder < 0) {
        return alert("Minimum order must be a non-negative number");
    }

    fetch(`/services/${serviceId}/info`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: serviceName,
            serviceFee,
            minOrder
        })
    })
        .then(readResponse)
        .then(() => {
            alert("Changes saved successfully");
            location.reload();
        })
        .catch(err => alert(err.message || "Failed to save changes"));
}

// Sends a request to add a new genre to a service.
function addGenreAdmin(serviceId) {
    const genreName = document.getElementById("genreName")?.value.trim() || "";

    if (!genreName) {
        return alert("Genre name must not be blank");
    }

    fetch(`/services/${serviceId}/genres`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: genreName })
    })
        .then(readResponse)
        .then(() => {
            alert("Genre added successfully");
            location.reload();
        })
        .catch(err => alert(err.message || "Failed to add genre"));
}

// Sends a request to add a new movie to a service.
function addMovieAdmin(serviceId) {
    const movieTitle = document.getElementById("title")?.value.trim() || "";
    const movieDescription = document.getElementById("desc")?.value.trim() || "";
    const yearNumber = Number(document.getElementById("year")?.value);
    const priceNumber = Number(document.getElementById("price")?.value);
    const genreName = document.getElementById("genreSelect")?.value || "";

    if (!movieTitle || !movieDescription || !genreName) {
        return alert("All movie fields are required");
    }

    if (!Number.isInteger(yearNumber) || yearNumber < 1880) {
        return alert("Year must be an integer that is 1880 or later");
    }

    if (!Number.isFinite(priceNumber) || priceNumber < 0) {
        return alert("Price must be a non-negative number");
    }

    fetch(`/services/${serviceId}/movies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            genre: genreName,
            movie: {
                title: movieTitle,
                description: movieDescription,
                year: yearNumber,
                price: priceNumber
            }
        })
    })
        .then(readResponse)
        .then(() => {
            alert("Movie added successfully");
            location.reload();
        })
        .catch(err => alert(err.message || "Failed to add movie"));
}

// Sends a request to delete a movie from a service.
function deleteMovieAdmin(serviceId, movieId) {
    if (!confirm("Are you sure you want to delete this movie?")) {
        return;
    }

    fetch(`/services/${serviceId}/movies/${movieId}`, {
        method: "DELETE"
    })
        .then(readResponse)
        .then(() => {
            alert("Movie deleted successfully");
            location.reload();
        })
        .catch(err => alert(err.message || "Failed to delete movie"));
}

// Connects the admin page buttons to their click handlers.
function bindAdminServicesPageHandlers() {
    const addServiceButton = document.getElementById("addServiceButton");
    if (addServiceButton) {
        addServiceButton.addEventListener("click", addService);
    }

    const deleteServiceButtons = document.querySelectorAll(".delete-service-button");
    deleteServiceButtons.forEach(button => {
        button.addEventListener("click", () => {
            const serviceId = button.dataset.serviceId;

            if (!confirm("Delete this service?")) {
                return;
            }

            deleteService(serviceId);
        });
    });

    const saveChangesButton = document.getElementById("saveChangesButton");
    if (saveChangesButton) {
        saveChangesButton.addEventListener("click", () => {
            const serviceId = saveChangesButton.dataset.serviceId;
            saveChangesAdmin(serviceId);
        });
    }

    const addGenreButton = document.getElementById("addGenreButton");
    if (addGenreButton) {
        addGenreButton.addEventListener("click", () => {
            const serviceId = addGenreButton.dataset.serviceId;
            addGenreAdmin(serviceId);
        });
    }

    const addMovieButton = document.getElementById("addMovieButton");
    if (addMovieButton) {
        addMovieButton.addEventListener("click", () => {
            const serviceId = addMovieButton.dataset.serviceId;
            addMovieAdmin(serviceId);
        });
    }

    const deleteMovieButtons = document.querySelectorAll(".delete-movie-button");
    deleteMovieButtons.forEach(button => {
        button.addEventListener("click", () => {
            const serviceId = button.dataset.serviceId;
            const movieId = button.dataset.movieId;
            deleteMovieAdmin(serviceId, movieId);
        });
    });
}

// Run after the DOM is ready so elements definitely exist.
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindAdminServicesPageHandlers);
} else {
    bindAdminServicesPageHandlers();
}
